import { ImperativeRouter } from 'expo-router';
import FilterManager from '../filter/FilterManager';
import BagStore from '../store/BagStore';
import app from '../app/App';
import WarehouseDispatcher from '../warehouse/WarehouseDispatcher';
import WarehouseDispatcherType from '../warehouse/WarehouseDispatcherType';
import Order from '../order/Order';
import Gear from '../gear/Gear';
import { makeAutoObservable, reaction } from 'mobx';
import OrderType from '../order/OrderType';
import WarehouseFilter from '../warehouse/WarehouseFilter';
import BagTemplateStore from '../store/BagTemplateStore';
import AppLanguage from '../l10n/AppLanguage';
import { getAppLanguage } from '../l10n/L10nRegistry';
import { resolveBagTotalWeight } from '../bag/BagTotalWeight';
import { getLateBagSaveCount } from '../store/BagSaveSignal';
import { getWeightSum } from '../weight/WeightBreakdown';
import {
  GearQuantityChange,
  GearQuantityMap,
  getGearQuantity,
} from '../gear-quantity/GearQuantities';
import GearQuantityEdit from '../gear-quantity/GearQuantityEdit';

class BagEdit {
  private static readonly ORDER_KEY = 'bag';

  public static from(router: ImperativeRouter, id: string) {
    return new BagEdit(
      router,
      id,
      app.getBagStore()!,
      WarehouseDispatcher.new(),
      FilterManager.from(),
      Order.new(BagEdit.ORDER_KEY),
      null
    );
  }

  public static fromTemplate(router: ImperativeRouter, id: string) {
    return new BagEdit(
      router,
      id,
      app.getBagStore()!,
      WarehouseDispatcher.new(),
      FilterManager.from(),
      Order.new(BagEdit.ORDER_KEY),
      app.getBagTemplateStore()!
    );
  }

  private selectedGears: Gear[] = [];
  private weight: number = 0;
  private warehouseGears: Gear[] = [];
  private query = '';
  private loading = false;
  private initialized = false;
  private disposeReaction: () => void;
  private readonly quantityEdit: GearQuantityEdit;
  // 수량 조절을 펼친 장비. 한 번에 하나다(GQ-2).
  private expandedGearId: string | null = null;
  // 담기·빼기·수량을 바꿀 때마다 오른다 — 읽는 동안 바꾼 것을 읽은 값으로 덮지 않게 한다.
  private changeCount = 0;
  // 저장된 담긴 장비 ID. 담기·빼기 저장이 실패하면 이 상태로 되돌린다.
  private readonly savedGearIds = new Set<string>();
  // 장비 ID → 담기·빼기 횟수. 늦게 실패한 저장이 그 뒤의 변경을 되돌리지 않게 한다.
  private readonly toggleRevisions = new Map<string, number>();
  private selectionLoaded = false;
  // 끝나지 않은 저장 수. 0이 되면 그동안의 실패를 한 번에 알린다.
  private pendingSaveCount = 0;
  private toggleSaveFailed = false;
  private quantitySaveFailed = false;

  private constructor(
    private readonly router: ImperativeRouter,
    private readonly id: string,
    private readonly bagStore: BagStore,
    private readonly dispatcher: WarehouseDispatcherType,
    private readonly filterManager: FilterManager,
    private readonly order: Order,
    private readonly templateStore: BagTemplateStore | null
  ) {
    this.quantityEdit = GearQuantityEdit.from({
      save: changes => this.saveQuantities(changes),
      onSaved: quantity => {
        app.getAnalyticsManager()?.logClick('gear_quantity', { quantity });
      },
      onSaveFailed: error => this.handleQuantitySaveFailed(error),
      onSettled: () => this.settleSave(),
    });
    makeAutoObservable<
      BagEdit,
      | 'quantityEdit'
      | 'changeCount'
      | 'savedGearIds'
      | 'toggleRevisions'
      | 'selectionLoaded'
      | 'pendingSaveCount'
      | 'toggleSaveFailed'
      | 'quantitySaveFailed'
    >(this, {
      quantityEdit: false,
      changeCount: false,
      savedGearIds: false,
      toggleRevisions: false,
      selectionLoaded: false,
      pendingSaveCount: false,
      toggleSaveFailed: false,
      quantitySaveFailed: false,
    });
    this.disposeReaction = reaction(
      () => this.order.getSelectedOrderType(),
      async () => {
        await this.initialize();
      }
    );
  }

