import GearFilter from '@/model/gear/GearFilter';
import {
  sumGearWeights,
  WeighedGear,
} from '@/model/gear-quantity/GearQuantities';

/** `핵심 장비` 묶음의 키. `GearFilter` 값과 겹치지 않는다. */
export const CORE_GEAR_KEY = '__base__';

// 핵심 장비 묶음에 들어가는 그룹과 구성 줄의 순서(WB-1).
const CORE_GEAR_FILTERS: readonly GearFilter[] = [
  GearFilter.Backpack,
  GearFilter.Tent,
  GearFilter.SleepingBag,
  GearFilter.Mat,
];

export type WeightBreakdownCategory = GearFilter | typeof CORE_GEAR_KEY;

export interface WeightBreakdownGear extends WeighedGear {
  /** 1차 그룹(DM-4). */
  readonly category: GearFilter;
}

/** 핵심 장비 구성 한 조각. 무게는 그램이다. */
export interface WeightBreakdownPart {
  readonly category: GearFilter;
  readonly weight: number;
  /** 여러 종류가 담긴 조각은 어느 장비의 수량인지 알 수 없어 1이다(GQ-3). */
  readonly quantity: number;
}

export interface WeightBreakdownItem {
  readonly category: WeightBreakdownCategory;
  /** 그램. */
  readonly weight: number;
  /** 0~100. 반올림하지 않은 값이다. */
  readonly percentage: number;
  /** 핵심 장비에 담긴 것만. 다른 카테고리는 비어 있다. */
  readonly parts: readonly WeightBreakdownPart[];
}

export interface WeightBreakdown {
  readonly totalWeight: number;
  /** 무거운 순. */
  readonly items: readonly WeightBreakdownItem[];
}

// 소수 무게를 더하고 남는 오차가 `450.00000000000006g`로 보이지 않게 한다(BW-2와 같은 자릿수).
const roundGrams = (grams: number): number => {
  return Math.round(grams * 100) / 100;
};

/** 표시할 그램 합. 숫자로 읽을 수 없는 값과 음수는 0으로 센다. */
export const getWeightSum = (gears: readonly WeighedGear[]): number => {
  return roundGrams(sumGearWeights(gears));
};

const getCategoryKey = (category: GearFilter): WeightBreakdownCategory => {
  return CORE_GEAR_FILTERS.includes(category) ? CORE_GEAR_KEY : category;
};

const getCoreParts = (
  gears: readonly WeightBreakdownGear[]
): WeightBreakdownPart[] => {
  return CORE_GEAR_FILTERS.flatMap(category => {
    const partGears = gears.filter(gear => gear.category === category);

    if (partGears.length === 0) {
      return [];
    }

    return [
      {
        category,
        weight: getWeightSum(partGears),
        quantity: partGears.length === 1 ? partGears[0].quantity : 1,
      },
    ];
  });
};

/** 장비 목록을 카테고리별 무게와 비중으로 나눈다(WB-1). 비중의 분모는 장비 무게 합이다. */
export const getWeightBreakdown = (
  gears: readonly WeightBreakdownGear[]
): WeightBreakdown => {
  const gearsByCategory = new Map<
    WeightBreakdownCategory,
    WeightBreakdownGear[]
  >();

  gears.forEach(gear => {
    const key = getCategoryKey(gear.category);

    gearsByCategory.set(key, [...(gearsByCategory.get(key) ?? []), gear]);
  });

  const total = sumGearWeights(gears);
  const items = Array.from(gearsByCategory, ([category, categoryGears]) => ({
    category,
    weight: getWeightSum(categoryGears),
    percentage: total > 0 ? (sumGearWeights(categoryGears) / total) * 100 : 0,
    parts: category === CORE_GEAR_KEY ? getCoreParts(gears) : [],
  })).sort((left, right) => right.percentage - left.percentage);

  return { totalWeight: roundGrams(total), items };
};
