import Gear from '@/model/gear/Gear';
import { toGearAddedNow, toGearInBag, toOwnedGear } from '@/model/gear/OwnedGear';
import { action, makeObservable, observable, reaction } from 'mobx';
import Firebase from '@/model/firebase/Firebase';
import LogInAlertManager from '@/model/login/LogInAlertManager';
import { ImperativeRouter } from 'expo-router';
import app from '@/model/app/App';
import SearchDispatcherType from '@/model/search/SearchDispatcherType';
import SearchDispatcher from '@/model/search/SearchDispatcher';
import Order from '../order/Order';
import Warehouse from '../warehouse/Warehouse';
import BagDetail from '../bag-detail/BagDetail';
import GearRankStore from './GearRankStore';
import SearchRank from './SearchRank';
import { SearchFallback, SearchFilters, SearchResult } from './SearchResult';
import AlertManager from '../alert/AlertManager';
import ToastManager from '../toast/ToastManager';

const EMPTY_RESULT: SearchResult = {
  gears: [],
  hasMore: false,
  fallback: null,
};

// 다음 쪽을 받지 못한 뒤 목록이 스스로 다시 부르지 않게 쉬는 시간. 연결이 끊긴 동안 요청이 쏟아지지 않게 한다.
const LOAD_MORE_RETRY_DELAY_MS = 2000;

// `search_no_result`의 `shown` — 대신 보일 것도 없어 빈 화면을 보였다.
const NO_RESULT_SHOWN = 'none';

interface SearchOptions {
  // 입력을 멈춰 확정된 검색인지. 0건 계측은 이때만 남긴다 — 로그인 변경·포커스 복귀 재검색은 같은 검색이다.
  readonly isConfirmed?: boolean;
}

class SearchWarehouse {
  public static new(router: ImperativeRouter) {
    const firebase = app.getFirebase();
    const gearRankStore = new GearRankStore(firebase);
    const searchDispatcher = SearchDispatcher.new();
    const logInAlertManager = app.getLogInAlertManager()!;
    const warehouseOrder = Order.new(Warehouse.ORDER_KEY);
    const bagDetailOrder = Order.new(BagDetail.ORDER_KEY);
    const alertManager = app.getAlertManager()!;
    const toastManager = app.getToastManager()!;

    return new SearchWarehouse(
      searchDispatcher,
      router,
      firebase,
      logInAlertManager,
      warehouseOrder,
      bagDetailOrder,
      new SearchRank(
        gearRankStore,
        searchDispatcher,
        firebase,
        logInAlertManager,
        warehouseOrder,
        bagDetailOrder,
        alertManager,
        toastManager,
        router
      ),
      alertManager,
      toastManager
    );
  }

  @observable private keyword: string = '';
  @observable private result: Gear[] = [];
  // 지금 `result`를 원래 검색어 대신 무엇으로 찾았는지(SR-16·SR-17). 언제나 `result`와 함께 바뀐다.
  @observable private fallback: SearchFallback | null = null;
  @observable private selected: Gear[] = [];
  @observable private loading = false;
  /**
   * 디바운스 대기 중(입력했지만 아직 검색을 시작하지 않은 상태).
   *
   * `loading`과 갈라 두는 이유는 **빈 상태 문구의 조건**이다. 대기 중에도 결과는 비어 있을 수
   * 있는데 그때 `검색 결과가 없습니다`를 띄우면, 300ms마다 문구 ↔ 스켈레톤이 번갈아 뜬다.
   */
  @observable private pending = false;
  /**
   * 마지막 검색이 실패해 보일 결과가 없는 상태.
   *
   * 결과가 비어 있어도 "없다"는 뜻이 아니므로 빈 상태 문구를 띄우지 않는다. 다시 입력하거나 화면에
   * 돌아오면 다시 찾는다.
   */
  @observable private failed = false;
  @observable private hasMore = false;
  @observable private topSearches: string[] = [];
  @observable private loadingTopSearches = false;
  // 받은 페이지 수이자 다음에 받을 페이지 번호.
  private page = 0;
  private loadMoreFailedAt = 0;
  // 지금 `result`를 찾은 검색어와 필터. 다시 찾다 실패했을 때 그대로 둬도 되는 결과인지 가린다.
  private resultKey = '';
  // 확정된 검색의 결과를 아직 반영하지 못했다. 같은 검색어의 재검색이 먼저 끝나도 0건 계측을 한 번 남긴다.
  private isConfirmedWaiting = false;
  // 담거나 뺀 횟수. 그 사이 받은 검색 결과는 보유 표시가 옛것일 수 있다.
  private ownedChangeCount = 0;
  // 보유 표시를 다시 읽는 요청의 일련번호. 늦게 온 옛 창고 목록을 버린다.
  private ownedSeq = 0;
  /**
   * 응답 도착 순서를 보장하기 위한 요청 일련번호.
   *
   * 타이핑 중에는 검색이 여러 개 겹치는데(디바운스 + 포커스 재검색 + 로그인 변경) 응답이
   * 보낸 순서대로 오지 않는다. 번호가 최신이 아닌 응답은 **결과·로딩 플래그를 건드리지 않고
   * 버린다** — 예전 응답이 늦게 도착해 최신 결과를 덮어쓰거나, 아직 검색 중인데 로딩을 끄는
   * 것이 문구 깜빡임의 직접 원인이었다.
   */
  private searchSeq = 0;
  private disposeLoginReaction: (() => void) | null = null;
  private debounceTimer: NodeJS.Timeout | null = null;
  // 검색 승계(SR-1) — 탐색 탭이 피드 필터(카테고리·브랜드)를 주입한다. 없으면 필터 없이 검색.
  private searchFilterProvider:
    (() => SearchFilters) | null = null;

