import { getAppTranslation } from '@/model/l10n/L10nRegistry';
import GearRole from './GearRole';

/** 장비 행 메타에 붙이는 이름. 배낭에 넣는 장비는 표시하지 않는다(BW-2). */
export const getGearRoleLabel = (role: GearRole): string => {
  switch (role) {
    case GearRole.Worn:
      return getAppTranslation('gearRole.worn');
    case GearRole.Consumable:
      return getAppTranslation('gearRole.consumable');
    case GearRole.Carried:
      return '';
  }
};
