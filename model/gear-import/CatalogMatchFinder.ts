import { MAX_QUERY_LENGTH } from '@/model/search/CatalogSearchQuery';
import { CatalogSearchResult } from '@/model/search/SearchStore';
import { CatalogCandidate, toCatalogCandidate } from './CatalogCandidate';
import {
  buildCatalogQuery,
  buildConfirmQuery,
  CatalogMatch,
  CatalogQuery,
  matchCatalogGear,
} from './CatalogGearMatcher';
import { GearImportItem } from './GearImportItem';

type SearchCatalog = (
  queries: readonly CatalogQuery[]
) => Promise<CatalogSearchResult[]>;

type Match = CatalogMatch<CatalogCandidate>;

/** 항목을 찾고 견주는 방법. 생략하면 GE-10 규칙이다. */
export interface CatalogMatchRules {
  match(
    item: GearImportItem,
    products: readonly CatalogCandidate[],
    ownedWeights: ReadonlyMap<string, number>
  ): Match;
  // 함께 찾을 검색어. 후보만 늘리고, 하나뿐인지 확인하는 데는 쓰지 않는다.
  buildExtraQuery(name: string): CatalogQuery | null;
}

interface Target {
  readonly item: GearImportItem;
  // 이름에서 찾을 말을 가르지 못했으면 null이고 `extraQuery`만 찾는다.
  readonly query: CatalogQuery | null;
  readonly extraQuery?: CatalogQuery | null;
  // 확인 검색 전에 이미 받은 제품.
  readonly products?: readonly CatalogCandidate[];
}

interface Candidates {
  readonly products: readonly CatalogCandidate[];
  readonly isComplete: boolean;
}

// 한 요청에 담는 검색 수. 55건은 거절되고 20건은 받는다(GE-10, 2026-12-23 확인).
const QUERIES_PER_REQUEST = 20;

// 이만큼 견줄 때마다 화면에 차례를 넘긴다 — 긴 목록에서 진행 표시와 시간 제한이 멈추지 않게 한다.
const ITEMS_PER_TICK = 2;

const NO_CANDIDATES: Candidates = { products: [], isComplete: false };

const LIGHTER_PACK_RULES: CatalogMatchRules = {
  match: ({ name, weight }, products, ownedWeights) => {
    return matchCatalogGear(name, weight, products, ownedWeights);
  },
  buildExtraQuery: () => null,
};

const waitNextTick = async (): Promise<void> => {
  return new Promise(resolve => {
    setTimeout(resolve, 0);
  });
};

const chunk = <T>(values: readonly T[]): T[][] => {
  return Array.from(
    { length: Math.ceil(values.length / QUERIES_PER_REQUEST) },
    (_, index) =>
      values.slice(
        index * QUERIES_PER_REQUEST,
        (index + 1) * QUERIES_PER_REQUEST
      )
  );
};

/**
 * 항목마다 카탈로그 제품을 찾는다(GE-10).
 * 묶음마다 결과를 쌓아, 도중에 멈추거나 일부가 실패해도 앞서 찾은 것은 `getMatches`로 쓸 수 있다.
 */
class CatalogMatchFinder {
  private readonly matches = new Map<string, Match>();
  // 같은 제품이 여러 검색에 나온다. 하나로 모아 이름을 다시 나누지 않게 한다.
  private readonly candidates = new Map<string, CatalogCandidate>();
  private stopped = false;

  public constructor(
    private readonly searchCatalog: SearchCatalog,
    // 창고 장비 id → 무게(g). 다른 항목이 이미 쓰는 장비는 뺀 것이다.
    private readonly ownedWeights: ReadonlyMap<string, number>,
    private readonly rules: CatalogMatchRules = LIGHTER_PACK_RULES
  ) {}

  public getMatches(): Map<string, Match> {
    return new Map(this.matches);
  }

  public stop() {
    this.stopped = true;
  }