  public dispose() {
    this.quantityEdit.flush();
    this.disposeReaction();
  }

  public async initialize() {
    if (this.isLoading()) {
      return;
    } else {
      this.setLoading(true);
      this.order.initialize();

      if (!(await this.loadSelection())) {
        this.setLoading(false);
        this.setInitialized(true);

        return;
      }

      await this.getList();
      this.filterManager.initializeWithSelectedGears(this.selectedGears);
      this.setLoading(false);
      this.setInitialized(true);
    }
  }

  /** 오래 걸린 저장이 끝나면 다시 읽는다. 화면이 보이는 동안 걸고, 돌려준 함수로 푼다(GQ-2). */
  public watchLateSaves(): () => void {
    return reaction(
      () => getLateBagSaveCount(this.id),
      () => {
        void this.refreshSelection();
      }
    );
  }

  // 담긴 장비만 서버와 맞춘다. 읽지 못하면 화면을 그대로 둔다.
  private async refreshSelection() {
    try {
      if (await this.loadSelection()) {
        this.filterManager.initializeWithSelectedGears(this.selectedGears);
      }
    } catch (error) {
      console.warn('담긴 장비 다시 읽기 실패:', error); // l10n-ignore: 개발자 로그
    }
  }

  // 담긴 장비·수량·총 무게를 읽는다. 읽는 동안 화면에서 바꿨으면 그 저장까지 끝난 값으로 다시 읽는다.
  private async loadSelection(): Promise<boolean> {
    let changeCount: number;
    let selection: Awaited<ReturnType<BagEdit['readSelection']>>;

    do {
      this.quantityEdit.flush();
      changeCount = this.changeCount;
      selection = await this.readSelection();
    } while (changeCount !== this.changeCount);

    if (!selection) {
      return false;
    }

    // 저장이 너무 오래 걸려 먼저 읽은 옛 값으로 화면을 덮지 않는다 — 저장이 끝나면 다시 읽는다.
    if (!selection.isLatest && this.selectionLoaded) {
      return true;
    }

    this.selectionLoaded = true;
    this.savedGearIds.clear();
    selection.gears.forEach(gear => this.savedGearIds.add(gear.getId()));
    this.setSelectedGears(selection.gears);
    this.quantityEdit.reset(selection.gearQuantities);
    this.setWeight(selection.weight);

    return true;
  }

  private async readSelection(): Promise<{
    gears: Gear[];
    weight: number;
    gearQuantities: GearQuantityMap;
    isLatest: boolean;
  } | null> {
    if (this.templateStore) {
      const data = await this.templateStore.getEditData(this.id);

      return (
        data && {
          gears: data.gears,
          weight: data.template.getWeightGram(),
          gearQuantities: data.template.getGearQuantities(),
          isLatest: data.isLatest,
        }
      );
    }

    const { gears, weight, gearQuantities, isLatest } =
      await this.bagStore.getBag(this.id, [this.filterManager.getAllFilter()]);

    return {
      gears,
      // 저장값을 읽을 수 없으면 담긴 장비의 합이다 — 여행 상세와 같다(BW-2).
      weight: resolveBagTotalWeight(
        weight,
        gears.map(gear => ({
          id: gear.getId(),
          weight: gear.getWeight(),
          quantity: getGearQuantity(gearQuantities, gear.getId()),
        }))
      ),
      gearQuantities,
      isLatest,
    };
  }

  private async getList() {
    this.setWarehouseGears(
      await this.dispatcher.getList(
        [this.filterManager.getSelectedFilter().getFilter()],
        this.order.getSelectedOrderType() ?? OrderType.NameAsc
      )
    );
  }

  private setSelectedGears(gears: Gear[]) {
    this.selectedGears = gears;
  }

  private setWeight(weight: number) {
    this.weight = weight;
  }

  public getWeightGram(): number {
    return this.weight;
  }

  public getCount() {
    return this.selectedGears.length;
  }

  public async save() {
    if (this.templateStore) {
      await this.templateStore.updateGears(
        this.id,
        [],
        [],
        this.selectedGears.slice()
      );
    } else {
      await this.bagStore.save(this.id, [], [], this.selectedGears.slice());
      // 이 배낭을 연결한 그룹의 공개 스냅샷을 다시 쓴다 (GRP-5 갱신 시점 ① 배낭 편집 확인).
      // 개별 담기/빼기가 아니라 확인 시점에만 부른다 — 토글마다 부르면 그룹 수만큼 쓰기가 반복된다.
      app.getGroupStore()?.syncBagSnapshotsInBackground(this.id);
    }

    this.back();
  }

