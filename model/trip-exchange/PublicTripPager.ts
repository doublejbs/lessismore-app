import { makeAutoObservable } from 'mobx';
import {
  PublicTripCursor,
  PublicTripPage,
} from '@/model/store/TripExchangeStore';
import PublicTrip from './PublicTrip';
import { TRIP_EXCHANGE_MAX_EMPTY_PAGE_SKIPS } from './TripExchangeConstants';

type PageFetcher = (cursor: PublicTripCursor | null) => Promise<PublicTripPage>;
type TripPredicate = (trip: PublicTrip) => boolean;

/**
 * 공개 배낭 목록의 무한 스크롤(TX-4·TX-10, 페이지 20).
 *
 * 걸러 낼 여행(숨김·내 여행·차단 사용자)은 클라이언트에서 뺀다. 거른 뒤 한 페이지가 통째로 비면
 * 다음 페이지를 이어 읽는다 — 빈 화면에서 스크롤 끝 이벤트가 오지 않아 멈추는 것을 막는다.
 */
class PublicTripPager {
  private trips: PublicTrip[] = [];
  private cursor: PublicTripCursor | null = null;
  private hasMore = true;
  private loading = false;
  private loadingMore = false;
  private failed = false;
  private loaded = false;
  // 빈 페이지를 상한까지 건너뛰고도 보일 여행을 못 찾았는데 더 남았다 — 스크롤 끝 이벤트가 다시 오지
  // 않으니 화면이 `더 불러오기` 버튼을 둔다.
  private stalled = false;
  // 조건이 바뀌어 다시 읽을 때 앞선 요청 결과를 버린다.
  private requestVersion = 0;

  public static from(fetchPage: PageFetcher, isVisible: TripPredicate) {
    return new PublicTripPager(fetchPage, isVisible);
  }

  private constructor(
    private readonly fetchPage: PageFetcher,
    private readonly isVisible: TripPredicate
  ) {
    // 커서(Firestore 문서 스냅샷)는 화면이 보지 않는 값이라 관찰 대상에서 뺀다.
    makeAutoObservable<PublicTripPager, 'fetchPage' | 'isVisible' | 'cursor'>(
      this,
      {
        fetchPage: false,
        isVisible: false,
        cursor: false,
      }
    );
  }

  public async reload() {
    const version = this.requestVersion + 1;

    this.setRequestVersion(version);
    this.setTrips([]);
    this.setCursor(null);
    this.setHasMore(true);
    this.setFailed(false);
    this.setStalled(false);
    // 앞선 loadMore가 진행 중이었으면 그 finally는 버전이 달라 풀지 않는다 — 여기서 푼다.
    this.setLoadingMore(false);
    this.setLoading(true);

    try {
      await this.readUntilVisible(version);
    } finally {
      if (version === this.requestVersion) {
        this.setLoading(false);
        this.setLoaded(true);
      }
    }
  }

  public async loadMore() {
    if (this.loading || this.loadingMore || !this.hasMore || this.failed) {
      return;
    }

    const version = this.requestVersion;

    this.setLoadingMore(true);
    this.setStalled(false);

    try {
      await this.readUntilVisible(version);
    } finally {
      // 그사이 reload가 돌았으면 reload가 이미 풀었고, 새 요청의 loadMore가 시작했을 수도 있다 — 건드리지 않는다.
      if (version === this.requestVersion) {
        this.setLoadingMore(false);
      }
    }
  }

  /**
   * 이미 행이 있는 상태에서 다음 페이지 읽기가 실패했을 때 푸터 `다시 시도`. 실패 표시만 풀고 같은 커서로
   * 이어 읽는다(목록을 비우지 않는다). 첫 페이지 실패는 `reload`로 다시 읽는다.
   */
  public async retryLoadMore() {
    if (!this.isLoadMoreFailed()) {
      return;
    }

    this.setFailed(false);
    await this.loadMore();
  }

  // 이미 읽은 행이 있는데 다음 페이지 읽기가 실패했다(첫 페이지 실패와 구분).
  public isLoadMoreFailed() {
    return this.failed && this.trips.length > 0;
  }

  // 렌더 시점에 거른다 — 차단 목록이 바뀌면 다시 읽지 않아도 빠진다.
  public getTrips() {
    return this.trips.filter(trip => this.isVisible(trip));
  }

  public isLoading() {
    return this.loading;
  }

  public isLoadingMore() {
    return this.loadingMore;
  }

  public isLoaded() {
    return this.loaded;
  }

  public isFailed() {
    return this.failed;
  }

  public canLoadMore() {
    return this.hasMore && !this.failed;
  }

  // `더 불러오기` 버튼을 둘 때(빈 페이지 건너뛰기 상한에 걸려 멈췄고 더 남았다).
  public isStalled() {
    return (
      this.stalled &&
      this.canLoadMore() &&
      !this.loading &&
      !this.loadingMore
    );
  }

  private async readUntilVisible(version: number) {
    let skips = 0;

    try {
      while (version === this.requestVersion) {
        const page = await this.fetchPage(this.cursor);

        if (version !== this.requestVersion) {
          return;
        }

        this.appendPage(page);

        const visibleCount = page.trips.filter(trip =>
          this.isVisible(trip)
        ).length;

        if (visibleCount > 0 || !page.hasMore) {
          return;
        }

        if (skips >= TRIP_EXCHANGE_MAX_EMPTY_PAGE_SKIPS) {
          this.setStalled(true);

          return;
        }

        skips += 1;
      }
    } catch (error) {
      console.warn('공개 배낭 목록 조회 실패:', error); // l10n-ignore: 개발자 로그

      if (version === this.requestVersion) {
        this.setFailed(true);
      }
    }
  }

  private appendPage(page: PublicTripPage) {
    const known = new Set(this.trips.map(trip => trip.getId()));

    this.trips = [
      ...this.trips,
      ...page.trips.filter(trip => !known.has(trip.getId())),
    ];
    this.cursor = page.cursor;
    this.hasMore = page.hasMore;
  }

  private setTrips(value: PublicTrip[]) {
    this.trips = value;
  }

  private setCursor(value: PublicTripCursor | null) {
    this.cursor = value;
  }

  private setHasMore(value: boolean) {
    this.hasMore = value;
  }

  private setLoading(value: boolean) {
    this.loading = value;
  }

  private setLoadingMore(value: boolean) {
    this.loadingMore = value;
  }

  private setFailed(value: boolean) {
    this.failed = value;
  }

  private setStalled(value: boolean) {
    this.stalled = value;
  }

  private setLoaded(value: boolean) {
    this.loaded = value;
  }

  private setRequestVersion(value: number) {
    this.requestVersion = value;
  }
}

export default PublicTripPager;
