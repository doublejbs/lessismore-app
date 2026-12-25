import { makeAutoObservable, reaction } from 'mobx';
import Firebase from '../firebase/Firebase';
import Gear from '../gear/Gear';
import GearFilter from '../gear/GearFilter';
import { getSelectableFineCategories } from '../gear/GearCategoryGroups';
import app from '@/model/app/App';
import Order from '../order/Order';
import OrderType from '../order/OrderType';
import { createWarehouseOrderOptions } from '../order/WarehouseOrderOptions';
import {
  applyVisibleReorder,
  isSameOrder,
  moveItem,
} from '../order/ManualGearOrder';
import ToastManager from '../toast/ToastManager';
import FilterManager from '../filter/FilterManager';
import WarehouseDispatcher from './WarehouseDispatcher';
import WarehouseDispatcherType from './WarehouseDispatcherType';
import WarehouseFilter from './WarehouseFilter';

/**
 * 사용률 0% 판정(WH-2-1).
 *
 * **담긴 적이 아예 없는 장비는 제외한다** — 쓸 기회가 없었던 것과 담아 가고도 안 쓴 것은
 * 다르다. 전자를 섞으면 새로 산 장비가 곧바로 덜어낼 후보로 잡힌다.
 */
const isUnusedGear = (gear: Gear): boolean =>
  gear.hasUsedRate() && gear.getUsedRate() === 0;

// WH-9 저장 대기 중인 순서 — 보이는 장비의 새 순서와, 전체 순서를 만들 시작점 정렬
interface PendingGearOrder {
  visibleIds: string[];
  baseOrder: OrderType;
}

class Warehouse {
  public static readonly ORDER_KEY = 'warehouse';

  public static from(
    dispatcher: WarehouseDispatcher,
    toastManager: ToastManager,
    firebase: Firebase
  ) {
    return new Warehouse(
      dispatcher,
      toastManager,
      FilterManager.from(),
      // WH-3·WH-9 — 창고에만 `직접 정렬`이 있다(배낭 편집 BD-4는 기본 4개).
      Order.new(Warehouse.ORDER_KEY, createWarehouseOrderOptions()),
      firebase
    );
  }

  private gears: Gear[] = [];
  private query = '';
  // WH-2 2차(세분) 카테고리 필터 — null이면 전체(세분 미적용)
  private fineCategory: string | null = null;
  // WH-2-1 사용 여부 필터 — 켜면 사용률 0%인 장비만 남긴다(카테고리와 별개 축).
  private unusedOnly = false;
  private loading = false;
  private initialized = false;
  // WH-9 — 옮기다가 정렬을 `직접 정렬`로 바꿀 때, 정렬 변경 reaction의 재조회를 한 번 건너뛴다.
  // 저장이 끝나기 전에 다시 읽으면 옛 gearOrder로 목록이 되돌아간다.
  private skipNextOrderRefresh = false;
  // WH-9 저장 직렬화 — 저장 중 여부와, 저장 중에 들어와 기다리는 마지막 순서(latest-wins)
  private savingGearOrder = false;
  private pendingGearOrder: PendingGearOrder | null = null;
  // WH-9 저장 중(또는 실패)에 목록을 읽어 옛 순서일 수 있으면 저장이 끝난 뒤 한 번 더 읽는다.
  private needsRefreshAfterGearOrderSave = false;

  private constructor(
    private readonly dispatcher: WarehouseDispatcherType,
    private readonly toastManager: ToastManager,
    private readonly filterManager: FilterManager,
    private readonly order: Order,
    private readonly firebase: Firebase
  ) {
    reaction(
      () => this.order.getSelectedOrderType(),
      async () => {
        if (this.skipNextOrderRefresh) {
          this.setSkipNextOrderRefresh(false);

          return;
        }

        await this.refresh();
      }
    );
    reaction(
      () => this.firebase.isLoggedIn(),
      async () => {
        await this.refreshWithLoading();
      }
    );

    makeAutoObservable(this);
  }

  public async initialize() {
    if (this.isLoggedIn()) {
      await this.getList();
    } else {
      this.clear();
    }
    this.setInitialized(true);
  }

  /**
   * 초기 1차 필터를 세운다 — 홈 미리보기(HM-4)에서 카테고리를 좁힌 채 들어올 때 쓴다.
   * 들어가서 다시 고르게 하지 않는다.
   *
   * `initialize()`보다 **먼저** 불러야 첫 조회가 그 카테고리로 나간다. 이미 선택된
   * 필터거나 알 수 없는 키면 아무것도 하지 않는다(조회를 두 번 내지 않는다).
   */
  public applyInitialFilter(filter: GearFilter) {
    if (filter === GearFilter.All) {
      return;
    }

    const target = this.filterManager
      .mapFilters(candidate => candidate)
      .find(candidate => candidate.isSame(filter));

    if (!target || target.isSelected()) {
      return;
    }

    this.filterManager.selectFilter(target);
  }

