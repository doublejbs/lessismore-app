import { ImperativeRouter } from 'expo-router';
import { makeAutoObservable, observable, runInAction } from 'mobx';
import Gear from '@/model/gear/Gear';
import {
  getGearQuantity,
  GearQuantityMap,
} from '@/model/gear-quantity/GearQuantities';
import GearRole from './GearRole';
import GearRoleEditDispatcher from './GearRoleEditDispatcher';
import {
  getGearRoleChanges,
  getGearRoleWeights,
  GearRoleMap,
  resolveGearRole,
} from './GearRoles';

/** 착용·소모품 나누기(BW-3). `완료`를 누를 때까지 저장하지 않는다. */
class GearRoleEdit {
  public static from(
    router: ImperativeRouter,
    bagId: string,
    dispatcher: GearRoleEditDispatcher
  ) {
    return new GearRoleEdit(router, bagId, dispatcher);
  }

  private gears: Gear[] = [];
  private totalWeight = 0;
  private savedRoles: GearRoleMap = new Map();
  private gearQuantities: GearQuantityMap = new Map();
  private readonly roles = observable.map<string, GearRole>();
  // 지금 켜고 끄는 구분(위쪽 칩).
  private activeRole = GearRole.Worn;
  private initialized = false;
  private loadFailed = false;
  private saving = false;
  // 저장하는 동안 화면을 나갔으면 끝난 뒤 한 번 더 뒤로 가지 않는다.
  private mounted = false;
  // 뒤로 가기는 한 번만 한다 — 화면이 닫히는 동안 버튼을 또 누르면 여행 상세까지 닫힌다.
  private closing = false;

  private constructor(
    private readonly router: ImperativeRouter,
    private readonly bagId: string,
    private readonly dispatcher: GearRoleEditDispatcher
  ) {
    makeAutoObservable<
      GearRoleEdit,
      | 'router'
      | 'dispatcher'
      | 'gears'
      | 'savedRoles'
      | 'gearQuantities'
      | 'roles'
      | 'mounted'
      | 'closing'
    >(this, {
      router: false,
      dispatcher: false,
      gears: observable.ref,
      savedRoles: false,
      gearQuantities: observable.ref,
      roles: false,
      mounted: false,
      closing: false,
    });
  }

  public async initialize() {
    this.mounted = true;
    this.loadFailed = false;

    try {
      const { gears, weight, gearRoles, gearQuantities } =
        await this.dispatcher.get(this.bagId);

      runInAction(() => {
        this.gears = gears;
        this.totalWeight = weight;
        this.savedRoles = gearRoles;
        this.gearQuantities = gearQuantities;
        this.roles.replace(Array.from(gearRoles));
        this.initialized = true;
      });
    } catch (error) {
      console.warn('착용·소모품 조회 실패:', error); // l10n-ignore: 개발자 로그
      runInAction(() => {
        this.loadFailed = true;
      });
    }
  }

  public dispose() {
    this.mounted = false;
  }

  public isInitialized() {
    return this.initialized;
  }

  public isLoadFailed() {
    return this.loadFailed;
  }

  public isSaving() {
    return this.saving;
  }

  public getGears() {
    return this.gears;
  }

  public getActiveRole() {
    return this.activeRole;
  }

  public setActiveRole(value: GearRole) {
    this.activeRole = value;
  }

  public getRole(gear: Gear): GearRole {
    return resolveGearRole(this.roles, this.toTarget(gear));
  }

  public getQuantity(gear: Gear): number {
    return getGearQuantity(this.gearQuantities, gear.getId());
  }

  public isSelected(gear: Gear) {
    return this.getRole(gear) === this.activeRole;
  }

  // 다른 쪽으로 정한 장비도 지금 칩으로 옮긴다. 끄면 배낭에 넣는 것이 된다.
  public toggle(gear: Gear) {
    if (this.saving) {
      return;
    }

    this.roles.set(
      gear.getId(),
      this.isSelected(gear) ? GearRole.Carried : this.activeRole
    );
  }

  // 기본 무게(g).
  public getBaseWeight(): number {
    return getGearRoleWeights(
      this.totalWeight,
      this.roles,
      this.gears.map(gear => ({
        ...this.toTarget(gear),
        weight: gear.getWeight(),
        quantity: this.getQuantity(gear),
      }))
    ).base;
  }

  public async save() {
    if (this.saving || this.closing || !this.initialized) {
      return;
    }

    const changes = getGearRoleChanges(
      this.savedRoles,
      this.roles,
      this.gears.map(gear => this.toTarget(gear))
    );

    if (changes.length === 0) {
      this.back();

      return;
    }

    this.saving = true;

    try {
      await this.dispatcher.save(this.bagId, changes);
      this.dispatcher.logSave(
        this.countRole(GearRole.Worn),
        this.countRole(GearRole.Consumable)
      );

      if (this.mounted && !this.closing) {
        this.back();
      } else {
        this.dispatcher.notifyLateSave(this.bagId);
      }
    } catch (error) {
      console.warn('착용·소모품 저장 실패:', error); // l10n-ignore: 개발자 로그
      this.dispatcher.showSaveFailed();
      runInAction(() => {
        this.saving = false;
      });
    }
  }

  public back() {
    if (this.closing) {
      return;
    }

    this.closing = true;

    if (this.router.canGoBack()) {
      this.router.back();

      return;
    }

    // 주소로 바로 열어 돌아갈 화면이 없으면 그 여행 상세로 보낸다.
    this.router.replace(`/bag/${this.bagId}`);
  }

  private countRole(role: GearRole) {
    return this.gears.filter(gear => this.getRole(gear) === role).length;
  }

  private toTarget(gear: Gear) {
    return { id: gear.getId(), category: gear.getCategory() };
  }
}

export default GearRoleEdit;
