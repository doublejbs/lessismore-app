import { makeAutoObservable, observable } from 'mobx';
import Gear from '@/model/gear/Gear';
import { GearRoleMap } from '@/model/gear-role/GearRoles';
import {
  GearQuantityMap,
  isMultipleQuantity,
} from '@/model/gear-quantity/GearQuantities';
import { GearData } from '@/model/store/GearStore';
import { getWeightSum } from '@/model/weight/WeightBreakdown';
import { CatalogCandidate, toLinkedGear } from './CatalogCandidate';
import { CatalogMatch } from './CatalogGearMatcher';
import GearImportDispatcher from './GearImportDispatcher';
import { GearImportItem } from './GearImportItem';
import { toWarehouseWeights, WAREHOUSE_TIMEOUT_MS } from './GearImportMatches';
import { getImportedGearQuantities } from './GearImportQuantities';
import { getImportedGearRoles } from './GearImportRoles';
import GearImportSaveError from './GearImportSaveError';
import { RequestTimeoutError, withTimeout } from './RequestTimeout';
import { matchWarehouseGears } from './WarehouseGearMatcher';

// 저장 중에는 화면을 닫지 못하므로, 연결이 끊겨 Firestore 쓰기가 끝나지 않아도 풀려야 한다.
const SAVE_TIMEOUT_MS = 30000;

export interface GearImportSection<
  T extends GearImportItem = GearImportItem,
> {
  // 목록에 적힌 묶음 이름. 없으면 빈 문자열.
  readonly title: string;
  readonly data: readonly T[];
}

/** 확인 단계에 보여 줄 목록. */
export interface GearImportList<T extends GearImportItem = GearImportItem> {
  readonly items: readonly T[];
  readonly tripName: string;
  // 항목 key → 창고에 이미 있는 장비 id.
  readonly existingGearIds: Map<string, string>;
  readonly warehouseWeights: ReadonlyMap<string, number>;
  readonly matches: ReadonlyMap<string, CatalogMatch<CatalogCandidate>>;
  // 앞서 사용자가 고른 연결. null이면 입력한 이름 그대로 두기로 한 항목이다.
  readonly picks?: ReadonlyMap<string, CatalogCandidate | null>;
  readonly deselectedKeys?: ReadonlySet<string>;
}

export interface GearImportReviewOptions {
  readonly isTripEnabled: boolean;
  // 착용·소모품 표시가 있는 목록인지. 없으면 여행의 기본값에 맡긴다(BW-5).
  readonly hasRoles: boolean;
  // 여행 이름을 비웠을 때 쓸 이름.
  getDefaultTripName(): string;
}

type ReviewDispatcher = Pick<
  GearImportDispatcher,
  | 'isLoggedIn'
  | 'isOffline'
  | 'getWarehouseGears'
  | 'registerGears'
  | 'createTrip'
  | 'showLogIn'
>;

export interface GearImportSaveResult {
  // 여행을 만들지 않았으면 null.
  readonly bagId: string | null;
  readonly selectedCount: number;
  // 고른 항목 중 카탈로그 제품에 연결한 수.
  readonly linkedCount: number;
  // 고른 항목 중 이 화면에서 새로 만든 장비 수.
  readonly createdCount: number;
}

// 장비 저장까지는 끝났고 여행 생성만 실패했음을 `save`에 알린다.
class TripSaveError extends Error {}

// 시간 안에 끝나지 않아 결과를 모르는 쓰기가 남았음을 `save`에 알린다.
class PendingWriteError extends Error {}

const generateGearId = (): string => {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
};

/** 처음 나온 순서대로 목록에 적힌 묶음별로 나눈다. */
export const toSections = <T extends GearImportItem>(
  items: readonly T[]
): GearImportSection<T>[] => {
  const groups = new Map<string, T[]>();

  items.forEach(item => {
    const group = groups.get(item.sourceCategory);

    if (group) {
      group.push(item);
    } else {
      groups.set(item.sourceCategory, [item]);
    }
  });

  return Array.from(groups, ([title, data]) => ({ title, data }));
};

/** 읽은 목록 확인과 저장 — LighterPack 불러오기(GE-10)와 목록 붙여넣기(GE-12)가 함께 쓴다. */
class GearImportReview<T extends GearImportItem = GearImportItem> {
  public static from<T extends GearImportItem>(
    dispatcher: ReviewDispatcher,
    options: GearImportReviewOptions
  ) {
    return new GearImportReview<T>(dispatcher, options);
  }

