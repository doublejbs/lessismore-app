import {
  CatalogCandidate,
  getCandidateLabel,
} from '@/model/gear-import/CatalogCandidate';
import {
  buildNameQuery,
  CatalogMatch,
  isSameCatalogGear,
  MAX_CATALOG_CANDIDATES,
  matchCatalogGear,
  matchCatalogGearByName,
} from '@/model/gear-import/CatalogGearMatcher';
import CatalogMatchFinder, {
  CatalogMatchRules,
} from '@/model/gear-import/CatalogMatchFinder';
import GearImportDispatcher from '@/model/gear-import/GearImportDispatcher';
import {
  findExistingGears,
  findWithinTime,
  getFreeWarehouseWeights,
} from '@/model/gear-import/GearImportMatches';
import { toKoreanSearchQuery } from '@/model/search/KoreanSearchQuery';
import { GearData } from '@/model/store/GearStore';
import { applyQuantityHint, GearPasteItem } from './GearPasteItem';
import {
  matchOwnedCatalogGears,
  matchSameNameGears,
  toWarehouseCandidate,
} from './GearPasteWarehouse';

type Match = CatalogMatch<CatalogCandidate>;

interface FoundGear {
  // 이름에 남겨 둔 `x2`를 수량으로 볼지.
  readonly isQuantity: boolean;
  readonly match: Match | null;
}

export interface GearPasteMatches {
  // `x2`를 수량으로 바꾼 것까지 반영한 항목.
  readonly items: readonly GearPasteItem[];
  readonly existingGearIds: Map<string, string>;
  readonly matches: Map<string, Match>;
  // 검색이 끝까지 됐는지. 아니면 다시 읽을 때 못 찾은 것만 다시 찾는다.
  readonly isComplete: boolean;
}

// 고친 이름으로 찾은 결과의 key 꼬리표.
const CORRECTED = '/corrected';
const QUANTITY = '/quantity';

// 카탈로그 이름은 모두 `재킷`이다.
const JACKET_PATTERN = /[자쟈]켓/g;

// 색만 다른 제품은 후보에서 하나로 접는다. 크기가 다르면 서로 다른 제품이다.
const toProductKey = (candidate: CatalogCandidate): string => {
  return JSON.stringify([
    getCandidateLabel(candidate),
    candidate.gear.getDisplaySize(),
    Math.round(candidate.weight),
  ]);
};

const PASTE_RULES: CatalogMatchRules = {
  match: ({ name, weight }, products, ownedWeights) => {
    return weight > 0
      ? matchCatalogGear(name, weight, products, ownedWeights, toProductKey)
      : matchCatalogGearByName(name, products, ownedWeights, toProductKey);
  },
  buildExtraQuery: buildNameQuery,
};

const toCacheKey = ({
  name,
  weight,
  isWeightMultiplied,
  quantityHint,
}: GearPasteItem): string => {
  return JSON.stringify([name, weight, isWeightMultiplied, quantityHint]);
};

const withQuantity = (item: GearPasteItem): GearPasteItem => {
  return item.quantityHint ? applyQuantityHint(item, item.quantityHint) : item;
};

const toCorrected = (item: GearPasteItem): GearPasteItem[] => {
  const jacketName = item.name.replace(JACKET_PATTERN, '재킷'); // l10n-ignore: 카탈로그 표기
  const name = toKoreanSearchQuery(jacketName) ?? jacketName;

  return name !== item.name ? [{ ...item, key: `${item.key}${CORRECTED}`, name }] : [];
};

// 적은 그대로 찾지 못했을 때 찾아볼 이름 — 고친 한글 표기(SR-16)와 `x2`를 뺀 이름.
const toRetryItems = (item: GearPasteItem): GearPasteItem[] => {
  if (!item.quantityHint) {
    return toCorrected(item);
  }

  const quantityItem = {
    ...withQuantity(item),
    key: `${item.key}${QUANTITY}`,
  };

  return [...toCorrected(item), quantityItem, ...toCorrected(quantityItem)];
};

// `체어원 x2`처럼 `x2`만 남는 후보는 `x2`가 제품 이름이라는 뜻이 아니다.
const pickOwnMatch = (
  item: GearPasteItem,
  match: Match | undefined
): Match | null => {
  return match &&
    (!item.quantityHint ||
      match.candidates.some(candidate =>
        isSameCatalogGear(item.name, 0, candidate)
      ))
    ? match
    : null;
};

/** 읽은 장비를 창고와 카탈로그에서 찾는다(GE-12). 다시 읽을 때는 새 이름만 검색한다. */
class GearPasteFinder {
  private readonly cache = new Map<string, FoundGear>();

  public constructor(
    private readonly dispatcher: Pick<GearImportDispatcher, 'searchCatalogGears'>
  ) {}

