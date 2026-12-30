import { getGearFilterName } from '@/model/gear/GearFilterName';
import { getAppTranslation } from '@/model/l10n/L10nRegistry';
import { CORE_GEAR_KEY, WeightBreakdownCategory } from './WeightBreakdown';

export const getWeightBreakdownLabel = (
  category: WeightBreakdownCategory
): string => {
  return category === CORE_GEAR_KEY
    ? getAppTranslation('bagDetail.summary.base')
    : getGearFilterName(category);
};