  protected constructor(
    private readonly searchDispatcher: SearchDispatcherType,
    private readonly navigation: ImperativeRouter,
    private readonly firebase: Firebase,
    private readonly logInAlertManager: LogInAlertManager,
    private readonly warehouseOrder: Order,
    private readonly bagDetailOrder: Order,
    private readonly searchRank: SearchRank,
    private readonly alertManager: AlertManager,
    private readonly toastManager: ToastManager
  ) {
    makeObservable(this);
    this.activate();
  }

  /** 로그인 변경을 듣는다. `dispose` 뒤에 다시 부르면 이어서 듣고, 듣는 중이면 아무것도 하지 않는다. */
  public activate() {
    if (this.disposeLoginReaction) {
      return;
    }

    this.disposeLoginReaction = reaction(
      () => this.firebase.isLoggedIn(),
      async () => {
        await this.executeSearch();
      }
    );
  }

  public dispose() {
    this.disposeLoginReaction?.();
    this.disposeLoginReaction = null;

    if (this.clearDebounceTimer()) {
      this.setPending(false);
    }
  }

  private clearDebounceTimer(): boolean {
    if (!this.debounceTimer) {
      return false;
    }

    clearTimeout(this.debounceTimer);
    this.debounceTimer = null;

    return true;
  }

  public changeKeyword(keyword: string) {
    this.setLoading(true);
    this.setPending(true);
    this.setKeyword(keyword);
    // 이전 검색어의 늦은 응답이 새 검색어의 결과인 것처럼 반영되지 않게 한다.
    this.searchSeq += 1;
    this.isConfirmedWaiting = false;

    // **직전 결과를 비우지 않는다.** 글자마다 비우면 300ms 동안 목록이 사라져 스켈레톤이
    // 깜빡이고, 그 사이 응답이 0건이면 빈 상태 문구까지 스친다. 새 결과가 도착할 때 교체한다.

    this.clearDebounceTimer();

    this.debounceTimer = setTimeout(() => {
      this.debounceTimer = null;

      if (this.getKeyword()) {
        app
          .getAnalyticsManager()
          ?.logEvent('search', { search_term: this.getKeyword() });
      }

      this.executeSearch({ isConfirmed: true }).finally(() => {
        // 응답을 기다리는 사이 또 입력했으면 아직 대기 중이다.
        if (!this.debounceTimer) {
          this.setPending(false);
        }
      });
    }, 300) as unknown as NodeJS.Timeout;
  }

  @action
  public toggle(gear: Gear) {
    if (this.isSelected(gear)) {
      this.deleteSelected(gear);
    } else {
      this.select(gear);
    }
  }

  private select(gear: Gear) {
    if (this.firebase.isLoggedIn()) {
      this.selected.push(gear);
    } else {
      this.logInAlertManager.show();
    }
  }

