import { parseGearWeight } from '@/model/gear/GearWeight';
import { getAppTranslation } from '@/model/l10n/L10nRegistry';
import { formatGearWeight } from '@/model/weight/WeightText';
import { getGearTotalWeight, isMultipleQuantity } from './GearQuantities';

type FormatWeight = (grams: number | string) => string;

/** 이름 뒤나 무게를 모르는 장비에 적는 수량 → `×3`. */
export const formatGearQuantity = (quantity: number): string => {
  return `×${quantity}`;
};

/** 2개 이상이면 이름 뒤에 `×3`을 붙인다. */
export const withGearQuantity = (name: string, quantity: number): string => {
  return isMultipleQuantity(quantity)
    ? `${name} ${formatGearQuantity(quantity)}`
    : name;
};

/**
 * 장비 메타 맨 앞에 놓을 무게 조각(GQ-3). 1개면 `60g`, 2개 이상이면 `180g`·`60g × 3`이다.
 * 2개 이상인데 무게를 모르면 `×3`만 적는다. `weight`는 한 개 무게다.
 */
export const getGearWeightParts = (
  weight: number | string,
  quantity: number,
  formatWeight: FormatWeight = formatGearWeight
): string[] => {
  if (!isMultipleQuantity(quantity)) {
    return [formatWeight(weight)];
  }

  if (parseGearWeight(weight) === 0) {
    return [formatGearQuantity(quantity)];
  }

  return [
    formatWeight(getGearTotalWeight({ weight, quantity })),
    `${formatWeight(weight)} × ${quantity}`,
  ];
};

/**
 * 무게가 한 자리뿐인 곳에 적는 표기 → `×2 820g`. `totalWeight`는 이미 수량을 곱한 무게다.
 * 2개 이상인데 무게를 모르면 `×2`만 적는다.
 */
export const formatQuantityWeight = (
  totalWeight: number,
  quantity: number,
  formatWeight: (grams: number) => string = formatGearWeight
): string => {
  if (!isMultipleQuantity(quantity)) {
    return formatWeight(totalWeight);
  }

  return [
    formatGearQuantity(quantity),
    totalWeight > 0 ? formatWeight(totalWeight) : '',
  ]
    .filter(Boolean)
    .join(' ');
};

/** 화면 낭독용 무게 → `180g, 수량 3개`. */
export const getGearWeightLabel = (
  weight: number | string,
  quantity: number,
  formatWeight: FormatWeight = formatGearWeight
): string => {
  if (!isMultipleQuantity(quantity)) {
    return formatWeight(weight);
  }

  const totalWeight = getGearTotalWeight({ weight, quantity });

  return [
    totalWeight > 0 ? formatWeight(totalWeight) : '',
    getAppTranslation('gearQuantity.quantity', { quantity }),
  ]
    .filter(Boolean)
    .join(', ');
};
