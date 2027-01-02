import { action, makeObservable, observable, reaction } from 'mobx';
import { ImperativeRouter } from 'expo-router';
import Gear from '@/model/gear/Gear';
import { toOwnedGear } from '@/model/gear/OwnedGear';
import BrowseSort from '@/model/search/BrowseSort';
import { canRetryLoadMore } from '@/model/search/LoadMoreRetry';
import SearchStore from '@/model/search/SearchStore';
import SearchWarehouse from '@/model/search/SearchWarehouse';
import Firebase from '@/model/firebase/Firebase';
import GearRowActions from './GearRowActions';
import app from '@/model/app/App';

// SR-7 카테고리·브랜드 장비 목록 + 정렬 화면의 도메인 모델.
// 결과 행의 창고추가/배낭담기/상세이동은 SearchWarehouse에 위임해 기존 동작을 재사용한다.
class Browse implements GearRowActions {
  public static new(
    router: ImperativeRouter,
    category: string,
    brand: string,
    sort: BrowseSort
  ) {
    const firebase = app.getFirebase();
    const searchStore = app.getSearchStore()!;
    const searchWarehouse = SearchWarehouse.new(router);

    return new Browse(
      router,
      firebase,
      searchStore,
      searchWarehouse,
      category,
      brand,
      sort
    );
  }

  @observable private result: Gear[] = [];
  @observable private sort: BrowseSort;
  @observable private loading = false;
  @observable private hasMore = false;
  @observable private initialized = false;
  // 마지막 조회가 실패해 보일 목록이 없는 상태(SQ-7).
  @observable private failed = false;
  // 지금 `result`의 정렬. 다시 받다 실패했을 때 그대로 둬도 되는 목록인지 가린다.
  private resultSort: BrowseSort | null = null;
  // 받은 페이지 수이자 다음에 받을 페이지 번호.
  private page = 0;
  private loadMoreFailedAt = 0;
  private requestId = 0;
  private disposeLoginReaction: () => void;

  protected constructor(
    private readonly navigation: ImperativeRouter,
    private readonly firebase: Firebase,
    private readonly searchStore: SearchStore,
    private readonly searchWarehouse: SearchWarehouse,
    private readonly category: string,
    private readonly brand: string,
    initialSort: BrowseSort
  ) {
    this.sort = initialSort;
    makeObservable(this);
    this.disposeLoginReaction = reaction(
      () => this.firebase.isLoggedIn(),
      async () => {
        await this.reload();
      }
    );
  }

  public dispose() {
    this.disposeLoginReaction();
    this.searchWarehouse.dispose();
  }

  public async initialize() {
    if (this.initialized) {
      return;
    }

    this.setInitialized(true);
    await this.reload();
  }

  private buildBrowseParams(page: number) {
    const params: {
      category?: string;
      brands?: string[];
      sort: BrowseSort;
      page: number;
    } = {
      sort: this.sort,
      page,
    };

    if (this.category) {
      params.category = this.category;
    }

    if (this.brand) {
      // 단일 브랜드 콜사이트 — browse 다중 브랜드 시그니처에 맞춰 길이 1 배열로 전달(SR-7).
      params.brands = [this.brand];
    }

    return params;
  }

  public async reload() {
    const id = ++this.requestId;
    const { sort } = this;

    this.setLoading(true);

    try {
      const { gears, hasMore } = await this.searchStore.browse(
        this.buildBrowseParams(0)
      );

      if (id !== this.requestId) {
        return;
      }

      this.setResult(gears);
      this.setHasMore(hasMore);
      this.setFailed(false);
      this.resultSort = sort;
      this.page = 1;
      this.loadMoreFailedAt = 0;
      this.setLoading(false);
    } catch (error) {
      console.error('Error in Browse.reload:', error);

      if (id === this.requestId) {
        this.applyFailure(sort);
      }
    }
  }

  // 같은 목록을 다시 받다 실패했으면 보던 목록을 그대로 둔다. 정렬이 바뀌었으면 지난 정렬의 목록을 남기지 않는다.
  @action
  private applyFailure(sort: BrowseSort) {
    if (this.resultSort !== sort) {
      this.result = [];
      this.hasMore = false;
      this.failed = true;
      this.resultSort = null;
      this.page = 0;
    }

    this.loading = false;
  }