  // 한 묶음이라도 실패하면 나머지를 마친 뒤 던진다.
  public async find(items: readonly GearImportItem[]): Promise<void> {
    const targets = items.flatMap(item => {
      // 메모처럼 긴 이름이 섞이면 검색 서버가 한 요청에 담은 다른 항목까지 거절한다.
      if (item.isWeightMultiplied || item.name.length > MAX_QUERY_LENGTH) {
        return [];
      }

      const query = buildCatalogQuery(item.name);
      const extraQuery = this.rules.buildExtraQuery(item.name);

      return query || extraQuery ? [{ item, query, extraQuery }] : [];
    });
    const results = await Promise.allSettled(
      chunk(targets).map(group => this.findGroup(group))
    );
    const failed = results.find(result => result.status === 'rejected');

    if (failed) {
      throw failed.reason;
    }
  }

  private async findGroup(targets: readonly Target[]): Promise<void> {
    const found = await this.search(
      targets.flatMap(({ query, extraQuery }) =>
        [query, extraQuery].flatMap(value => value ?? [])
      )
    );
    const unconfirmed: Target[] = [];

    await this.forEachTarget(targets, ({ item, query, extraQuery }) => {
      const { products: mainProducts, isComplete } = this.getCandidates(
        found,
        query
      );
      const products = extraQuery
        ? Array.from(
            new Set([
              ...mainProducts,
              ...this.getCandidates(found, extraQuery).products,
            ])
          )
        : mainProducts;
      const match = this.match(item, products);

      if (!match.linked || isComplete) {
        this.save(item, match);

        return;
      }

      const confirmQuery = buildConfirmQuery(item.name);

      this.save(item, { ...match, linked: null });

      if (confirmQuery) {
        unconfirmed.push({ item, query: confirmQuery, products });
      }
    });

    if (unconfirmed.length > 0 && !this.stopped) {
      await this.confirmGroup(unconfirmed);
    }
  }

  // 받지 못한 제품이 더 있으면 하나뿐인지 알 수 없다. 자동 연결될 것만 좁혀서 한 번 더 찾고,
  // 그래도 다 받지 못하면 후보로만 둔다.
  private async confirmGroup(targets: readonly Target[]): Promise<void> {
    const found = await this.search(
      targets.flatMap(({ query }) => query ?? [])
    );

    await this.forEachTarget(targets, ({ item, query, products = [] }) => {
      const confirmed = this.getCandidates(found, query);

      if (confirmed.isComplete) {
        this.save(
          item,
          this.match(
            item,
            Array.from(new Set([...products, ...confirmed.products]))
          )
        );
      }
    });
  }

  private getCandidates(
    found: ReadonlyMap<string, Candidates>,
    query: CatalogQuery | null
  ): Candidates {
    if (!query) {
      return NO_CANDIDATES;
    }

    return found.get(JSON.stringify(query)) ?? NO_CANDIDATES;
  }

  private async forEachTarget(
    targets: readonly Target[],
    handle: (target: Target) => void
  ): Promise<void> {
    for (const [index, target] of targets.entries()) {
      if (index > 0 && index % ITEMS_PER_TICK === 0) {
        await waitNextTick();
      }

      if (this.stopped) {
        return;
      }

      handle(target);
    }
  }

  private async search(
    queries: readonly CatalogQuery[]
  ): Promise<Map<string, Candidates>> {
    const unique = new Map(
      queries.map(query => [JSON.stringify(query), query])
    );
    const results = (
      await Promise.all(
        chunk(Array.from(unique.values())).map(group =>
          this.searchCatalog(group)
        )
      )
    ).flat();

    return new Map(
      Array.from(unique.keys(), (key, index) => {
        const { gears = [], isComplete = false } = results[index] ?? {};
        const products = gears.map(gear => {
          const candidate =
            this.candidates.get(gear.getId()) ?? toCatalogCandidate(gear);

          this.candidates.set(gear.getId(), candidate);

          return candidate;
        });

        return [key, { products, isComplete }];
      })
    );
  }

  private match(
    item: GearImportItem,
    products: readonly CatalogCandidate[]
  ): Match {
    return this.rules.match(item, products, this.ownedWeights);
  }

  private save(item: GearImportItem, match: Match) {
    if (match.candidates.length > 0) {
      this.matches.set(item.key, match);
    }
  }
}

export default CatalogMatchFinder;
