import {
  addGearQuantity,
  GearQuantityMap,
} from '@/model/gear-quantity/GearQuantities';
import { GearImportItem } from './GearImportItem';

/** 고른 항목의 수량을 여행에 담을 장비의 수량으로 바꾼다. 여러 항목이 한 장비로 이어지면 더한다(GQ-6). */
export const getImportedGearQuantities = (
  items: readonly Pick<GearImportItem, 'key' | 'quantity'>[],
  gearIds: ReadonlyMap<string, string>
): GearQuantityMap => {
  const quantities = new Map<string, number>();

  items.forEach(({ key, quantity }) => {
    const gearId = gearIds.get(key);

    if (gearId) {
      addGearQuantity(quantities, gearId, quantity);
    }
  });

  return quantities;
};