  private items: readonly T[] = [];
  private sections: readonly GearImportSection<T>[] = [];
  private selectedKeys = new Set<string>();
  // 항목 key → 창고에 이미 있는 장비 id.
  private existingGearIds = new Map<string, string>();
  // 창고 장비 id → 무게(g). 창고 장비를 쓰는 항목은 이 무게로 담긴다.
  private warehouseWeights: ReadonlyMap<string, number> = new Map();
  // 항목 key → 카탈로그 후보. 연결을 바꿔도 그대로 둔다.
  private candidates = new Map<string, readonly CatalogCandidate[]>();
  // 항목 key → 연결한 카탈로그 장비.
  private links = new Map<string, CatalogCandidate>();
  private tripEnabled: boolean;
  private tripName = '';
  private saving = false;
  private saveError: GearImportSaveError | null = null;
  // 이 화면에서 만든 장비 id — 실패한 뒤 다시 시도해도 새 장비 수를 맞게 센다.
  private readonly createdGearIds = new Set<string>();
  // 처음 저장을 누른 때. 나눠 저장되거나 다시 시도해도 장비가 목록 순서로 놓인다.
  private saveBaseTime = 0;
  // 항목 key → 이 화면에서 저장을 시도한 장비 id.
  private readonly attemptedGearIds = new Map<string, string>();
  // 시간 초과로 결과를 모르는 쓰기. 남아 있는 동안 선택·이름·토글을 잠그고, 다시 시도할 때 먼저 기다린다 —
  // 바꾼 내용이 버려진 채 성공으로 보이거나 같은 장비·여행을 두 번 만들지 않는다.
  private pendingRegister: Promise<void> | null = null;
  // 여행은 뒤늦게 만들어졌어도 비우지 않는다 — 다시 누르면 새로 만들지 않고 그 여행으로 간다.
  private pendingTrip: Promise<string> | null = null;
  // `pendingTrip`에 담은 장비 id.
  private savedGearIds: string[] = [];
  // `savedGearIds`와 함께 정해지는 장비별 착용·소모품 구분(BW-5).
  private savedGearRoles: GearRoleMap = new Map();
  // 같은 때 정해지는 장비별 수량(GQ-6).
  private savedGearQuantities: GearQuantityMap = new Map();

  private constructor(
    private readonly dispatcher: ReviewDispatcher,
    private readonly options: GearImportReviewOptions
  ) {
    this.tripEnabled = options.isTripEnabled;

    makeAutoObservable<
      GearImportReview<T>,
      | 'dispatcher'
      | 'options'
      | 'candidates'
      | 'links'
      | 'warehouseWeights'
      | 'items'
      | 'sections'
      | 'createdGearIds'
      | 'saveBaseTime'
      | 'attemptedGearIds'
      | 'pendingRegister'
      | 'pendingTrip'
      | 'savedGearIds'
      | 'savedGearRoles'
      | 'savedGearQuantities'
    >(this, {
      dispatcher: false,
      options: false,
      candidates: observable.ref,
      links: observable.shallow,
      warehouseWeights: observable.ref,
      items: observable.ref,
      sections: observable.ref,
      createdGearIds: false,
      saveBaseTime: false,
      attemptedGearIds: false,
      pendingRegister: observable.ref,
      pendingTrip: observable.ref,
      savedGearIds: false,
      savedGearRoles: false,
      savedGearQuantities: false,
    });
  }

  /** 새 목록으로 바꾼다. 저장 결과를 기다리는 동안에는 부르지 않는다(`isLocked`). */
  public show({
    items,
    tripName,
    existingGearIds,
    warehouseWeights,
    matches,
    picks = new Map(),
    deselectedKeys = new Set(),
  }: GearImportList<T>) {
    this.items = items;
    this.sections = toSections(items);
    this.existingGearIds = existingGearIds;
    this.warehouseWeights = warehouseWeights;
    this.candidates = new Map(
      Array.from(matches, ([key, match]) => [key, match.candidates])
    );
    this.links = new Map();
    // 앞 목록의 순번으로 적어 둔 것이다.
    this.attemptedGearIds.clear();
    this.saveBaseTime = 0;

    const link = (
      item: T,
      ...candidates: (CatalogCandidate | null | undefined)[]
    ) => {
      const linked = candidates.find(
        candidate => candidate && !this.isTaken(item, candidate)
      );

      if (linked && !this.isExisting(item)) {
        this.links.set(item.key, linked);
      }
    };

    // 사용자가 고른 제품을 자동 연결이 먼저 가져가지 않게 한다.
    items.forEach(item => link(item, picks.get(item.key)));
    items
      .filter(({ key }) => !picks.has(key))
      .forEach(item => {
        const match = matches.get(item.key);

        link(item, match?.owned, match?.linked);
      });
    this.selectedKeys = new Set(
      items
        .filter(
          ({ key, selectedByDefault }) =>
            selectedByDefault && !deselectedKeys.has(key)
        )
        .map(item => item.key)
    );
    this.tripName = tripName;
  }

