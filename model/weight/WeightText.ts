import {
  formatImperialGearWeight,
  formatImperialTotalWeight,
  formatImperialWeightLimit,
} from './WeightConversion';
import { isImperialWeight } from './WeightUnitRegistry';

/**
 * 고른 단위로 적은 무게 문자열의 단일 소스(WU-3). 화면에서 `kg`·`g`를 직접 붙이지 않는다.
 *
 * 온스는 항상 그램에서 환산한다. `kg·g` 자릿수는 화면마다 달라서 화면이 정한 값을 따로 받는다.
 */

const GRAMS_PER_KILOGRAM = 1000;

/** 장비 하나. `metricValue`는 `kg·g`일 때 적을 값으로, 생략하면 그램을 그대로 적는다. */
export const formatGearWeight = (
  grams: number | string,
  metricValue: number | string = grams
): string => {
  return isImperialWeight()
    ? formatImperialGearWeight(Number(grams))
    : `${metricValue}g`;
};

/** 배낭·여행 합계. `kilograms`는 `kg·g`일 때 적을, 화면이 이미 반올림한 값이다. */
export const formatTotalWeight = (
  grams: number,
  kilograms: number | string
): string => {
  return isImperialWeight()
    ? formatImperialTotalWeight(grams)
    : `${kilograms}kg`;
};

/** 소수 둘째 자리까지 반올림한 합계 → `5.1kg`. 여행 상세의 총 무게와 같은 자릿수다. */
export const formatRoundedTotalWeight = (grams: number): string => {
  return formatTotalWeight(
    grams,
    Math.round((grams / GRAMS_PER_KILOGRAM) * 100) / 100
  );
};

/** 1kg 미만이면 `g`로 적는 합계 → `6.61kg` / `450g`. */
export const formatCompactTotalWeight = (grams: number): string => {
  if (isImperialWeight()) {
    return formatImperialTotalWeight(grams);
  }

  return grams >= GRAMS_PER_KILOGRAM
    ? `${(grams / GRAMS_PER_KILOGRAM).toFixed(2)}kg`
    : `${grams}g`;
};

/**
 * 카테고리 무게(WB-3) → `1.2kg` / `450.5g`. 끝자리 0은 적지 않는다.
 * g로 반올림해 1000이 되면 kg로 적는다.
 */
export const formatCategoryWeight = (grams: number): string => {
  const roundedGrams = Math.round(grams * 100) / 100;

  return isImperialWeight() || roundedGrams >= GRAMS_PER_KILOGRAM
    ? formatRoundedTotalWeight(grams)
    : `${roundedGrams}g`;
};

/** 공유 이미지의 대문자 합계 → `7.2 KG` / `15 LB 14 OZ`. */
export const formatUppercaseTotalWeight = (
  grams: number,
  kilograms: string,
  metricSeparator = ''
): string => {
  return isImperialWeight()
    ? formatImperialTotalWeight(grams).toUpperCase()
    : `${kilograms}${metricSeparator}KG`;
};

/** kg 문자열로 저장된 배낭 무게(박지 후기). 저장 형식은 그대로 두고 표시만 바꾼다(WU-4). */
export const formatStoredKilograms = (kilograms: string): string => {
  if (!isImperialWeight()) {
    return `${kilograms}kg`;
  }

  // 저장된 값이라 문자열이 아닐 수도 있다.
  return String(kilograms).trim() === ''
    ? ''
    : formatImperialTotalWeight(Number(kilograms) * GRAMS_PER_KILOGRAM);
};

/** 총 무게 상한 → `5kg` / `11 lb`(WU-6). */
export const formatWeightLimit = (grams: number): string => {
  return isImperialWeight()
    ? formatImperialWeightLimit(grams)
    : `${grams / GRAMS_PER_KILOGRAM}kg`;
};

export interface WeightTextParts {
  readonly value: string;
  readonly unit: string;
}

/**
 * 숫자와 단위의 서체가 다른 자리(스냅샷 구간 합계)용 조각.
 * `lb·oz`는 단위가 숫자 사이에 끼므로 나누지 않고 `value`에 다 담는다.
 */
export const getTotalWeightParts = (
  grams: number,
  metricValue: string
): WeightTextParts => {
  return isImperialWeight()
    ? { value: formatImperialTotalWeight(grams), unit: '' }
    : { value: metricValue, unit: 'g' };
};

/** 무게 칸 제목에 넣을 단위(WU-5). */
export const getWeightInputUnit = (): string => {
  return isImperialWeight() ? 'oz' : 'g';
};