  @action
  public deleteSelected(gear: Gear) {
    this.selected = this.selected.filter(item => !item.isSame(gear));
  }

  public isSelected(gear: Gear) {
    return this.selected.some(item => item.isSame(gear));
  }

  public setSearchFilterProvider(
    provider: (() => SearchFilters) | null
  ) {
    this.searchFilterProvider = provider;
  }

  public async searchMore() {
    // 새 검색이 진행 중이면 지금 목록은 곧 바뀐다. 다른 검색의 다음 페이지를 섞지 않는다.
    if (!this.hasMore || this.loading) {
      return;
    }

    const seq = this.searchSeq;

    this.setLoading(true);

    try {
      const { gears, hasMore } = await this.searchDispatcher.searchList(
        this.getKeyword(),
        this.page,
        this.searchFilterProvider?.(),
        this.fallback
      );

      if (seq !== this.searchSeq) {
        return;
      }

      this.page += 1;
      this.appendResult(gears);
      this.setHasMore(hasMore);
      this.setLoading(false);
    } catch (error) {
      console.error('Error in SearchWarehouse.searchMore:', error);

      // 받은 쪽 수를 그대로 둬 같은 쪽을 다시 받을 수 있게 한다.
      if (seq === this.searchSeq) {
        this.loadMoreFailedAt = Date.now();
        this.setLoading(false);
      }
    }
  }

  /** 목록 끝에 닿았을 때 다음 쪽을 불러도 되는지. 방금 실패했으면 잠시 쉰다. */
  public canRetryLoadMore() {
    return Date.now() - this.loadMoreFailedAt >= LOAD_MORE_RETRY_DELAY_MS;
  }

  public async executeSearch({ isConfirmed = false }: SearchOptions = {}) {
    const seq = ++this.searchSeq;
    const keyword = this.getKeyword();
    const filters = this.searchFilterProvider?.();
    const resultKey = JSON.stringify([keyword, filters]);
    const { ownedChangeCount } = this;

    if (isConfirmed) {
      this.isConfirmedWaiting = true;
    }

    this.setLoading(true);

    try {
      const result = keyword
        ? await this.searchDispatcher.searchList(keyword, 0, filters)
        : EMPTY_RESULT;

      // 더 최신 검색이 시작됐으면 이 응답은 버린다(위 `searchSeq` 주석).
      if (seq !== this.searchSeq) {
        return;
      }

      this.applyResult(result);
      this.resultKey = resultKey;
    } catch (error) {
      console.error('Error in SearchWarehouse.executeSearch:', error);

      if (seq === this.searchSeq) {
        this.applyFailure(resultKey);
      }

      return;
    }

    if (this.isConfirmedWaiting) {
      this.isConfirmedWaiting = false;
      this.logNoResult(keyword);
    }

    if (ownedChangeCount !== this.ownedChangeCount) {
      await this.refreshOwnedState();
    }
  }

  /** 화면에 돌아왔을 때(SR-1). 받아 둔 목록과 보던 자리를 지키고 보유 표시만 맞춘다. */
  public async refreshOnFocus() {
    if (!this.keyword) {
      return;
    }

    if (!this.isEmpty()) {
      await this.refreshOwnedState();

      return;
    }

    // 찾는 중이면 곧 결과가 온다. 비어 있으면(0건·실패) 다시 찾아 본다.
    if (!this.loading) {
      await this.executeSearch();
    }
  }

  // 결과와 안내를 한 번에 바꾼다 — 안내가 다른 검색의 결과 위에 스치지 않게 한다(SR-16·SR-17).
  @action
  private applyResult({ gears, hasMore, fallback }: SearchResult) {
    this.result = [...gears];
    this.fallback = fallback;
    this.hasMore = hasMore;
    this.page = 1;
    this.loadMoreFailedAt = 0;
    this.failed = false;
    this.loading = false;
  }

  // 같은 검색을 다시 하다 실패했으면 보던 결과를 그대로 둔다. 검색어나 필터가 바뀌었으면 지난 결과를 남기지 않는다.
  @action
  private applyFailure(resultKey: string) {
    if (this.resultKey !== resultKey) {
      this.applyResult(EMPTY_RESULT);
      this.resultKey = '';
      this.failed = true;
    }

    this.loading = false;
  }