  public async loadMore() {
    if (
      !this.hasMore ||
      this.loading ||
      !canRetryLoadMore(this.loadMoreFailedAt)
    ) {
      return;
    }

    const id = ++this.requestId;

    this.setLoading(true);

    try {
      const { gears, hasMore } = await this.searchStore.browse(
        this.buildBrowseParams(this.page)
      );

      if (id !== this.requestId) {
        return;
      }

      this.page += 1;
      this.appendResult(gears);
      this.setHasMore(hasMore);
      this.setLoading(false);
    } catch (error) {
      console.error('Error in Browse.loadMore:', error);

      // 받은 쪽 수를 그대로 둬 같은 쪽을 다시 받을 수 있게 한다.
      if (id === this.requestId) {
        this.loadMoreFailedAt = Date.now();
        this.setLoading(false);
      }
    }
  }

  public async changeSort(sort: BrowseSort) {
    if (this.sort === sort) {
      return;
    }

    this.setSort(sort);
    await this.reload();
  }

  public async registerSingle(gear: Gear): Promise<boolean> {
    const success = await this.searchWarehouse.registerSingle(gear);

    if (success) {
      await this.refreshOwnedState(gear);
    }

    return success;
  }

  public async removeSingle(gear: Gear): Promise<boolean> {
    // 제거는 SearchWarehouse가 확인 다이얼로그로 처리하며, 실제 제거는 비동기 onConfirm 이후 일어난다.
    // 반환 시점에는 아직 제거가 확정되지 않았으므로 여기서 배지를 갱신하지 않고,
    // 화면 복귀 시 useFocusEffect의 reload로 배지를 동기화한다(SR-1 패턴).
    return this.searchWarehouse.removeSingle(gear);
  }

  // 창고에 담은 뒤 보유 배지만 동기화한다.
  // 전체 reload(page 0 리셋)와 달리 이미 로드된 페이지 수를 유지해 스크롤 위치가 튀지 않는다.
  private async refreshOwnedState(added: Gear) {
    const loadedPages = this.page;

    if (loadedPages <= 0) {
      return;
    }

    const id = ++this.requestId;
    const { sort } = this;

    try {
      const responses = await Promise.all(
        Array.from({ length: loadedPages }, (_, pageIndex) =>
          this.searchStore.browse(this.buildBrowseParams(pageIndex))
        )
      );

      if (id !== this.requestId) {
        return;
      }

      const gears = responses.flatMap(response => response.gears);
      const hasMore = responses[responses.length - 1]?.hasMore ?? false;

      this.setResult(gears);
      this.setHasMore(hasMore);
      this.setFailed(false);
      this.resultSort = sort;
      // 이 요청이 밀어낸 목록 요청은 로딩을 끄지 않고 돌아간다. 아래 실패도 같다.
      this.setLoading(false);
    } catch (error) {
      console.error('Error in Browse.refreshOwnedState:', error);

      // 저장은 이미 끝났으므로 던지지 않는다. 정렬을 바꾸던 중이었으면 그 조회의 실패로 본다.
      if (id === this.requestId) {
        this.applyFailure(sort);
        // 보던 목록이 남았으면 담은 장비의 배지만 고친다.
        this.setResult(
          this.result.map(item => {
            return item.isSame(added) ? toOwnedGear(item, added) : item;
          })
        );
      }
    }
  }

  public goToGearDetail(gear: Gear) {
    this.navigation.push(`/gear-detail/${gear.getId()}`);
  }

  public getResult() {
    return this.result;
  }

  public getSort() {
    return this.sort;
  }

  public getCategory() {
    return this.category;
  }

  public getBrand() {
    return this.brand;
  }

  public isLoading() {
    return this.loading;
  }

  /** 조회에 실패해 안내와 `다시 시도`를 보일 때. 다시 받는 동안은 아니다. */
  public isFailed() {
    return this.failed && !this.loading;
  }

  public isEmpty() {
    return !this.result.length;
  }

  public canLoadMore() {
    return this.hasMore;
  }

  public isInitialized() {
    return this.initialized;
  }

  @action
  private setResult(value: Gear[]) {
    this.result = value;
  }

  @action
  private appendResult(value: Gear[]) {
    this.result.push(...value);
  }

  @action
  private setSort(value: BrowseSort) {
    this.sort = value;
  }

  @action
  private setLoading(value: boolean) {
    this.loading = value;
  }

  @action
  private setHasMore(value: boolean) {
    this.hasMore = value;
  }

  @action
  private setInitialized(value: boolean) {
    this.initialized = value;
  }

  @action
  private setFailed(value: boolean) {
    this.failed = value;
  }
}

export default Browse;
