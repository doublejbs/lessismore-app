import GearRole from '@/model/gear-role/GearRole';
import { GearRoleMap } from '@/model/gear-role/GearRoles';
import { GearImportItem } from './GearImportItem';

// 둘 다 표시된 항목은 착용으로 본다(BW-5).
const getImportRole = ({
  worn,
  consumable,
}: Pick<GearImportItem, 'worn' | 'consumable'>): GearRole => {
  if (worn) {
    return GearRole.Worn;
  }

  return consumable ? GearRole.Consumable : GearRole.Carried;
};

/**
 * 고른 항목의 LighterPack 표시를 여행에 담을 장비의 구분으로 바꾼다(BW-5). 표시가 없는 항목도
 * `Carried`로 넣는다 — 음식이 기본값(소모품)으로 읽혀 원래 목록의 기본 무게와 달라지지 않게.
 * 여러 항목이 한 장비로 이어지면 먼저 나온 항목의 값을 쓴다.
 */
export const getImportedGearRoles = (
  items: readonly Pick<GearImportItem, 'key' | 'worn' | 'consumable'>[],
  gearIds: ReadonlyMap<string, string>
): GearRoleMap => {
  const roles = new Map<string, GearRole>();

  items.forEach(item => {
    const gearId = gearIds.get(item.key);

    if (gearId && !roles.has(gearId)) {
      roles.set(gearId, getImportRole(item));
    }
  });

  return roles;
};