  public getSections() {
    return this.sections;
  }

  public isSelected(item: T) {
    return this.selectedKeys.has(item.key);
  }

  public isExisting(item: T) {
    return this.existingGearIds.has(item.key);
  }

  public getExistingGearId(item: T): string | null {
    return this.existingGearIds.get(item.key) ?? null;
  }

  // 카탈로그 연결을 고를 수 있는 항목의 후보. `이미 있음`이면 고를 것이 없다.
  public getCandidates(item: T): readonly CatalogCandidate[] {
    return this.isExisting(item) ? [] : (this.candidates.get(item.key) ?? []);
  }

  public getLinked(item: T): CatalogCandidate | null {
    return this.isExisting(item) ? null : (this.links.get(item.key) ?? null);
  }

  // 다른 항목이 이미 쓰는 제품인지. 카탈로그 장비는 창고에 하나만 담긴다.
  public isTaken(item: T, { id }: CatalogCandidate): boolean {
    const isUsed = (gearId: string, key: string) => {
      return gearId === id && key !== item.key;
    };

    return (
      Array.from(this.links).some(([key, linked]) => isUsed(linked.id, key)) ||
      Array.from(this.existingGearIds).some(([key, gearId]) =>
        isUsed(gearId, key)
      )
    );
  }

  // null이면 연결을 풀고 입력한 이름 그대로 저장한다.
  public setLinked(item: T, candidate: CatalogCandidate | null) {
    if (this.isLocked() || this.isExisting(item)) {
      return;
    }

    if (!candidate) {
      this.links.delete(item.key);
    } else if (!this.isTaken(item, candidate)) {
      this.links.set(item.key, candidate);
    }
  }

  // 여행에 담길 한 개 무게. 창고 장비를 쓰면 창고 무게고, 새로 담으면 목록에 적힌 무게다 — 없으면 연결한
  // 제품의 무게다. 연결을 고르는 판정은 이 값이 아니라 `item.weight`로 한다.
  public getWeight(item: T): number {
    const linked = this.links.get(item.key);
    const gearId = this.existingGearIds.get(item.key) ?? linked?.id;
    const warehouseWeight =
      gearId === undefined ? undefined : this.warehouseWeights.get(gearId);

    return warehouseWeight ?? (item.weight || (linked?.weight ?? 0));
  }

  /** 창고에 이미 있는 장비인지. */
  public isInWarehouse({ id }: CatalogCandidate): boolean {
    return this.warehouseWeights.has(id);
  }

  /** 새로 만들지 않고 창고 장비를 쓰는 항목인지. */
  public usesWarehouseGear(item: T): boolean {
    const linked = this.getLinked(item);

    return (
      this.isExisting(item) || (linked !== null && this.isInWarehouse(linked))
    );
  }

  public toggle(item: T) {
    if (this.isLocked()) {
      return;
    }

    if (!this.selectedKeys.delete(item.key)) {
      this.selectedKeys.add(item.key);
    }
  }

  public isAllSelected() {
    return this.selectedKeys.size === this.items.length;
  }

  public toggleAll() {
    if (this.isLocked()) {
      return;
    }

    this.selectedKeys = new Set(
      this.isAllSelected() ? [] : this.items.map(item => item.key)
    );
  }

  public getSelectedCount() {
    return this.selectedKeys.size;
  }

  public getSelectedWeight() {
    return getWeightSum(
      this.getSelectedItems().map(item => ({
        weight: this.getWeight(item),
        quantity: item.quantity,
      }))
    );
  }

  // 수량은 여행에만 저장된다 — 여행을 만들지 않으면 사라질 수량이 있는지(GQ-6).
  public shouldShowQuantityHint() {
    return (
      !this.tripEnabled &&
      this.items.some(({ quantity }) => isMultipleQuantity(quantity))
    );
  }

  public isTripEnabled() {
    return this.tripEnabled;
  }

  public setTripEnabled(value: boolean) {
    if (this.isLocked()) {
      return;
    }

    this.tripEnabled = value;
  }

  public getTripName() {
    return this.tripName;
  }

  public setTripName(value: string) {
    if (this.isLocked()) {
      return;
    }

    this.tripName = value;
  }

  // ── 저장 ────────────────────────────────────────────

  public canSave() {
    return this.selectedKeys.size > 0 && !this.saving;
  }

  public isSaving() {
    return this.saving;
  }