  private async refreshWithLoading() {
    this.setLoading(true);
    await this.refresh();
    this.setLoading(false);
  }

  public async refresh() {
    if (this.isInitialized()) {
      await this.refreshList();
    }
  }

  public clear() {
    this.setGears([]);
  }

  private async getList() {
    this.setLoading(true);
    await this.refreshList();
    this.setLoading(false);
  }

  private async refreshList() {
    if (this.isLoggedIn()) {
      const wasSavingGearOrder = this.savingGearOrder;

      await this.order.initialize();

      const gears = await this.dispatcher.getList(
        [this.filterManager.getSelectedFilter().getFilter()],
        this.order.getSelectedOrderType() ?? OrderType.NameAsc
      );

      this.setGears(gears);

      // WH-9 — 순서 저장 중에 읽었으면 옛 gearOrder일 수 있다. 저장이 끝나면 한 번 더 읽는다.
      if (wasSavingGearOrder || this.savingGearOrder) {
        this.setNeedsRefreshAfterGearOrderSave(true);
      }
    } else {
      this.clear();
    }
  }

  public async remove(value: Gear) {
    await this.dispatcher.remove(value);
    await this.getList();
    this.toastManager.show({ message: app.getL10n().t('gearEdit.deleted') });
  }

  private setGears(value: Gear[]) {
    this.gears = value;
  }

  private setSkipNextOrderRefresh(value: boolean) {
    this.skipNextOrderRefresh = value;
  }

  private setSavingGearOrder(value: boolean) {
    this.savingGearOrder = value;
  }

  private setPendingGearOrder(value: PendingGearOrder | null) {
    this.pendingGearOrder = value;
  }

  private setNeedsRefreshAfterGearOrderSave(value: boolean) {
    this.needsRefreshAfterGearOrderSave = value;
  }

  /**
   * WH-9 직접 정렬 — 보이는 목록(`getGears()`) 안에서 `fromIndex` → `toIndex`로 옮긴다.
   * 드래그 놓기와 접근성 `위로 이동`·`아래로 이동`이 같은 경로를 쓴다.
   */
  public async reorder(fromIndex: number, toIndex: number) {
    const visibleIds = this.getGears().map(gear => gear.getId());

    await this.reorderVisible(moveItem(visibleIds, fromIndex, toIndex));
  }

  /**
   * WH-9 보이는 장비의 새 순서를 반영한다.
   *
   * - 순서가 실제로 바뀌지 않았으면 아무것도 하지 않는다.
   * - 화면은 즉시 바꾸고(낙관적 갱신), 정렬이 `직접 정렬`이 아니었으면 바꾸면서 토스트를 띄운다.
   * - 저장할 전체 순서는 **새로 읽은 전체 목록**을 시작점으로 만든다(`persistGearOrder`) —
   *   1차 카테고리 필터는 서버 쿼리라 `this.gears`는 전체가 아니다. 숨은 장비의 자리는 그대로 둔다.
   * - 저장은 하나씩 순서대로 하고, 기다리는 동안 또 놓으면 마지막 것만 쓴다(latest-wins).
   */
  public async reorderVisible(newVisibleIds: string[]) {
    const currentVisibleIds = this.getGears().map(gear => gear.getId());

    if (isSameOrder(currentVisibleIds, newVisibleIds)) {
      return;
    }

    // 낙관적 갱신 — 지금 들고 있는 목록 안에서 보이는 장비 자리만 새 순서로 채운다.
    const localIds = applyVisibleReorder(
      this.gears.map(gear => gear.getId()),
      newVisibleIds
    );
    const gearById = new Map(this.gears.map(gear => [gear.getId(), gear]));
    const reordered = localIds
      .map(id => gearById.get(id))
      .filter((gear): gear is Gear => gear !== undefined);

    this.setGears(reordered);

    // 시작점이 될 정렬 — 바꾸기 직전에 보이던 정렬이다.
    const baseOrder = this.order.getSelectedOrderType() ?? OrderType.NameAsc;
    const switched = baseOrder !== OrderType.Manual;

    if (switched) {
      const manualOption = this.order
        .mapOrderOptions(option => option)
        .find(option => option.getOrder() === OrderType.Manual);

      if (manualOption) {
        // 화면은 이미 새 순서다 — 정렬 변경 reaction의 재조회는 건너뛴다(저장 전 재조회 방지).
        this.setSkipNextOrderRefresh(true);
        this.order.setOrderOption(manualOption);
        this.toastManager.show({
          message: app.getL10n().t('warehouse.switchedToManualOrder'),
        });
      }
    }

    app.getAnalyticsManager()?.logClick('warehouse_reorder', { switched });

    // 아직 쓰지 못한 대기분이 있으면 그 시작점 정렬을 이어받는다 — 그 대기분은 이번 것으로
    // 덮이므로(보이는 순서는 매번 전체라 마지막 것만 쓰면 된다), 시작점까지 바꾸면 안 된다.
    this.setPendingGearOrder({
      visibleIds: newVisibleIds,
      baseOrder: this.pendingGearOrder?.baseOrder ?? baseOrder,
    });

    await this.flushGearOrder();
  }

