import GearFilter from '@/model/gear/GearFilter';
import { parseGearWeight } from '@/model/gear/GearWeight';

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

export interface WeightBreakdownGear {
  /** 1차 그룹(DM-4). */
  readonly category: GearFilter;
  readonly weight: unknown;
}

/** 핵심 장비 구성 한 조각. 무게는 그램이다. */
export interface WeightBreakdownPart {
  readonly category: GearFilter;
  readonly weight: number;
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

const sumWeights = (weights: readonly unknown[]): number => {
  return weights.reduce<number>(
    (sum, weight) => sum + parseGearWeight(weight),
    0
  );
};

// 소수 무게를 더하고 남는 오차가 `450.00000000000006g`로 보이지 않게 한다(BW-2와 같은 자릿수).
const roundGrams = (grams: number): number => {
  return Math.round(grams * 100) / 100;
};

/** 표시할 그램 합. 숫자로 읽을 수 없는 값과 음수는 0으로 센다. */
export const getWeightSum = (weights: readonly unknown[]): number => {
  return roundGrams(sumWeights(weights));
};

const getCategoryKey = (category: GearFilter): WeightBreakdownCategory => {
  return CORE_GEAR_FILTERS.includes(category) ? CORE_GEAR_KEY : category;
};

const getCoreParts = (
  gears: readonly WeightBreakdownGear[]
): WeightBreakdownPart[] => {
  return CORE_GEAR_FILTERS.flatMap(category => {
    const weights = gears
      .filter(gear => gear.category === category)
      .map(({ weight }) => weight);

    return weights.length > 0
      ? [{ category, weight: getWeightSum(weights) }]
      : [];
  });
};

/** 장비 목록을 카테고리별 무게와 비중으로 나눈다(WB-1). 비중의 분모는 장비 무게 합이다. */
export const getWeightBreakdown = (
  gears: readonly WeightBreakdownGear[]
): WeightBreakdown => {
  const weightsByCategory = new Map<WeightBreakdownCategory, unknown[]>();

  gears.forEach(({ category, weight }) => {
    const key = getCategoryKey(category);

    weightsByCategory.set(key, [...(weightsByCategory.get(key) ?? []), weight]);
  });

  const total = sumWeights(gears.map(({ weight }) => weight));
  const items = Array.from(weightsByCategory, ([category, weights]) => ({
    category,
    weight: getWeightSum(weights),
    percentage: total > 0 ? (sumWeights(weights) / total) * 100 : 0,
    parts: category === CORE_GEAR_KEY ? getCoreParts(gears) : [],
  })).sort((left, right) => right.percentage - left.percentage);

  return { totalWeight: roundGrams(total), items };
};