  // 앞선 저장이 시간 안에 끝나지 않아 결과를 기다리는 중인지.
  public hasPendingWrite() {
    return this.pendingRegister !== null || this.pendingTrip !== null;
  }

  // 선택·여행 이름·토글을 바꿀 수 없는 상태.
  public isLocked() {
    return this.saving || this.hasPendingWrite();
  }

  public getSaveError() {
    return this.saveError;
  }

  // 끝나면 결과를, 저장하지 못했으면 null을 돌려준다(이유는 `getSaveError`).
  public async save(): Promise<GearImportSaveResult | null> {
    if (!this.canSave()) {
      return null;
    }

    if (!this.dispatcher.isLoggedIn()) {
      this.dispatcher.showLogIn();

      return null;
    }

    if (this.dispatcher.isOffline()) {
      this.finishSaving(GearImportSaveError.Offline);

      return null;
    }

    const selected = this.getSelectedItems();
    const tripEnabled = this.tripEnabled;
    let gearIds: string[] = [];
    let bagId: string | null = null;

    this.startSaving();

    try {
      // 여행 만들기가 아직 끝나지 않았으면 장비는 이미 저장된 상태다.
      gearIds = this.pendingTrip
        ? this.savedGearIds
        : await this.saveGears(selected);

      if (tripEnabled) {
        bagId = await this.saveTrip(gearIds);
      }
    } catch (error) {
      console.warn('목록 저장 실패:', error); // l10n-ignore: 개발자 로그
      this.finishSaving(this.toSaveError(error));

      return null;
    }

    this.finishSaving(null);

    return {
      bagId,
      selectedCount: selected.length,
      linkedCount: selected.filter(({ key }) => this.links.has(key)).length,
      createdCount: gearIds.filter(id => this.createdGearIds.has(id)).length,
    };
  }

  // 결과를 기다리는 중이면 실패가 아니다 — 화면은 `hasPendingWrite`로 따로 안내한다.
  private toSaveError(error: unknown): GearImportSaveError | null {
    if (error instanceof PendingWriteError) {
      return null;
    }

    return error instanceof TripSaveError
      ? GearImportSaveError.Trip
      : GearImportSaveError.Gear;
  }

  // 저장 직전 창고를 다시 읽어 이미 있는 장비를 거른다 — 앞선 시도가 저장한 장비도 여기서 걸러진다.
  private async saveGears(
    selected: readonly T[]
  ): Promise<string[]> {
    if (this.pendingRegister) {
      await this.waitForRegister(this.pendingRegister);
    }

    const warehouse = await withTimeout(
      this.dispatcher.getWarehouseGears(),
      WAREHOUSE_TIMEOUT_MS
    );
    this.applyWarehouseWeights(warehouse);
    this.applyAttemptedGears(new Set(warehouse.map(({ id }) => id)));

    const gearIds = this.findSavedGears(selected, warehouse);

    this.saveBaseTime = this.saveBaseTime || Date.now();

    const entries = selected
      .filter(item => !gearIds.has(item.key))
      .map(item => {
        // `최근 추가순`에서도 목록 순서가 남도록 1ms씩 앞당긴다.
        const createDate = this.saveBaseTime - this.items.indexOf(item);
        const linked = this.links.get(item.key);
        const gear = linked
          ? toLinkedGear(linked, this.getWeight(item), createDate)
          : this.toGear(item, createDate);

        gearIds.set(item.key, gear.getId());
        this.createdGearIds.add(gear.getId());
        this.recordAttempt(item.key, gear.getId());

        return { gear, memo: item.memo };
      });

    if (entries.length > 0) {
      await this.waitForRegister(
        this.dispatcher.registerGears(entries, savedIds =>
          this.applyAttemptedGears(new Set(savedIds))
        )
      );
    }

    this.applySavedGears(gearIds);
    this.savedGearIds = selected.flatMap(item => gearIds.get(item.key) ?? []);
    this.savedGearRoles = this.options.hasRoles
      ? getImportedGearRoles(selected, gearIds)
      : new Map();
    this.savedGearQuantities = getImportedGearQuantities(selected, gearIds);

    return this.savedGearIds;
  }

  private applyWarehouseWeights(warehouse: readonly GearData[]) {
    this.warehouseWeights = toWarehouseWeights(warehouse);
  }

  // 같은 제품을 다른 항목으로 옮겨 연결했으면 앞선 시도는 잊는다 — 두 항목이 한 장비로 굳지 않게.
  private recordAttempt(key: string, gearId: string) {
    this.attemptedGearIds.forEach((attemptedId, attemptedKey) => {
      if (attemptedId === gearId) {
        this.attemptedGearIds.delete(attemptedKey);
      }
    });
    this.attemptedGearIds.set(key, gearId);
  }