  // 원래 검색이 0건이었을 때만 남긴다. 고치거나 말을 빼고 찾은 결과를 보였으면 그 종류를 적는다.
  private logNoResult(keyword: string) {
    if (!keyword || (!this.fallback && !this.isEmpty())) {
      return;
    }

    app.getAnalyticsManager()?.logEvent('search_no_result', {
      search_term: keyword,
      shown: this.fallback?.kind ?? NO_RESULT_SHOWN,
    });
  }

  // 담은 장비 하나의 보유 표시를 맞춘다. 저장은 확인됐으므로 창고 문서를 읽지 못해도 담긴 것으로 본다.
  // 문서를 읽는 것은 이미 있던 장비의 사진과 배낭을 이어받기 위해서다.
  private async refreshAddedGear(gear: Gear) {
    if (!this.hasResult(gear)) {
      this.applyMyGear(gear, gear);

      return;
    }

    let myGear: Gear | null = null;

    try {
      myGear = await this.searchDispatcher.getMyGear(gear.getId());
    } catch (error) {
      console.error('Error in SearchWarehouse.refreshAddedGear:', error);
    }

    this.applyMyGear(gear, myGear ?? gear);
  }

  private hasResult(gear: Gear) {
    return this.result.some(item => item.isSame(gear));
  }

  // `myGear`는 저장이 끝난 뒤의 창고 장비다. 그 전에 읽기 시작한 창고 목록은 옛것이라 버린다.
  private applyMyGear(gear: Gear, myGear: Gear | null) {
    this.ownedChangeCount += 1;
    this.ownedSeq += 1;

    if (this.hasResult(gear)) {
      this.replaceResult(item => {
        return item.isSame(gear) ? toOwnedGear(item, myGear) : item;
      });
    }
  }

  /** 배낭에 담은 뒤 `이미 담김` 표시를 켠다(GE-8). */
  public markAddedToBag(gear: Gear, bagId: string) {
    this.ownedChangeCount += 1;
    this.ownedSeq += 1;
    this.replaceResult(item => {
      return item.isSame(gear) ? toGearInBag(item, bagId) : item;
    });
  }

  // 결과 전체의 보유 표시를 맞춘다. 창고를 한 번 읽고, 읽지 못하면 보던 표시를 그대로 둔다.
  private async refreshOwnedState() {
    const seq = ++this.ownedSeq;

    try {
      const myGears = await this.searchDispatcher.getMyGears();

      if (seq !== this.ownedSeq) {
        return;
      }

      const myGearsById = new Map(myGears.map(gear => [gear.getId(), gear]));

      this.replaceResult(gear => {
        return toOwnedGear(gear, myGearsById.get(gear.getId()) ?? null);
      });
    } catch (error) {
      console.error('Error in SearchWarehouse.refreshOwnedState:', error);
    }
  }

  @action
  private replaceResult(toGear: (gear: Gear) => Gear) {
    this.result = this.result.map(toGear);
  }

  // 검색어를 바꿔 함께 찾으면(SR-14·SR-15) 앞 페이지에 나온 장비가 다음 페이지에 또 올 수 있다.
  @action
  private appendResult(value: Gear[]) {
    const ids = new Set(this.result.map(gear => gear.getId()));

    this.result.push(...value.filter(gear => !ids.has(gear.getId())));
  }

  @action
  private setKeyword(value: string) {
    this.keyword = value;
  }

  public getResult() {
    return this.result;
  }

  public getFallback() {
    return this.fallback;
  }

  public getKeyword() {
    return this.keyword;
  }

  @action
  private setLoading(value: boolean) {
    this.loading = value;
  }

  public isLoading() {
    return this.loading;
  }

  @action
  private setPending(value: boolean) {
    this.pending = value;
  }

  /**
   * 검색이 끝나 결과를 신뢰할 수 있는 상태인지.
   *
   * `검색 결과가 없습니다`는 이 값이 참일 때만 띄운다 — 디바운스 대기 중이거나 요청이
   * 진행 중이거나 검색에 실패했으면 결과가 비어 있는 것이 "없다"는 뜻이 아니다.
   */
  public isSettled() {
    return !this.loading && !this.pending && !this.failed;
  }

