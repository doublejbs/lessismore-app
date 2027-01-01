import { parseGearWeight } from '@/model/gear/GearWeight';
import { getGearDisplayName } from '@/model/gear/GearDisplayName';
import { getAppLanguage } from '@/model/l10n/L10nRegistry';
import { GearData } from '@/model/store/GearStore';
import { GearImportItem } from './GearImportItem';
import { toComparableWeight } from './GearImportWeight';

// 표시 이름(대소문자·공백 무시)과 정수로 반올림한 무게가 모두 같으면 같은 장비로 본다(GE-10).
const toNameKey = (name: string): string => {
  return name.toLowerCase().replace(/\s+/g, '');
};

const toMatchKey = (name: string, weight: number): string => {
  return `${toNameKey(name)}\n${toComparableWeight(weight)}`;
};

// 브랜드를 나눠 저장한 장비(GE-11)는 `{브랜드} {제품명}`으로도 찾는다.
const toBrandedNames = (gear: GearData, displayName: string): string[] => {
  return Array.from(new Set([gear.company, gear.companyKorean]))
    .filter(Boolean)
    .map(company => `${company} ${displayName}`);
};

const getItemNames = ({ name, customName }: GearImportItem): string[] => {
  return customName ? [name, `${customName.company} ${customName.name}`] : [name];
};

/** 무게 없이 이름만 견줄 때의 값(GE-12). */
export const getItemNameKeys = (item: GearImportItem): string[] => {
  return Array.from(new Set(getItemNames(item).map(toNameKey)));
};

export const getGearNameKeys = (gear: GearData): string[] => {
  const name = getGearDisplayName(gear, getAppLanguage());

  return Array.from(
    new Set([name, ...toBrandedNames(gear, name)].map(toNameKey))
  );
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
  // 브랜드를 붙인 이름. 브랜드를 나눠 저장하는 항목만 쓴다.
  const brandedIdsByKey = new Map<string, string[]>();
  const matched = new Map<string, string>();
  const used = new Set(usedIds);
  const addId = (ids: Map<string, string[]>, key: string, id: string) => {
    ids.set(key, [...(ids.get(key) ?? []), id]);
  };

  warehouse
    .filter(({ id }) => !usedIds.has(id))
    .forEach(gear => {
      const name = getGearDisplayName(gear, getAppLanguage());
      const weight = parseGearWeight(gear.weight);

      addId(idsByKey, toMatchKey(name, weight), gear.id);
      toBrandedNames(gear, name).forEach(branded => {
        addId(brandedIdsByKey, toMatchKey(branded, weight), gear.id);
      });
    });

  items.forEach(item => {
    const gearId = getItemNames(item)
      .map(name => toMatchKey(name, item.weight))
      .flatMap(key => [
        ...(idsByKey.get(key) ?? []),
        ...(item.customName ? (brandedIdsByKey.get(key) ?? []) : []),
      ])
      .find(id => !used.has(id));

    if (gearId) {
      used.add(gearId);
      matched.set(item.key, gearId);
    }
  });

  return matched;
};
