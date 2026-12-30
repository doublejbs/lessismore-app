import { parseGearWeight } from '@/model/gear/GearWeight';
import { getGearDisplayName } from '@/model/gear/GearDisplayName';
import { getAppLanguage } from '@/model/l10n/L10nRegistry';
import { GearData } from '@/model/store/GearStore';
import { GearImportItem } from './GearImportItem';
import { toComparableWeight } from './GearImportWeight';

// 표시 이름(대소문자·공백 무시)과 정수로 반올림한 무게가 모두 같으면 같은 장비로 본다(GE-10).
const toMatchKey = (name: string, weight: number): string => {
  return `${name.toLowerCase().replace(/\s+/g, '')}\n${toComparableWeight(weight)}`;
};

/**
 * 창고에 이미 있는 장비를 항목 key → 장비 id로 돌려준다(GE-10).
 *
 * **창고 장비 하나는 항목 하나에만 짝지운다** — 목록 안의 똑같은 항목 두 개는 합치지 않으므로
 * 창고에 하나만 있으면 두 번째는 새로 만든다. 다시 불러올 때도 두 개가 각각 짝을 찾는다.
 */
export const matchWarehouseGears = (
  items: readonly GearImportItem[],
  warehouse: readonly GearData[],
  // 다른 항목이 이미 쓰는 장비.
  usedIds: ReadonlySet<string> = new Set()
): Map<string, string> => {
  const idsByKey = new Map<string, string[]>();
  const matched = new Map<string, string>();

  warehouse
    .filter(({ id }) => !usedIds.has(id))
    .forEach(gear => {
      const key = toMatchKey(
        getGearDisplayName(gear, getAppLanguage()),
        parseGearWeight(gear.weight)
      );

      idsByKey.set(key, [...(idsByKey.get(key) ?? []), gear.id]);
    });

  items.forEach(item => {
    const gearId = idsByKey.get(toMatchKey(item.name, item.weight))?.shift();

    if (gearId) {
      matched.set(item.key, gearId);
    }
  });

  return matched;
};
