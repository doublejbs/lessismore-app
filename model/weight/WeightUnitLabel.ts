import WeightUnit from './WeightUnit';

// 단위 이름은 세 언어 공통 표기라 번역하지 않는다(WU-2·WU-3).
export const WEIGHT_UNIT_LABELS: Record<WeightUnit, string> = {
  [WeightUnit.Metric]: 'kg · g',
  [WeightUnit.Imperial]: 'lb · oz',
};
