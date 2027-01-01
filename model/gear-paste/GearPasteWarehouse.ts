import Gear, { toGearExtra } from '@/model/gear/Gear';
import {
  CatalogCandidate,
  toCatalogCandidate,
  toWarehouseProduct,
} from '@/model/gear-import/CatalogCandidate';
import { createSameGearFinder } from '@/model/gear-import/CatalogGearMatcher';
import {
  getGearNameKeys,
  getItemNameKeys,
} from '@/model/gear-import/WarehouseGearMatcher';
import { GearData } from '@/model/store/GearStore';
import { GearPasteItem } from './GearPasteItem';

/** 항목 key → 이름이 맞는 창고 장비 id. */
type GearIdsByKey = ReadonlyMap<string, readonly string[]>;

export interface NamedGearMatches {
  // 하나로 정해진 항목 key → 창고 장비 id.
  readonly matched: Map<string, string>;
  // 여럿이라 정하지 못한 항목 key → 창고 장비 id들.
  readonly ambiguous: Map<string, readonly string[]>;
}

/**
 * 이름이 맞는 장비를 항목에 하나씩 나눠 준다. 같은 장비들을 바라보는 항목이 장비 수만큼 있으면
 * 순서대로 짝짓고, 장비가 더 많으면 고르지 않는다. 한 장비가 정해질 때마다 남은 것으로 다시 본다.
 */
const assignGears = (gearIdsByKey: GearIdsByKey): NamedGearMatches => {
  const matched = new Map<string, string>();
  const used = new Set<string>();
  let ambiguous = new Map<string, readonly string[]>();
  let isChanged = true;

  while (isChanged) {
    const groups = new Map<string, { keys: string[]; ids: string[] }>();

    isChanged = false;
    ambiguous = new Map();
    gearIdsByKey.forEach((gearIds, key) => {
      const ids = gearIds.filter(id => !used.has(id));

      if (matched.has(key) || ids.length === 0) {
        return;
      }

      const signature = JSON.stringify(ids);
      const group = groups.get(signature) ?? { keys: [], ids };

      group.keys.push(key);
      groups.set(signature, group);
      ambiguous.set(key, ids);
    });

    // 가리키는 장비가 적은 항목이 먼저 가져간다(`텐서 올시즌`이 `텐서`보다 앞선다).
    const group = Array.from(groups.values())
      .sort((a, b) => a.ids.length - b.ids.length)
      .find(({ keys, ids }) => ids.length <= keys.length);

    group?.ids.forEach((id, index) => {
      matched.set(group.keys[index], id);
      used.add(id);
      isChanged = true;
    });
  }

  return { matched, ambiguous };
};

/** 이름이 같은 창고 장비를 찾는다. 무게는 보지 않는다(GE-12). */
export const matchSameNameGears = (
  items: readonly GearPasteItem[],
  warehouse: readonly GearData[],
  usedIds: ReadonlySet<string>
): NamedGearMatches => {
  const idsByName = new Map<string, string[]>();

  warehouse
    .filter(({ id }) => !usedIds.has(id))
    .forEach(gear => {
      getGearNameKeys(gear).forEach(name => {
        idsByName.set(name, [...(idsByName.get(name) ?? []), gear.id]);
      });
    });

  return assignGears(
    new Map(
      items.map(item => [
        item.key,
        Array.from(
          new Set(
            getItemNameKeys(item).flatMap(name => idsByName.get(name) ?? [])
          )
        ),
      ])
    )
  );
};

export interface OwnedGearMatches {
  // 이름까지 같아 미리 고를 항목 key → 창고 장비 id.
  readonly matched: ReadonlyMap<string, string>;
  // 적은 말은 모두 맞지만 고르지 않은 항목 key → 창고 장비 id들. 이름까지 같은 것이 앞이다.
  readonly similar: ReadonlyMap<string, readonly string[]>;
}

/** 적은 말이 모두 맞는 창고의 카탈로그 장비를 찾는다(GE-12). */
export const matchOwnedCatalogGears = (
  items: readonly GearPasteItem[],
  warehouse: readonly GearData[],
  usedIds: ReadonlySet<string>,
  // 함께 견줄 고친 표기.
  toNames: (item: GearPasteItem) => readonly string[]
): OwnedGearMatches => {
  const findSameGears = createSameGearFinder(
    warehouse
      .filter(({ id, isCustom }) => !isCustom && !usedIds.has(id))
      .map(toWarehouseProduct)
  );
  const sameNameIds = new Map<string, readonly string[]>();
  const relatedIds = new Map<string, readonly string[]>();

  items
    .filter(({ isWeightMultiplied }) => !isWeightMultiplied)
    .forEach(item => {
      const gears = toNames(item).flatMap(findSameGears);
      const ids = new Set(
        gears
          .filter(({ isSameName }) => isSameName)
          .map(({ product }) => product.id)
      );

      sameNameIds.set(item.key, Array.from(ids));
      relatedIds.set(
        item.key,
        Array.from(new Set([...ids, ...gears.map(({ product }) => product.id)]))
      );
    });

  const { matched } = assignGears(sameNameIds);
  const assignedIds = new Set(matched.values());

  return {
    matched,
    similar: new Map(
      Array.from(relatedIds, ([key, ids]) => [
        key,
        ids.filter(id => !assignedIds.has(id)),
      ])
    ),
  };
};

/** 후보로 보일 창고 장비. 무게도 창고 값이다. */
export const toWarehouseCandidate = (gear: GearData): CatalogCandidate => {
  return toCatalogCandidate(
    new Gear(
      gear.id,
      gear.name,
      gear.company ?? '',
      gear.weight,
      true,
      gear.isCustom,
      gear.category ?? '',
      [],
      [],
      [],
      gear.createDate,
      gear.color ?? '',
      gear.companyKorean ?? '',
      gear.nameKorean ?? '',
      toGearExtra(gear)
    )
  );
};
