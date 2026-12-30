import { makeAutoObservable } from 'mobx';
import BagStore from '@/model/store/BagStore';
import GearStore from '@/model/store/GearStore';
import Gear from '@/model/gear/Gear';
import {
  getGearQuantity,
  GearQuantityMap,
} from '@/model/gear-quantity/GearQuantities';
import { getWeightSum } from '@/model/weight/WeightBreakdown';
import GearFilter from '@/model/gear/GearFilter';
import { ImperativeRouter } from 'expo-router';
import app from '@/model/app/App';

class BagUseless {
  public static new(router: ImperativeRouter, id: string) {
    return new BagUseless(id, router, app.getBagStore()!, app.getGearStore()!);
  }

  private gears: Gear[] = [];
  // 이 여행에 담은 장비 수량(GQ-3).
  private gearQuantities: GearQuantityMap = new Map();
  private selectedGears: Gear[] = [];
  private uselessGears: Gear[] = [];
  private initialized = false;

  private constructor(
    private readonly id: string,
    private readonly router: ImperativeRouter,
    private readonly bagStore: BagStore,
    private readonly gearStore: GearStore
  ) {
    makeAutoObservable(this);
  }

  public async initialize() {
    const gears = await this.fetchGears();
    gears.forEach(gear => {
      if (gear.hasUseless(this.id)) {
        this.uselessGears.push(gear);
      } else if (gear.hasUsed(this.id)) {
        this.pushSelectedGear(gear);
      }
    });

    if (!this.selectedGears.length && !this.uselessGears.length) {
      this.setSelectedGears(gears);
    }

    this.setInitialized();
  }

  private async fetchGears() {
    const { gears, gearQuantities } = await this.bagStore.getBag(this.id, [
      GearFilter.All,
    ]);
    this.setGears(gears);
    this.setGearQuantities(gearQuantities);

    return gears;
  }

  private pushSelectedGear(gear: Gear) {
    this.selectedGears.push(gear);
  }

  private setGears(value: Gear[]) {
    this.gears = value;
  }

  private setGearQuantities(value: GearQuantityMap) {
    this.gearQuantities = value;
  }

  public getGearQuantity(gear: Gear): number {
    return getGearQuantity(this.gearQuantities, gear.getId());
  }

  // 담은 장비 무게 합(g).
  public getTotalWeightGram(): number {
    return this.sumWeight(this.gears);
  }

  // 사용한 장비 무게 합(g).
  public getSelectedWeightGram(): number {
    return this.sumWeight(this.gears.filter(gear => this.isSelected(gear)));
  }

  private sumWeight(gears: Gear[]): number {
    return getWeightSum(
      gears.map(gear => ({
        weight: gear.getWeight(),
        quantity: this.getGearQuantity(gear),
      }))
    );
  }

  private setSelectedGears(value: Gear[]) {
    this.selectedGears = value;
  }

  private setInitialized() {
    this.initialized = true;
  }

  public isInitialized() {
    return this.initialized;
  }

  public getAllCount() {
    return this.gears.length;
  }

  public getSelectedCount() {
    return this.selectedGears.length;
  }

  public getGears() {
    return this.gears;
  }

  public isSelected(gear: Gear) {
    return this.selectedGears.some(selectedGear => selectedGear.isSame(gear));
  }

  public toggle(gear: Gear) {
    if (this.isSelected(gear)) {
      this.unselect(gear);
    } else {
      this.select(gear);
    }
  }

  private unselect(gear: Gear) {
    this.selectedGears = this.selectedGears.filter(
      selectedGear => !selectedGear.isSame(gear)
    );
    this.uselessGears.push(gear);
  }

  private select(gear: Gear) {
    this.uselessGears = this.uselessGears.filter(
      uselessGear => !uselessGear.isSame(gear)
    );
    this.selectedGears.push(gear);
  }

  public toggleSelectAll() {
    if (this.getSelectedCount() > 0) {
      this.setSelectedGears([]);
    } else {
      this.setSelectedGears(this.gears);
    }
  }

  public async save() {
    await this.gearStore.updateGears(
      this.gears.map(gear => {
        if (
          this.selectedGears.some(selectedGear => selectedGear.isSame(gear))
        ) {
          return gear.removeUseless(this.id);
        } else {
          return gear.appendUseless(this.id);
        }
      })
    );
    this.back();
  }

  public back() {
    this.router.back();
  }
}

export default BagUseless;
