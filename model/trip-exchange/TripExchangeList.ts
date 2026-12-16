import { makeAutoObservable } from 'mobx';
import app from '@/model/app/App';
import PublicTripPager from './PublicTripPager';
import TripExchangeDispatcher from './TripExchangeDispatcher';
import TripExchangeFilterValue from './TripExchangeFilterValue';
import TripExchangeNightsBucket from './TripExchangeNightsBucket';
import TripExchangeSeason from './TripExchangeSeason';
import {
  getNightsBucketLabel,
  getSeasonLabel,
  getWeightLimitLabel,
} from './TripExchangeFormat';

/**
 * 둘러보기 목록·조건 검색(TX-4). 조건 셋(계절·박수·총 무게 상한)은 각각 단일 선택이고 다시 누르면 풀린다.
 */
class TripExchangeList {
  private season: TripExchangeSeason | null = null;
  private nightsBucket: TripExchangeNightsBucket | null = null;
  private maxWeight: number | null = null;
  // 조건에 맞는 공유 여행 수(서버 집계). 아직 모르면 null.
  private totalCount: number | null = null;
  private countVersion = 0;
  private initialized = false;
  // 세그먼트를 다시 열 때 돌아갈 스크롤 위치(TX-4). 화면이 그릴 값이 아니라 관찰하지 않는다.
  private scrollOffset = 0;
  private readonly pager: PublicTripPager;

  public static from(dispatcher: TripExchangeDispatcher) {
    return new TripExchangeList(dispatcher);
  }

  private constructor(private readonly dispatcher: TripExchangeDispatcher) {
    this.pager = PublicTripPager.from(
      cursor => this.dispatcher.getPage(this.getFilter(), cursor),
      trip => this.dispatcher.isListable(trip)
    );
    makeAutoObservable<
      TripExchangeList,
      'dispatcher' | 'pager' | 'scrollOffset'
    >(this, {
      dispatcher: false,
      pager: false,
      scrollOffset: false,
      saveScrollOffset: false,
      getScrollOffset: false,
    });
  }

  // 목록이 처음 열릴 때 한 번 읽는다(TX-7 `trip_exchange_list_view`).
  public async initialize() {
    if (this.initialized) {
      return;
    }

    this.setInitialized(true);
    app.getAnalyticsManager()?.logEvent('trip_exchange_list_view');
    await this.reload();
  }

  public async reload() {
    void this.loadCount();
    await this.pager.reload();
  }

  public async loadMore() {
    await this.pager.loadMore();
  }

  public getPager() {
    return this.pager;
  }

  public getScrollOffset() {
    return this.scrollOffset;
  }

  public saveScrollOffset(value: number) {
    this.scrollOffset = value;
  }

  public getSeason() {
    return this.season;
  }

  public getNightsBucket() {
    return this.nightsBucket;
  }

  public getMaxWeight() {
    return this.maxWeight;
  }

  public hasFilter() {
    return (
      this.season !== null ||
      this.nightsBucket !== null ||
      this.maxWeight !== null
    );
  }

  public selectSeason(value: TripExchangeSeason) {
    this.setSeason(this.season === value ? null : value);
    this.handleFilterChanged();
  }

  public selectNightsBucket(value: TripExchangeNightsBucket) {
    this.setNightsBucket(this.nightsBucket === value ? null : value);
    this.handleFilterChanged();
  }

  public selectMaxWeight(value: number) {
    this.setMaxWeight(this.maxWeight === value ? null : value);
    this.handleFilterChanged();
  }

  // 빈 상태 `조건 지우기`(TX-4).
  public clearFilters() {
    if (!this.hasFilter()) {
      return;
    }

    this.setSeason(null);
    this.setNightsBucket(null);
    this.setMaxWeight(null);
    this.handleFilterChanged();
  }

  /**
   * 목록 위 조건 요약(TX-4) — `겨울 · 1박 · 8kg 이하 · 23개`. 조건이 없으면 개수만.
   * 개수는 서버 집계라 숨김·내 여행·차단 사용자 몫까지 센다.
   */
  public getSummary() {
    const l10n = app.getL10n();
    const parts = [
      this.season ? getSeasonLabel(this.season) : '',
      this.nightsBucket ? getNightsBucketLabel(this.nightsBucket) : '',
      this.maxWeight !== null ? getWeightLimitLabel(this.maxWeight) : '',
      this.totalCount !== null
        ? l10n.t('tripExchange.list.count', { count: this.totalCount })
        : '',
    ].filter(Boolean);

    return parts.join(l10n.t('common.metaSeparator'));
  }

  private getFilter(): TripExchangeFilterValue {
    return {
      season: this.season,
      nightsBucket: this.nightsBucket,
      maxWeight: this.maxWeight,
    };
  }

  private handleFilterChanged() {
    // 조건이 바뀌면 목록이 새로 시작한다 — 옛 위치로 돌아가지 않는다.
    this.scrollOffset = 0;
    app.getAnalyticsManager()?.logEvent('trip_exchange_filter', {
      season: this.season ?? 'none',
      nights: this.nightsBucket ?? 'none',
      weight: this.maxWeight ?? 0,
    });
    void this.reload();
  }

  private async loadCount() {
    const version = this.countVersion + 1;

    this.setCountVersion(version);
    this.setTotalCount(null);

    try {
      const count = await this.dispatcher.countTrips(this.getFilter());

      if (version === this.countVersion) {
        this.setTotalCount(count);
      }
    } catch (error) {
      console.warn('공개 배낭 개수 조회 실패:', error); // l10n-ignore: 개발자 로그
    }
  }

  private setSeason(value: TripExchangeSeason | null) {
    this.season = value;
  }

  private setNightsBucket(value: TripExchangeNightsBucket | null) {
    this.nightsBucket = value;
  }

  private setMaxWeight(value: number | null) {
    this.maxWeight = value;
  }

  private setTotalCount(value: number | null) {
    this.totalCount = value;
  }

  private setCountVersion(value: number) {
    this.countVersion = value;
  }

  private setInitialized(value: boolean) {
    this.initialized = value;
  }
}

export default TripExchangeList;