  /**
   * WH-9 대기 중인 순서를 하나씩 저장한다. 저장 중에 들어온 것은 끝난 뒤 마지막 것만 쓴다 —
   * 연달아 놓아도 늦게 도착한 옛 순서가 새 순서를 덮지 않는다.
   */
  private async flushGearOrder() {
    if (this.savingGearOrder) {
      return;
    }

    this.setSavingGearOrder(true);

    try {
      let job = this.pendingGearOrder;

      while (job) {
        this.setPendingGearOrder(null);

        try {
          await this.persistGearOrder(job.visibleIds, job.baseOrder);
        } catch {
          this.toastManager.show({
            message: app.getL10n().t('warehouse.reorderSaveFailed'),
          });
          // 실패하면 서버 순서로 되돌린다 — 다시 읽기는 대기분을 다 처리한 뒤 한 번만 한다.
          this.setNeedsRefreshAfterGearOrderSave(true);
        }

        job = this.pendingGearOrder;
      }
    } finally {
      // 다시 읽기까지 실패해도(오프라인) 저장 중 상태에 갇히지 않게 항상 푼다.
      this.setSavingGearOrder(false);
    }

    if (this.needsRefreshAfterGearOrderSave) {
      this.setNeedsRefreshAfterGearOrderSave(false);

      try {
        await this.refresh();
      } catch {
        // 오프라인 등으로 다시 읽기도 실패하면 다음 진입·당겨서 새로고침에 맡긴다.
      }
    }
  }

  /**
   * WH-9 전체 순서를 새로 읽어 만들고 저장한다.
   *
   * 시작점은 `baseOrder`로 필터 없이 다시 읽은 전체 목록이다(`직접 정렬`이면 저장된 gearOrder가
   * 이미 반영되고 새 장비는 맨 앞). `orderBy` 필드가 없는 문서(예: 무게 없는 장비)는 그 쿼리에서
   * 빠지므로 정렬 없이 읽은 전체 ID에서 찾아 뒤에 붙인다.
   *
   * 읽기를 두 번 하는 건 의도다 — 한 번 읽고 클라이언트에서 Firestore `orderBy`를 재현하려면
   * 타입별 정렬(weight가 숫자·문자열 혼재 시 숫자 먼저)·동률 시 문서 ID 순·필드 누락 제외까지
   * 똑같이 맞춰야 해서, 어긋나면 사용자가 보던 순서와 다른 시작점이 저장된다.
   */
  private async persistGearOrder(visibleIds: string[], baseOrder: OrderType) {
    const [baseGears, allIds] = await Promise.all([
      this.dispatcher.getList([GearFilter.All], baseOrder),
      this.dispatcher.getAllGearIds(),
    ]);
    const baseIds = baseGears.map(gear => gear.getId());
    const baseIdSet = new Set(baseIds);
    const fullIds = [...baseIds, ...allIds.filter(id => !baseIdSet.has(id))];

    await this.dispatcher.saveGearOrder(
      applyVisibleReorder(fullIds, visibleIds)
    );
  }

  public getGears() {
    const q = this.query.trim().toLowerCase();
    // 표시명(한글 우선)뿐 아니라 캐논컬 원본명·브랜드까지 본다. `랜드네스트S텐트타프세트`처럼
    // 표시명이 한글인 장비는 원본명(`Land Nest S Tent Tarp Set`)으로 찾을 수 없었다
    // (2026-08-04 시뮬레이터 확인 — `tent` 검색 결과 0건).
    const queried = q
      ? this.gears.filter(gear =>
          [
            gear.getDisplayName(),
            gear.getName(),
            gear.getDisplayCompany(),
            gear.getCompany(),
          ].some(value => value.toLowerCase().includes(q))
        )
      : this.gears;

    // 세분 필터는 추가 쿼리 없이 표시 단계에서만 적용한다(WH-2)
    const fineFiltered = this.fineCategory
      ? queried.filter(gear => gear.getCategory() === this.fineCategory)
      : queried;

    return this.unusedOnly ? fineFiltered.filter(isUnusedGear) : fineFiltered;
  }