  // 저장된 항목은 뒤 묶음이 실패해도 `이미 있음`으로 굳힌다 — 연결을 바꿔 다시 저장하면
  // 앞서 저장한 장비와 집계가 남는다. 응답을 못 받은 저장은 다시 시도할 때 창고를 읽어 알아낸다.
  private applyAttemptedGears(savedIds: ReadonlySet<string>) {
    this.attemptedGearIds.forEach((gearId, key) => {
      if (savedIds.has(gearId)) {
        this.existingGearIds.set(key, gearId);
      }
    });
  }

  // 새로 만들지 않고 창고 장비를 쓸 항목 key → 장비 id.
  private findSavedGears(
    selected: readonly T[],
    warehouse: readonly GearData[]
  ): Map<string, string> {
    const warehouseIds = new Set(warehouse.map(({ id }) => id));
    const gearIds = new Map<string, string>();

    selected.forEach(item => {
      const gearId =
        this.existingGearIds.get(item.key) ?? this.links.get(item.key)?.id;

      if (gearId && warehouseIds.has(gearId)) {
        gearIds.set(item.key, gearId);
      }
    });

    // 연결한 항목은 이름으로 찾지 않는다 — 고른 제품이 아닌 장비로 바뀐다.
    matchWarehouseGears(
      selected.filter(({ key }) => !gearIds.has(key) && !this.links.has(key)),
      warehouse,
      new Set(gearIds.values())
    ).forEach((gearId, key) => gearIds.set(key, gearId));

    return gearIds;
  }

  private async waitForRegister(request: Promise<void>): Promise<void> {
    try {
      await withTimeout(request, SAVE_TIMEOUT_MS);
    } catch (error) {
      if (!(error instanceof RequestTimeoutError)) {
        throw error;
      }

      this.keepPendingRegister(request);

      throw new PendingWriteError();
    }
  }

  // 끝나면 성공이든 실패든 잠금을 푼다 — 저장된 장비는 다음 시도에서 `이미 있음`으로 걸러진다.
  private keepPendingRegister(request: Promise<void>) {
    if (this.pendingRegister) {
      return;
    }

    this.pendingRegister = request;
    request.then(
      () => this.releasePendingRegister(null),
      () => this.releasePendingRegister(GearImportSaveError.Gear)
    );
  }

  private releasePendingRegister(error: GearImportSaveError | null) {
    this.pendingRegister = null;

    if (!this.saving) {
      this.saveError = error;
    }
  }

  private async saveTrip(gearIds: string[]): Promise<string> {
    const request =
      this.pendingTrip ??
      this.dispatcher.createTrip(
        this.tripName.trim() || this.options.getDefaultTripName(),
        gearIds,
        this.savedGearRoles,
        this.savedGearQuantities
      );

    try {
      return await withTimeout(request, SAVE_TIMEOUT_MS);
    } catch (error) {
      if (!(error instanceof RequestTimeoutError)) {
        throw new TripSaveError();
      }

      this.keepPendingTrip(request);

      throw new PendingWriteError();
    }
  }

  // 실패로 끝났을 때만 잠금을 푼다. 만들어졌으면 다시 눌렀을 때 그 여행으로 간다.
  private keepPendingTrip(request: Promise<string>) {
    if (this.pendingTrip) {
      return;
    }

    this.pendingTrip = request;
    request.catch(() => this.releasePendingTrip());
  }

  private releasePendingTrip() {
    this.pendingTrip = null;

    if (!this.saving) {
      this.saveError = GearImportSaveError.Trip;
    }
  }

  // 커스텀 장비 직접 입력(CustomGear)과 같은 모양이다. LighterPack에는 브랜드가 없어 비운다(GE-10).
  private toGear(item: T, createDate: number) {
    const { name, company } = item.customName ?? { name: item.name, company: '' };

    return new Gear(
      generateGearId(),
      name,
      company,
      String(item.weight),
      true,
      true,
      item.category,
      [],
      [],
      [],
      createDate,
      '',
      company,
      name
    );
  }

  private startSaving() {
    this.saving = true;
    this.saveError = null;
  }

  private finishSaving(error: GearImportSaveError | null) {
    this.saving = false;
    this.saveError = error;
  }

  private applySavedGears(gearIds: Map<string, string>) {
    gearIds.forEach((gearId, key) => {
      this.existingGearIds.set(key, gearId);
    });
  }

  private getSelectedItems() {
    return this.items.filter(item => this.selectedKeys.has(item.key));
  }
}

export default GearImportReview;
