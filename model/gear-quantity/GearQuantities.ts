import { pickGearMap, toGearMapEntries } from '@/model/bag/BagGearMap';
import { parseGearWeight } from '@/model/gear/GearWeight';

export const MIN_GEAR_QUANTITY = 1;
export const MAX_GEAR_QUANTITY = 99;

/** 장비 ID → 수량. 2개 이상만 들어 있어 `getGearQuantity`로 읽는다(GQ-1). */
export type GearQuantityMap = ReadonlyMap<string, number>;

/** `gearQuantities` 필드에 쓰는 모양(DM-5·DM-26). */
export type GearQuantityData = Record<string, number>;

/** 장비 하나의 저장 변경. 1이면 저장된 값을 지운다. */
export interface GearQuantityChange {
  readonly gearId: string;
  readonly quantity: number;
}

export interface WeighedGear {
  /** 한 개 무게(g). */
  readonly weight: unknown;
  readonly quantity: number;
}

/** 1~99의 정수가 아니면 1로 본다. 웹 함수 `functions/gearQuantity.js`의 `readQuantity`와 같은 규칙이다. */
export const parseGearQuantity = (value: unknown): number => {
  return typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= MIN_GEAR_QUANTITY &&
    value <= MAX_GEAR_QUANTITY
    ? value
    : MIN_GEAR_QUANTITY;
};

export const isMultipleQuantity = (quantity: number): boolean => {
  return quantity > MIN_GEAR_QUANTITY;
};

/** 저장된 `gearQuantities`를 읽는다. */
export const parseGearQuantities = (value: unknown): GearQuantityMap => {
  return new Map(
    toGearMapEntries(value)
      .map(([gearId, quantity]): [string, number] => [
        gearId,
        parseGearQuantity(quantity),
      ])
      .filter(([, quantity]) => isMultipleQuantity(quantity))
  );
};

export const getGearQuantity = (
  quantities: GearQuantityMap,
  gearId: string
): number => {
  return quantities.get(gearId) ?? MIN_GEAR_QUANTITY;
};

/** 담긴 장비의 2개 이상인 값이 있을 때만 `gearQuantities` 필드를 만든다. */
export const toGearQuantitiesField = (
  quantities: GearQuantityMap,
  gearIds: readonly string[]
): { gearQuantities?: GearQuantityData } => {
  const gearQuantities = Object.fromEntries(
    Object.entries(pickGearMap(quantities, gearIds)).filter(([, quantity]) =>
      isMultipleQuantity(quantity)
    )
  );

  return Object.keys(gearQuantities).length > 0 ? { gearQuantities } : {};
};

/** 공개 사본의 장비에 싣는 값. 2개 이상일 때만 키가 있다(GQ-7). */
export const toGearQuantityField = (
  quantity: number
): { quantity?: number } => {
  return isMultipleQuantity(quantity) ? { quantity } : {};
};

/** 같은 장비로 모인 수량을 더한다. 99에서 멈춘다(GQ-6). */
export const addGearQuantity = (
  quantities: Map<string, number>,
  gearId: string,
  quantity: number
) => {
  quantities.set(
    gearId,
    Math.min((quantities.get(gearId) ?? 0) + quantity, MAX_GEAR_QUANTITY)
  );
};

/** `한 개 무게 × 수량`(g). 이 곱셈은 여기에만 둔다. */
export const getGearTotalWeight = ({
  weight,
  quantity,
}: WeighedGear): number => {
  const unitWeight = parseGearWeight(weight);

  // 소수 무게를 곱하고 남는 오차가 보이지 않게 0.01g에서 반올림한다(BW-2와 같은 자릿수).
  return isMultipleQuantity(quantity)
    ? Math.round(unitWeight * quantity * 100) / 100
    : unitWeight;
};

/** 수량을 곱한 무게의 합(g). */
export const sumGearWeights = (gears: readonly WeighedGear[]): number => {
  return gears.reduce((sum, gear) => sum + getGearTotalWeight(gear), 0);
};
