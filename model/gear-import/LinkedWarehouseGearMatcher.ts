import { GearData } from '@/model/store/GearStore';
import { toWarehouseProduct } from './CatalogCandidate';
import { isSameCatalogGear } from './CatalogGearMatcher';
import { GearImportItem } from './GearImportItem';
import { toComparableWeight } from './GearImportWeight';

/**
 * 앞서 카탈로그에 연결해 저장한 장비를 검색 없이 찾는다(GE-10).
 * 이름이 카탈로그 이름으로 바뀌어 있어 `matchWarehouseGears`로는 찾지 못한다.
 */
export const matchLinkedWarehouseGears = (
  items: readonly GearImportItem[],
  warehouse: readonly GearData[],
  usedIds: ReadonlySet<string>
): Map<string, string> => {
  const matched = new Map<string, string>();
  const used = new Set(usedIds);
  const products = warehouse
    .filter(({ isCustom }) => !isCustom)
    .map(toWarehouseProduct);

  items.forEach(item => {
    if (item.isWeightMultiplied || item.weight <= 0) {
      return;
    }

    const product = products.find(candidate => {
      return (
        !used.has(candidate.id) &&
        toComparableWeight(candidate.weight) ===
          toComparableWeight(item.weight) &&
        isSameCatalogGear(item.name, item.weight, candidate)
      );
    });

    if (product) {
      used.add(product.id);
      matched.set(item.key, product.id);
    }
  });

  return matched;
};