  /** 모아 둔 수량을 바로 저장한다 — 화면을 떠나거나 앱이 뒤로 갈 때 부른다(GQ-2). */
  public flushQuantities() {
    this.quantityEdit.flush();
  }

  public back() {
    // 여행 상세가 다시 읽기 전에 저장을 시작해야 새 값을 기다렸다 읽는다.
    this.flushQuantities();
    this.router.back();
  }

  public async toggleGear(gear: Gear) {
    if (this.hasGear(gear)) {
      await this.removeGear(gear);
    } else {
      await this.addGear(gear);
    }
  }

  public async addGear(gear: Gear) {
    if (this.hasGear(gear)) {
      return;
    }

    this.includeGear(gear);
    await this.saveToggle(gear, true);
  }

  public async removeGear(gear: Gear) {
    this.excludeGear(gear);
    await this.saveToggle(gear, false);
  }

  private includeGear(gear: Gear) {
    this.selectedGears.push(gear);
    this.filterManager.addFilterCount(gear.getGroupCategory());
    this.updateWeight();
  }

  private excludeGear(gear: Gear) {
    this.quantityEdit.remove(gear.getId());

    if (this.expandedGearId === gear.getId()) {
      this.expandedGearId = null;
    }

    this.selectedGears = this.selectedGears.filter(g => !g.isSame(gear));
    this.filterManager.minusFilterCount(gear.getGroupCategory());
    this.updateWeight();
  }

  // 담기·빼기 하나를 저장한다. 실패는 여기서 알리고 되돌리므로 던지지 않는다.
  private async saveToggle(gear: Gear, included: boolean) {
    const gearId = gear.getId();
    const revision = (this.toggleRevisions.get(gearId) ?? 0) + 1;
    const toAddGears = included ? [gear] : [];
    const toRemoveGears = included ? [] : [gear];
    const allGears = this.selectedGears.slice();

    this.toggleRevisions.set(gearId, revision);
    this.changeCount += 1;
    this.pendingSaveCount += 1;

    try {
      if (this.templateStore) {
        await this.templateStore.updateGears(
          this.id,
          toAddGears,
          toRemoveGears,
          allGears
        );
      } else {
        await this.bagStore.save(this.id, toAddGears, toRemoveGears, allGears);
      }
    } catch (error) {
      this.handleToggleSaveFailed(gear, revision, error);
      this.settleSave();

      return;
    }

    if (included) {
      this.savedGearIds.add(gearId);
    } else {
      this.savedGearIds.delete(gearId);
    }

    this.settleSave();
  }

  // 그 장비만 저장된 상태로 되돌린다. 뒤에 다시 담거나 뺐으면 그 저장의 결과를 따른다.
  private handleToggleSaveFailed(gear: Gear, revision: number, error: unknown) {
    const gearId = gear.getId();

    console.warn('장비 담기·빼기 저장 실패:', error); // l10n-ignore: 개발자 로그

    if (this.toggleRevisions.get(gearId) === revision) {
      const isSaved = this.savedGearIds.has(gearId);

      if (isSaved && !this.hasGear(gear)) {
        this.quantityEdit.restore(gearId);
        this.includeGear(gear);
      } else if (!isSaved && this.hasGear(gear)) {
        this.excludeGear(gear);
      }
    }

    this.toggleSaveFailed = true;
  }

  // 저장 하나가 끝났다. 이어진 저장이 여럿 실패해도 모두 끝난 뒤 한 번만 알리고 다시 읽는다.
  private settleSave() {
    this.pendingSaveCount -= 1;

    if (this.pendingSaveCount > 0) {
      return;
    }

    const { toggleSaveFailed, quantitySaveFailed } = this;

    this.toggleSaveFailed = false;
    this.quantitySaveFailed = false;

    if (toggleSaveFailed) {
      app.getToastManager()?.showSimple(app.getL10n().t('bagEdit.saveFailed'));
      // 앞뒤 변경이 섞여 실패했어도 서버 값으로 맞춘다.
      void this.refreshSelection();
    } else if (quantitySaveFailed) {
      app
        .getToastManager()
        ?.showSimple(app.getL10n().t('gearQuantity.saveFailed'));
    }
  }

