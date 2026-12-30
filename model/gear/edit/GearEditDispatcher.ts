import Gear from '@/model/gear/Gear';
import { parseGearWeight } from '@/model/gear/GearWeight';
import app from '@/model/app/App';
import GearStore from '@/model/store/GearStore';
import BagStore from '@/model/store/BagStore';

class GearEditDispatcher {
  public static new() {
    return new GearEditDispatcher(app.getGearStore()!, app.getBagStore()!);
  }

  private constructor(
    private readonly gearStore: GearStore,
    private readonly bagStore: BagStore
  ) {}

  public async getGear(id: string): Promise<Gear> {
    return await this.gearStore.getGear(id);
  }

  public async update(gear: Gear, clearNameJapanese: boolean) {
    await this.gearStore.update(gear, clearNameJapanese);
  }

  // 장비 메모 저장(GE-9) — 빈 값이면 필드를 지운다.
  public async saveMemo(gearId: string, memo: string) {
    await this.gearStore.saveMemo(gearId, memo);
  }

  public async updateBagWeight(
    bags: string[],
    gearId: string,
    previousWeight: string,
    newWeight: string
  ) {
    if (bags.length) {
      const weightDiff = parseGearWeight(newWeight) - parseGearWeight(previousWeight);
      await this.bagStore.updateBagsWeight(bags, gearId, weightDiff);
    }
  }

  public async remove(gear: Gear) {
    await this.gearStore.remove(gear);
  }
}

export default GearEditDispatcher;
