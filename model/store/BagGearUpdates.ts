import { deleteField, FieldPath, FieldValue } from 'firebase/firestore';
import { getStoredGearIds } from '@/model/bag/BagGearMap';
import { parseGearWeight } from '@/model/gear/GearWeight';
import {
  GearQuantityChange,
  getGearQuantity,
  isMultipleQuantity,
  parseGearQuantities,
} from '@/model/gear-quantity/GearQuantities';
import { getWeightSum } from '@/model/weight/WeightBreakdown';
import BagGearField from './BagGearField';

/** 문서에 담길 장비 하나. `weight`는 한 개 무게(g)다. */
export interface StoredGear {
  readonly id: string;
  readonly weight: unknown;
}

// 여행·템플릿 문서의 장비별 값과 총 무게를 고치는 `update` 인자. 장비 ID에 점이 있어도 경로가
// 갈라지지 않게 문자열이 아니라 FieldPath로 가리킨다.

/**
 * 저장된 값이 있는 장비만 지운다. 주인 없는 옛 여행은 `weight`·`gears`만 고칠 수 있어, 없는 키까지
 * 지우려 하면 저장 전체가 거부된다(BW-4, GQ-5).
 */
export const toClearGearFieldUpdates = (
  field: BagGearField,
  stored: unknown,
  gearIds: readonly string[]
): (FieldPath | FieldValue)[] => {
  return getStoredGearIds(stored, gearIds).flatMap(gearId => [
    new FieldPath(field, gearId),
    deleteField(),
  ]);
};

/** 바뀐 장비의 수량만 고친다. 1은 저장하지 않으므로 저장된 값이 있을 때만 지운다(GQ-1). */
export const toGearQuantityUpdates = (
  stored: unknown,
  changes: readonly GearQuantityChange[]
): (FieldPath | FieldValue | number)[] => {
  return [
    ...changes
      .filter(({ quantity }) => isMultipleQuantity(quantity))
      .flatMap(({ gearId, quantity }) => [
        new FieldPath(BagGearField.Quantities, gearId),
        quantity,
      ]),
    ...toClearGearFieldUpdates(
      BagGearField.Quantities,
      stored,
      changes
        .filter(({ quantity }) => !isMultipleQuantity(quantity))
        .map(({ gearId }) => gearId)
    ),
  ];
};

/**
 * 문서에 담길 장비의 총 무게(g). 저장된 수량에 이번 변경을 얹어 계산하므로, 아직 저장하지 않은 수량이
 * 있어도 문서의 무게와 수량은 늘 맞는다(GQ-2).
 */
export const getStoredGearsWeight = (
  gears: readonly StoredGear[],
  storedQuantities: unknown,
  changes: readonly GearQuantityChange[]
): number => {
  const quantities = new Map(parseGearQuantities(storedQuantities));

  changes.forEach(({ gearId, quantity }) => quantities.set(gearId, quantity));

  return getWeightSum(
    gears.map(({ id, weight }) => ({
      weight,
      quantity: getGearQuantity(quantities, id),
    }))
  );
};

/** 저장된 총 무게에 차이를 더한다. 다른 저장과 같이 0.01g에서 반올림하고 0 아래로 내려가지 않는다. */
export const getChangedBagWeight = (
  storedWeight: unknown,
  difference: number
): number => {
  const weight = parseGearWeight(storedWeight) + difference;

  return Math.max(0, Math.round(weight * 100) / 100);
};