  public isEmpty() {
    return !this.result.length;
  }

  @action
  private setHasMore(value: boolean) {
    this.hasMore = value;
  }

  public canLoadMore() {
    return this.hasMore;
  }

  protected clear() {
    this.clearKeyword();
    this.clearSelected();
  }

  private clearSelected() {
    this.selected = [];
  }

  // 진행 중인 검색까지 거둔다 — 다음 검색어를 넣을 때 지난 결과와 안내가 스치지 않게 한다.
  @action
  public clearKeyword() {
    this.clearDebounceTimer();
    this.searchSeq += 1;
    this.isConfirmedWaiting = false;
    this.keyword = '';
    this.pending = false;
    this.applyResult(EMPTY_RESULT);
    this.resultKey = '';
  }

  public hasSelected() {
    return this.selected.length > 0;
  }

  public getSelectedCount() {
    return this.selected.length;
  }

  public getSelected() {
    return this.selected;
  }

  public async register() {
    await this.searchDispatcher.register(this.selected);
    await this.warehouseOrder.saveLastOrderOption();
    await this.bagDetailOrder.saveLastOrderOption();
    this.back(this.selected);
  }

  // onRegistered는 창고 등록이 실제로 완료된 뒤 호출된다(피드 배지 재동기화용).
  public async registerSingle(
    gear: Gear,
    onRegistered?: () => void | Promise<void>
  ): Promise<boolean> {
    if (!this.firebase.isLoggedIn()) {
      this.logInAlertManager.show();
      return false;
    }

    const addedGear = toGearAddedNow(gear);

    try {
      await this.searchDispatcher.registerConfirmed(addedGear);
    } catch (error) {
      console.error('Error in SearchWarehouse.registerSingle:', error);
      this.toastManager.show({ message: app.getL10n().t('search.addFailed') });

      return false;
    }

    await this.warehouseOrder.saveLastOrderOption();
    await this.bagDetailOrder.saveLastOrderOption();

    await this.refreshAddedGear(addedGear);
    await onRegistered?.();

    return true;
  }

  // 제거는 확인 다이얼로그 이후 비동기로 일어난다.
  // onRemoved는 실제 제거가 확정된 시점(onConfirm 완료 후)에 호출된다(피드 배지 재동기화용).
  public async removeSingle(
    gear: Gear,
    onRemoved?: () => void | Promise<void>
  ): Promise<boolean> {
    if (!this.firebase.isLoggedIn()) {
      this.logInAlertManager.show();
      return false;
    }

    this.alertManager.show({
      message: app.getL10n().t('search.removeConfirm'),
      confirmText: app.getL10n().t('common.confirm'),
      onConfirm: async () => {
        try {
          await this.searchDispatcher.removeConfirmed(gear);
        } catch (error) {
          console.error('Error in SearchWarehouse.removeSingle:', error);
          this.toastManager.show({
            message: app.getL10n().t('search.removeFailed'),
          });

          return;
        }

        await this.warehouseOrder.saveLastOrderOption();
        await this.bagDetailOrder.saveLastOrderOption();

        this.applyMyGear(gear, null);
        await onRemoved?.();
        this.toastManager.show({
          message: app.getL10n().t('search.removed'),
        });
      },
    });

    return true;
  }

  public back(_?: Gear[]) {
    this.navigation.back();
  }

  public async loadTopSearches() {
    if (this.topSearches.length > 0) {
      return;
    }

    this.setLoadingTopSearches(true);
    const searches = await this.searchDispatcher.getTopSearches();
    this.setTopSearches(searches);
    this.setLoadingTopSearches(false);
  }

  @action
  private setTopSearches(value: string[]) {
    this.topSearches = value;
  }

  @action
  private setLoadingTopSearches(value: boolean) {
    this.loadingTopSearches = value;
  }

  public getTopSearches() {
    return this.topSearches;
  }

  public isLoadingTopSearches() {
    return this.loadingTopSearches;
  }

  public searchByKeyword(keyword: string) {
    this.changeKeyword(keyword);
  }

  public getSearchRank() {
    return this.searchRank;
  }

  public goToGearDetail(gear: Gear) {
    this.navigation.push(`/gear-detail/${gear.getId()}`);
  }
}

export default SearchWarehouse;