  /**
   * WH-2-1 사용 여부 필터. 카테고리·검색과 **함께** 적용된다.
   *
   * 필터를 끈 상태의 개수를 함께 노출해야 "몇 개가 걸러졌는지"를 알 수 있으므로
   * (스펙 WH-2-1), 개수는 `getUnusedCount()`가 따로 센다.
   */
  public isUnusedOnly(): boolean {
    return this.unusedOnly;
  }

  public toggleUnusedOnly() {
    this.unusedOnly = !this.unusedOnly;
  }

  /**
   * 사용률 0% 장비 수. **현재 카테고리 필터·검색까지 반영한 모수**에서 센다 —
   * 칩 옆 숫자가 켰을 때 실제로 남을 개수와 달라지면 안 된다.
   */
  public getUnusedCount(): number {
    const q = this.query.trim().toLowerCase();
    const queried = q
      ? this.gears.filter(gear =>
          [
            gear.getDisplayName(),
            gear.getName(),
            gear.getDisplayCompany(),
            gear.getCompany(),
          ].some(value => value.toLowerCase().includes(q))
        )
      : this.gears;
    const fineFiltered = this.fineCategory
      ? queried.filter(gear => gear.getCategory() === this.fineCategory)
      : queried;

    return fineFiltered.filter(isUnusedGear).length;
  }

  public getQuery() {
    return this.query;
  }

  public setQuery(value: string) {
    this.query = value;
  }

  public getTotalWeight() {
    return this.getGears().reduce(
      (sum, gear) => sum + (Number(gear.getWeight()) || 0),
      0
    );
  }

  public mapFilters<R>(callback: (filter: WarehouseFilter) => R) {
    return this.filterManager.mapFilters(callback);
  }

  // 이미 선택된 필터를 다시 눌러도 해제하지 않고 그대로 유지한다(선택 칩 재탭 = 변화 없음, WH-2).
  // 다른 필터를 누르면 그 필터로 전환되고, 전체로 돌아가려면 '전체' 칩을 누른다.
  public toggleFilter(filter: WarehouseFilter) {
    if (filter.isSelected()) {
      return;
    }

    void this.selectFilter(filter);
  }

  public async selectFilter(filter: WarehouseFilter) {
    this.setLoading(true);
    this.setFineCategory(null);
    this.filterManager.selectFilter(filter);
    await this.getList();
    this.setLoading(false);
  }

  // 세분 칩 탭 — 이미 선택된 칩을 다시 눌러도 해제하지 않는다(재탭 무시, 1차 필터와 동일).
  // '전체' 칩(key=null)으로 해제한다. 서버 재조회는 없지만 짧게 로딩(스켈레톤)을 노출해
  // 리스트를 리마운트한다 → 스크롤이 최상단으로 리셋된다.
  public async selectFineCategory(key: string | null) {
    if (key === this.fineCategory) {
      return;
    }

    this.setLoading(true);
    this.setFineCategory(key);
    await new Promise(resolve => setTimeout(resolve, 200));
    this.setLoading(false);
  }

  private setFineCategory(value: string | null) {
    this.fineCategory = value;
  }

  public getFineCategory() {
    return this.fineCategory;
  }

  // 선택된 1차 필터의 세분 카테고리 옵션. 전체이거나 멤버가 2개 미만(레거시 키 포함 기준)이면 빈 배열.
  public getFineCategoryOptions(): string[] {
    const selected = this.filterManager.getSelectedFilter().getFilter();

    if (selected === GearFilter.All) {
      return [];
    }

    // 라벨 없는 레거시 키를 빼고 센다 — 그대로 넘기면 빈 칩이 생긴다(DM-4).
    const members = getSelectableFineCategories(selected);

    if (members.length < 2) {
      return [];
    }

    return members;
  }

  public async updateGear(gear: Gear) {
    this.setGears(
      this.gears.map(currentGear => {
        if (currentGear.isSame(gear)) {
          return gear;
        } else {
          return currentGear;
        }
      })
    );
  }

  public isEmpty() {
    return (
      this.gears.length === 0 &&
      this.filterManager.isAllFilterSelected() &&
      !this.isLoading()
    );
  }

  private setLoading(value: boolean) {
    this.loading = value;
  }

  public isLoading() {
    return this.loading;
  }

  public getOrder() {
    return this.order;
  }

  private isLoggedIn() {
    return this.firebase.isLoggedIn();
  }

  private setInitialized(value: boolean) {
    this.initialized = value;
  }

  public isInitialized() {
    return this.initialized;
  }

  public isFirebaseInitialized() {
    return this.firebase.isInitialized();
  }

  public getSelectedFilter() {
    return this.filterManager.getSelectedFilter();
  }
}

export default Warehouse;
