import { makeAutoObservable, observable } from 'mobx';
import Gear from '@/model/gear/Gear';
import GearImportDispatcher from './GearImportDispatcher';
import { GearImportItem } from './GearImportItem';
import GearImportLoadError from './GearImportLoadError';
import GearImportLoadResult from './GearImportLoadResult';
import GearImportSaveError from './GearImportSaveError';
import GearImportStep from './GearImportStep';
import { parseLighterPackListId } from './LighterPackLink';
import { parseLighterPackItems, parseLighterPackListName } from './LighterPackList';
import { RequestTimeoutError, withTimeout } from './RequestTimeout';
import { matchWarehouseGears } from './WarehouseGearMatcher';

const DEFAULT_TRIP_NAME = 'LighterPack';

const WAREHOUSE_TIMEOUT_MS = 10000;

// 저장 중에는 화면을 닫지 못하므로, 연결이 끊겨 Firestore 쓰기가 끝나지 않아도 풀려야 한다.
const SAVE_TIMEOUT_MS = 30000;

export interface GearImportSection {
  // LighterPack 카테고리명. 없으면 빈 문자열.
  readonly title: string;
  readonly data: readonly GearImportItem[];
}

export interface GearImportSaveResult {
  // 여행을 만들지 않았으면 null.
  readonly bagId: string | null;
  readonly selectedCount: number;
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

// 처음 나온 순서대로 LighterPack 카테고리별로 묶는다.
const toSections = (items: readonly GearImportItem[]): GearImportSection[] => {
  const groups = new Map<string, GearImportItem[]>();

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

/** LighterPack 목록 불러오기(GE-10) — 링크 입력 → 확인 → 창고 저장·여행 만들기. */
class GearImport {
  public static from(dispatcher: GearImportDispatcher) {
    return new GearImport(dispatcher);
  }

  private step = GearImportStep.Link;
  private link = '';
  private loading = false;
  private loadError: GearImportLoadResult | null = null;
  private items: readonly GearImportItem[] = [];
  private sections: readonly GearImportSection[] = [];
  private selectedKeys = new Set<string>();
  // 항목 key → 창고에 이미 있는 장비 id.
  private existingGearIds = new Map<string, string>();
  private tripEnabled = true;
  private tripName = '';
  private saving = false;
  private saveError: GearImportSaveError | null = null;
  // 이 화면에서 만든 장비 id — 실패한 뒤 다시 시도해도 새 장비 수를 맞게 센다.
  private readonly createdGearIds = new Set<string>();
  // 시간 초과로 결과를 모르는 쓰기. 남아 있는 동안 선택·이름·토글을 잠그고, 다시 시도할 때 먼저 기다린다 —
  // 바꾼 내용이 버려진 채 성공으로 보이거나 같은 장비·여행을 두 번 만들지 않는다.
  private pendingRegister: Promise<void> | null = null;
  // 여행은 뒤늦게 만들어졌어도 비우지 않는다 — 다시 누르면 새로 만들지 않고 그 여행으로 간다.
  private pendingTrip: Promise<string> | null = null;
  // `pendingTrip`에 담은 장비 id.
  private savedGearIds: string[] = [];

  private constructor(private readonly dispatcher: GearImportDispatcher) {
    makeAutoObservable<
      GearImport,
      | 'dispatcher'
      | 'items'
      | 'sections'
      | 'createdGearIds'
      | 'pendingRegister'
      | 'pendingTrip'
      | 'savedGearIds'
    >(this, {
      dispatcher: false,
      items: observable.ref,
      sections: observable.ref,
      createdGearIds: false,
      pendingRegister: observable.ref,
      pendingTrip: observable.ref,
      savedGearIds: false,
    });
  }

  public initialize() {
    if (!this.dispatcher.isLoggedIn()) {
      this.dispatcher.showLogIn();
    }
  }

  public getStep() {
    return this.step;
  }

  // ── 1단계: 링크 ─────────────────────────────────────

  public getLink() {
    return this.link;
  }

  public setLink(value: string) {
    this.link = value;
    this.loadError = null;
  }

  public canLoad() {
    return this.link.trim() !== '' && !this.loading;
  }

  public isLoading() {
    return this.loading;
  }

  public getLoadError() {
    return this.loadError;
  }

  public async load() {
    if (!this.canLoad()) {
      return;
    }

    if (!this.dispatcher.isLoggedIn()) {
      this.dispatcher.showLogIn();

      return;
    }

    this.startLoading();

    const result = await this.loadList();

    this.finishLoading(result);
    this.dispatcher.logLoad(result);
  }

  private async loadList(): Promise<GearImportLoadResult> {
    const listId = parseLighterPackListId(this.link);

    if (!listId) {
      return GearImportLoadResult.InvalidLink;
    }

    try {
      const { csv, contentDisposition } =
        await this.dispatcher.fetchList(listId);
      const items = parseLighterPackItems(csv);

      if (items.length === 0) {
        return GearImportLoadResult.Empty;
      }

      const warehouse = await withTimeout(
        this.dispatcher.getWarehouseGears(),
        WAREHOUSE_TIMEOUT_MS
      );

      this.showList(
        items,
        matchWarehouseGears(items, warehouse),
        parseLighterPackListName(contentDisposition)
      );

      return GearImportLoadResult.Success;
    } catch (error) {
      return error instanceof GearImportLoadError
        ? error.result
        : GearImportLoadResult.Network;
    }
  }

  private startLoading() {
    this.loading = true;
    this.loadError = null;
  }

  private finishLoading(result: GearImportLoadResult) {
    this.loading = false;
    this.loadError = result === GearImportLoadResult.Success ? null : result;
  }

  private showList(
    items: readonly GearImportItem[],
    existingGearIds: Map<string, string>,
    listName: string
  ) {
    this.items = items;
    this.sections = toSections(items);
    this.existingGearIds = existingGearIds;
    this.selectedKeys = new Set(
      items.filter(item => item.selectedByDefault).map(item => item.key)
    );
    this.tripName = listName;
    this.step = GearImportStep.Review;
  }

  // ── 2단계: 확인 ─────────────────────────────────────

  public getSections() {
    return this.sections;
  }

  public isSelected(item: GearImportItem) {
    return this.selectedKeys.has(item.key);
  }

  public isExisting(item: GearImportItem) {
    return this.existingGearIds.has(item.key);
  }

  public toggle(item: GearImportItem) {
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
    return this.getSelectedItems().reduce((sum, item) => sum + item.weight, 0);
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
      console.warn('LighterPack 목록 저장 실패:', error); // l10n-ignore: 개발자 로그
      this.finishSaving(this.toSaveError(error));

      return null;
    }

    this.finishSaving(null);
    this.dispatcher.logSave(selected.length, bagId !== null);

    return {
      bagId,
      selectedCount: selected.length,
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
    selected: readonly GearImportItem[]
  ): Promise<string[]> {
    if (this.pendingRegister) {
      await this.waitForRegister(this.pendingRegister);
    }

    const warehouse = await withTimeout(
      this.dispatcher.getWarehouseGears(),
      WAREHOUSE_TIMEOUT_MS
    );
    const gearIds = matchWarehouseGears(selected, warehouse);
    const now = Date.now();
    const entries = selected
      .filter(item => !gearIds.has(item.key))
      .map((item, index) => {
        // `최근 추가순`에서도 목록 순서가 남도록 1ms씩 앞당긴다.
        const gear = this.toGear(item, now - index);

        gearIds.set(item.key, gear.getId());
        this.createdGearIds.add(gear.getId());

        return { gear, memo: item.memo };
      });

    if (entries.length > 0) {
      await this.waitForRegister(this.dispatcher.registerGears(entries));
    }

    this.applySavedGears(gearIds);
    this.savedGearIds = selected.flatMap(item => gearIds.get(item.key) ?? []);

    return this.savedGearIds;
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
        this.tripName.trim() || DEFAULT_TRIP_NAME,
        gearIds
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

  // 커스텀 장비 직접 입력(CustomGear)과 같은 모양이다. 브랜드는 추측하지 않고 비운다(GE-10).
  private toGear(item: GearImportItem, createDate: number) {
    return new Gear(
      generateGearId(),
      item.name,
      '',
      String(item.weight),
      true,
      true,
      item.category,
      [],
      [],
      [],
      createDate,
      '',
      '',
      item.name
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

export default GearImport;