  public async find(
    items: readonly GearPasteItem[],
    warehouse: readonly GearData[],
    // 앞서 `이미 있음`이던 항목 key → 창고 장비 id.
    keptGearIds: ReadonlyMap<string, string>
  ): Promise<GearPasteMatches> {
    const existingGearIds = new Map(keptGearIds);
    const isRemaining = ({ key }: GearPasteItem) => !existingGearIds.has(key);
    const addExisting = (targets: readonly GearPasteItem[]) => {
      const remaining = targets.filter(isRemaining);

      // 무게를 적은 항목은 무게까지 같은 장비를 먼저 가져간다(GE-10).
      findExistingGears(
        remaining.filter(({ isWeightUnknown }) => !isWeightUnknown),
        warehouse,
        new Set(existingGearIds.values())
      ).forEach((gearId, key) => existingGearIds.set(key, gearId));

      const { matched, ambiguous } = matchSameNameGears(
        remaining.filter(({ isWeightUnknown }) => isWeightUnknown),
        warehouse,
        new Set(existingGearIds.values())
      );

      matched.forEach((gearId, key) => existingGearIds.set(key, gearId));

      return ambiguous;
    };

    addExisting(items);

    const { found, isComplete } = await this.search(
      items.filter(isRemaining),
      getFreeWarehouseWeights(warehouse, new Set(existingGearIds.values()))
    );
    const foundItems = items.map(item => {
      return found.get(item.key)?.isQuantity ? withQuantity(item) : item;
    });
    // `젓가락 x2`가 `젓가락`이 되면 같은 이름의 항목 수가 달라진다.
    const sameNameIds = addExisting(foundItems);
    const remaining = foundItems.filter(isRemaining);
    const matches = new Map(
      remaining.flatMap(({ key }) => {
        const match = found.get(key)?.match;

        return match ? [[key, match] as const] : [];
      })
    );

    this.addOwnedGears(
      matches,
      remaining.filter(({ isWeightUnknown }) => isWeightUnknown),
      warehouse,
      new Set(existingGearIds.values()),
      sameNameIds
    );

    return { items: foundItems, existingGearIds, matches, isComplete };
  }

  // 무게를 적지 않은 항목은 말이 맞는 창고 장비를 후보 맨 앞에 두고, 이름까지 같은 것이 하나뿐이면 미리 고른다.
  private addOwnedGears(
    matches: Map<string, Match>,
    items: readonly GearPasteItem[],
    warehouse: readonly GearData[],
    usedIds: ReadonlySet<string>,
    // 이름이 똑같은 창고 장비가 여럿인 항목 key → 장비 id들.
    sameNameIds: ReadonlyMap<string, readonly string[]>
  ) {
    const gears = new Map(warehouse.map(gear => [gear.id, gear]));
    const { matched, similar } = matchOwnedCatalogGears(
      items,
      warehouse,
      usedIds,
      item => [item, ...toCorrected(item)].map(({ name }) => name)
    );

    items.forEach(({ key }) => {
      const matchedId = sameNameIds.has(key) ? undefined : matched.get(key);
      const ownedIds = [
        ...(matchedId === undefined ? [] : [matchedId]),
        ...(sameNameIds.get(key) ?? []),
        ...(similar.get(key) ?? []),
      ];
      const owned = Array.from(new Set(ownedIds)).flatMap(id => {
        const gear = gears.get(id);

        return gear ? [toWarehouseCandidate(gear)] : [];
      });

      if (owned.length === 0) {
        return;
      }

      const match = matches.get(key);
      // 이름이 같은 창고 장비가 있으면 카탈로그에서 하나뿐인 제품보다 앞선다.
      const linked =
        matchedId === undefined && !sameNameIds.has(key)
          ? (match?.linked ?? null)
          : null;
      const productKeys = new Set(owned.map(toProductKey));
      const others = (match?.candidates ?? []).filter(candidate => {
        return (
          candidate.id !== linked?.id &&
          !owned.some(({ id }) => id === candidate.id) &&
          !productKeys.has(toProductKey(candidate))
        );
      });

      matches.set(key, {
        linked,
        owned: matchedId === undefined ? null : owned[0],
        candidates: [
          ...(linked ? [linked] : []),
          ...owned.filter(({ id }) => id !== linked?.id),
          ...others,
        ].slice(0, MAX_CATALOG_CANDIDATES),
      });
    });
  }

  private async search(
    items: readonly GearPasteItem[],
    ownedWeights: ReadonlyMap<string, number>
  ): Promise<{ found: Map<string, FoundGear>; isComplete: boolean }> {
    const targets = items.filter(item => !this.cache.has(toCacheKey(item)));
    const finder = new CatalogMatchFinder(
      queries => this.dispatcher.searchCatalogGears(queries),
      ownedWeights,
      PASTE_RULES
    );
    const getOwnMatch = (item: GearPasteItem) => {
      return pickOwnMatch(item, finder.getMatches().get(item.key));
    };
    // 적은 그대로의 이름을 모두 찾아 봤는지. 아니면 없는 제품인지 알 수 없다.
    let isSearched = false;
    let isOver = false;

    const isComplete = await findWithinTime(finder, async () => {
      await finder.find(targets);

      if (isOver) {
        return;
      }

      isSearched = true;
      await finder.find(
        targets.filter(item => !getOwnMatch(item)).flatMap(toRetryItems)
      );
    });

    isOver = true;

    const matches = finder.getMatches();
    const found = new Map<string, FoundGear>();

    items.forEach(item => {
      const cacheKey = toCacheKey(item);
      const cached = this.cache.get(cacheKey);

      if (cached) {
        found.set(item.key, cached);

        return;
      }

      const ownMatch =
        getOwnMatch(item) ?? matches.get(`${item.key}${CORRECTED}`) ?? null;
      const isQuantity =
        isSearched && ownMatch === null && item.quantityHint !== null;
      const quantityKey = `${item.key}${QUANTITY}`;
      const match = isQuantity
        ? (matches.get(quantityKey) ??
          matches.get(`${quantityKey}${CORRECTED}`) ??
          null)
        : ownMatch;

      found.set(item.key, { isQuantity, match });

      if (isComplete || match) {
        this.cache.set(cacheKey, { isQuantity, match });
      }
    });

    return { found, isComplete };
  }
}

export default GearPasteFinder;
