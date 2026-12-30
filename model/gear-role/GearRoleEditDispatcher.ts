import app from '@/model/app/App';
import { resolveBagTotalWeight } from '@/model/bag/BagTotalWeight';
import Gear from '@/model/gear/Gear';
import {
  getGearQuantity,
  GearQuantityMap,
} from '@/model/gear-quantity/GearQuantities';
import { notifyLateBagSave } from '@/model/store/BagSaveSignal';
import { GearRoleChange, GearRoleMap } from './GearRoles';

export interface GearRoleEditData {
  readonly gears: Gear[];
  readonly weight: number;
  readonly gearRoles: GearRoleMap;
  readonly gearQuantities: GearQuantityMap;
}

/** 착용·소모품 나누기(BW-3)의 여행 읽기·쓰기. */
class GearRoleEditDispatcher {
  public static new() {
    return new GearRoleEditDispatcher();
  }

  private constructor() {}

  public async get(bagId: string): Promise<GearRoleEditData> {
    const { gears, weight, gearRoles, gearQuantities } = await app
      .getBagStore()!
      .getBagWithAllFilter(bagId);

    return {
      gears,
      weight: resolveBagTotalWeight(
        weight,
        gears.map(gear => ({
          id: gear.getId(),
          weight: gear.getWeight(),
          quantity: getGearQuantity(gearQuantities, gear.getId()),
        }))
      ),
      gearRoles,
      gearQuantities,
    };
  }

  public async save(
    bagId: string,
    changes: readonly GearRoleChange[]
  ): Promise<void> {
    await app.getBagStore()!.updateGearRoles(bagId, changes);
  }

  // 화면을 떠난 뒤 저장이 끝났을 때 열려 있는 그 여행의 상세가 다시 읽게 한다.
  public notifyLateSave(bagId: string): void {
    notifyLateBagSave(bagId);
  }

  public showSaveFailed(): void {
    app.getToastManager()?.showSimple(app.getL10n().t('gearRole.saveFailed'));
  }

  public logSave(wornCount: number, consumableCount: number): void {
    app.getAnalyticsManager()?.logClick('gear_role_save', {
      worn_count: wornCount,
      consumable_count: consumableCount,
    });
  }
}

export default GearRoleEditDispatcher;
