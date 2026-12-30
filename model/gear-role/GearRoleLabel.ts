import { getAppTranslation } from '@/model/l10n/L10nRegistry';
import { isMultipleQuantity } from '@/model/gear-quantity/GearQuantities';
import GearRole from './GearRole';

/**
 * 장비 행 메타에 붙이는 이름. 배낭에 넣는 장비는 표시하지 않는다(BW-2).
 * 여러 개 담은 장비는 한 개만 착용으로 세므로 `착용 1개`로 적는다(GQ-4).
 */
export const getGearRoleLabel = (role: GearRole, quantity = 1): string => {
  switch (role) {
    case GearRole.Worn:
      return getAppTranslation(
        isMultipleQuantity(quantity) ? 'gearRole.wornOne' : 'gearRole.worn'
      );
    case GearRole.Consumable:
      return getAppTranslation('gearRole.consumable');
    case GearRole.Carried:
      return '';
  }
};