  private updateWeight() {
    this.setWeight(
      getWeightSum(
        this.selectedGears.map(gear => ({
          weight: gear.getWeight(),
          quantity: this.getGearQuantity(gear),
        }))
      )
    );
  }

  public getGearQuantity(gear: Gear): number {
    return this.quantityEdit.getQuantity(gear.getId());
  }

  public changeGearQuantity(gear: Gear, difference: number) {
    if (
      this.hasGear(gear) &&
      this.quantityEdit.change(gear.getId(), difference)
    ) {
      this.changeCount += 1;
      this.updateWeight();
    }
  }

  public isQuantityExpanded(gear: Gear): boolean {
    return this.expandedGearId === gear.getId();
  }

  public toggleQuantityExpanded(gear: Gear) {
    this.expandedGearId = this.isQuantityExpanded(gear) ? null : gear.getId();
  }

  private async saveQuantities(
    changes: readonly GearQuantityChange[]
  ): Promise<string[]> {
    const store = this.templateStore ?? this.bagStore;

    this.pendingSaveCount += 1;

    return store.updateGearQuantities(
      this.id,
      changes,
      this.selectedGears.slice()
    );
  }

  private handleQuantitySaveFailed(error: unknown) {
    console.warn('장비 수량 저장 실패:', error); // l10n-ignore: 개발자 로그
    this.updateWeight();
    this.quantitySaveFailed = true;
  }

  public hasGear(gear: Gear) {
    return this.selectedGears.some(g => g.isSame(gear));
  }

  public showCustom() {
    this.flushQuantities();
    // GE-8: 검색/직접 선택 시트로 진입(이 배낭 컨텍스트 — bagId 전달).
    this.router.push(`/gear-add-options?bagId=${this.id}`);
  }

  /**
   * SR-11 검색 결과 없음 `직접 추가`의 배낭 대상. 템플릿 편집이면 배낭이 아니므로 없다 —
   * 창고에만 등록하고 돌아와 목록에서 토글로 담는다(`/custom/bag-gear`는 배낭 문서를 쓴다).
   */
  public getCustomAddBagId() {
    return this.templateStore ? undefined : this.id;
  }

  private setWarehouseGears(gears: Gear[]) {
    this.warehouseGears = gears;
  }

  public getQuery() {
    return this.query;
  }

  public setQuery(value: string) {
    this.query = value;
  }

  public mapWarehouseGears<R>(callback: (gear: Gear) => R) {
    const q = this.query.trim().toLowerCase();
    const list = q
      ? this.warehouseGears.filter(
          gear =>
            gear.getDisplayName().toLowerCase().includes(q) ||
            // 일본어 이름이 보이는 장비도 영문 이름으로 찾을 수 있게 한다(L10N-13).
            (getAppLanguage() === AppLanguage.Japanese &&
              (gear.getName() ?? '').toLowerCase().includes(q)) ||
            gear.getDisplayCompany().toLowerCase().includes(q)
        )
      : this.warehouseGears;
    return list.map(callback);
  }

  public toggleFilter(filter: WarehouseFilter) {
    if (filter.isSelected()) {
      this.deselectFilter(filter);
    } else {
      this.selectFilter(filter);
    }
  }

  public async deselectFilter(filter: WarehouseFilter) {
    this.setLoading(true);
    this.filterManager.deselectFilter(filter);
    await this.getList();
    this.setLoading(false);
  }

  public async selectFilter(filter: WarehouseFilter) {
    this.setLoading(true);
    this.filterManager.selectFilter(filter);
    await this.getList();
    this.setLoading(false);
  }

  public mapFilters<R>(callback: (filter: WarehouseFilter) => R) {
    return this.filterManager.mapFilters(callback);
  }

  private setLoading(value: boolean) {
    this.loading = value;
  }

  public isLoading() {
    return this.loading;
  }

  private setInitialized(value: boolean) {
    this.initialized = value;
  }

  public isInitialized() {
    return this.initialized;
  }

  public getOrder() {
    return this.order;
  }

  public prependGears(gears: Gear[]) {
    this.setWarehouseGears([...gears, ...this.warehouseGears]);
  }
}

export default BagEdit;
