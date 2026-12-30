import { pickGearMap, toGearMapEntries } from '@/model/bag/BagGearMap';
import { getGroupForCategory } from '@/model/gear/GearCategoryGroups';
import GearFilter from '@/model/gear/GearFilter';
import { parseGearWeight } from '@/model/gear/GearWeight';
import {
  getGearTotalWeight,
  WeighedGear,
} from '@/model/gear-quantity/GearQuantities';
import GearRole from './GearRole';

/** 장비 ID → 정한 값. 기본값은 들어 있지 않을 수 있어 `resolveGearRole`로 읽는다. */
export type GearRoleMap = ReadonlyMap<string, GearRole>;

/** `gearRoles` 필드에 쓰는 모양(DM-5·DM-26). */
export type GearRoleData = Record<string, GearRole>;

export interface GearRoleTarget {
  readonly id: string;
  readonly category: string;
}

/** 장비 하나의 저장 변경. `role`이 null이면 저장된 값을 지운다. */
export interface GearRoleChange {
  readonly gearId: string;
  readonly role: GearRole | null;
}

/** 그램 합계. */
export interface GearRoleWeights {
  readonly base: number;
  readonly worn: number;
  readonly consumable: number;
}

const GEAR_ROLES: readonly unknown[] = Object.values(GearRole);

const isGearRole = (value: unknown): value is GearRole => {
  return GEAR_ROLES.includes(value);
};

export const getDefaultGearRole = (category: string): GearRole => {
  return getGroupForCategory(category) === GearFilter.Food
    ? GearRole.Consumable
    : GearRole.Carried;
};

/** 저장된 `gearRoles`를 읽는다. 객체가 아니거나 모르는 값이면 없는 것으로 본다(BW-1). */
export const parseGearRoles = (value: unknown): GearRoleMap => {
  return new Map(
    toGearMapEntries(value).filter((entry): entry is [string, GearRole] =>
      isGearRole(entry[1])
    )
  );
};

export const resolveGearRole = (
  roles: GearRoleMap,
  { id, category }: GearRoleTarget
): GearRole => {
  return roles.get(id) ?? getDefaultGearRole(category);
};

/** 담긴 장비의 값만 남긴다 — 여행 복사·템플릿처럼 저장된 값을 그대로 옮길 때 쓴다(BW-4). */
export const pickGearRoles = (
  roles: GearRoleMap,
  gearIds: readonly string[]
): GearRoleData => {
  return pickGearMap(roles, gearIds);
};

/** 담긴 장비의 값에서 기본값과 같은 것을 뺀다(BW-1). */
export const toStoredGearRoles = (
  roles: GearRoleMap,
  gears: readonly GearRoleTarget[]
): GearRoleData => {
  return Object.fromEntries(
    gears.flatMap(gear => {
      const role = resolveGearRole(roles, gear);

      return role === getDefaultGearRole(gear.category)
        ? []
        : [[gear.id, role]];
    })
  );
};

/** 값이 있을 때만 `gearRoles` 필드를 만든다. */
export const toGearRolesField = (
  gearRoles: GearRoleData
): { gearRoles?: GearRoleData } => {
  return Object.keys(gearRoles).length > 0 ? { gearRoles } : {};
};

/** `before`에서 `after`로 바뀐 장비만 고른다(BW-3). */
export const getGearRoleChanges = (
  before: GearRoleMap,
  after: GearRoleMap,
  gears: readonly GearRoleTarget[]
): GearRoleChange[] => {
  return gears.flatMap(gear => {
    const role = resolveGearRole(after, gear);

    if (role === resolveGearRole(before, gear)) {
      return [];
    }

    return [
      {
        gearId: gear.id,
        role: role === getDefaultGearRole(gear.category) ? null : role,
      },
    ];
  });
};

/**
 * 총 무게를 기본 무게·착용·소모품으로 나눈다(BW-2). 같은 장비가 두 번 있어도 한 번만 센다.
 * 착용은 한 개만 착용으로 세고 나머지는 배낭에 넣은 것으로 본다. 소모품은 수량 전부를 센다(GQ-4).
 * 저장된 총 무게가 장비 합보다 작으면 기본 무게는 0이다.
 */
export const getGearRoleWeights = (
  totalWeight: number,
  roles: GearRoleMap,
  gears: readonly (GearRoleTarget & WeighedGear)[]
): GearRoleWeights => {
  const uniqueGears = new Map(gears.map(gear => [gear.id, gear]));
  let worn = 0;
  let consumable = 0;

  uniqueGears.forEach(gear => {
    const role = resolveGearRole(roles, gear);

    if (role === GearRole.Worn) {
      worn += parseGearWeight(gear.weight);
    } else if (role === GearRole.Consumable) {
      consumable += getGearTotalWeight(gear);
    }
  });

  // 소수 무게를 빼고 남는 오차가 `<1 oz`로 보이지 않게 0.01g에서 반올림한다(웹 공유 화면과 같다).
  const rest = Math.round((totalWeight - worn - consumable) * 100) / 100;

  return { base: Math.max(rest, 0), worn, consumable };
};
