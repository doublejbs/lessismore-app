import { parseGearWeight } from '@/model/gear/GearWeight';
import { GearData } from '@/model/store/GearStore';
import CatalogMatchFinder from './CatalogMatchFinder';
import { GearImportItem } from './GearImportItem';
import { matchLinkedWarehouseGears } from './LinkedWarehouseGearMatcher';
import { withTimeout } from './RequestTimeout';
import { matchWarehouseGears } from './WarehouseGearMatcher';

export const WAREHOUSE_TIMEOUT_MS = 10000;

// 검색이 늦으면 연결 없이 확인 단계로 간다.
const CATALOG_TIMEOUT_MS = 5000;

/** 창고 장비 id → 무게(g). */
export const toWarehouseWeights = (
  warehouse: readonly GearData[]
): Map<string, number> => {
  return new Map(
    warehouse.map(({ id, weight }) => [id, parseGearWeight(weight)])
  );
};

/** 다른 항목이 쓰지 않는 창고 장비의 무게. */
export const getFreeWarehouseWeights = (
  warehouse: readonly GearData[],
  usedIds: ReadonlySet<string>
): Map<string, number> => {
  return toWarehouseWeights(warehouse.filter(({ id }) => !usedIds.has(id)));
};

/** 창고에 이미 있는 장비를 항목 key → 장비 id로 돌려준다(GE-10). */
export const findExistingGears = (
  items: readonly GearImportItem[],
  warehouse: readonly GearData[],
  // 다른 항목이 이미 쓰는 장비.
  usedIds: ReadonlySet<string> = new Set()
): Map<string, string> => {
  const existing = matchWarehouseGears(items, warehouse, usedIds);

  matchLinkedWarehouseGears(
    items.filter(({ key }) => !existing.has(key)),
    warehouse,
    new Set([...usedIds, ...existing.values()])
  ).forEach((gearId, key) => existing.set(key, gearId));

  return existing;
};

/**
 * 카탈로그 찾기를 시간 안에서 기다린다. 끝까지 찾았는지를 돌려준다.
 * 실패하거나 늦어도 던지지 않는다 — 그때까지 찾은 연결만으로 이어 간다(GE-10).
 */
export const findWithinTime = async (
  finder: CatalogMatchFinder,
  find: () => Promise<void>
): Promise<boolean> => {
  try {
    await withTimeout(find(), CATALOG_TIMEOUT_MS);

    return true;
  } catch (error) {
    console.warn('카탈로그 연결 실패:', error); // l10n-ignore: 개발자 로그

    return false;
  } finally {
    finder.stop();
  }
};
