import { makeAutoObservable } from 'mobx';
import app from '@/model/app/App';
import Gear from '@/model/gear/Gear';
import { parseGearWeight } from '@/model/gear/GearWeight';
import GearStore from '@/model/store/GearStore';
import PublicTripPager from './PublicTripPager';
import TripExchangeDispatcher from './TripExchangeDispatcher';
import { formatGearWeight } from './TripExchangeFormat';

/**
 * 장비별 여행(TX-10) — 이 카탈로그 장비가 담긴 공유 여행, 최근 공유순. 동의 없이 열린다.
 * 제목·부제는 카탈로그 원본(`gear/{id}`)으로 그린다.
 */
class TripExchangeGearTrips {
  private gear: Gear | null = null;
  private initialized = false;
  private readonly pager: PublicTripPager;

  public static from(
    dispatcher: TripExchangeDispatcher,
    gearStore: GearStore,
    gearId: string
  ) {
    return new TripExchangeGearTrips(dispatcher, gearStore, gearId);
  }

  private constructor(
    private readonly dispatcher: TripExchangeDispatcher,
    private readonly gearStore: GearStore,
    private readonly gearId: string
  ) {
    this.pager = PublicTripPager.from(
      cursor => this.dispatcher.getGearPage(this.gearId, cursor),
      trip => this.dispatcher.isListable(trip)
    );
    makeAutoObservable<
      TripExchangeGearTrips,
      'dispatcher' | 'gearStore' | 'pager'
    >(this, {
      dispatcher: false,
      gearStore: false,
      pager: false,
    });
  }

  public async initialize() {
    if (this.initialized) {
      return;
    }

    this.setInitialized(true);
    app.getAnalyticsManager()?.logEvent('trip_exchange_gear_trips_view');
    await Promise.all([this.loadGear(), this.pager.reload()]);
  }

  public getGearId() {
    return this.gearId;
  }

  public getGear() {
    return this.gear;
  }

  public getPager() {
    return this.pager;
  }

  // 부제 — `브랜드 · 무게`. 값이 없는 조각은 붙이지 않는다. 무게는 문서 문자열을 서버와 같은 규칙으로
  // 숫자로 읽어 장비 행과 같은 표기로 쓴다(단위가 박힌 옛 값이 `450gg`가 되지 않게).
  public getSubtitle() {
    if (!this.gear) {
      return '';
    }

    const weight = parseGearWeight(this.gear.getWeight());

    return [
      this.gear.getDisplayCompany(),
      weight > 0 ? formatGearWeight(weight) : '',
    ]
      .filter(Boolean)
      .join(app.getL10n().t('common.metaSeparator'));
  }

  public async loadMore() {
    await this.pager.loadMore();
  }

  private async loadGear() {
    try {
      this.setGear(await this.gearStore.getCatalogGear(this.gearId));
    } catch (error) {
      console.warn('카탈로그 장비 조회 실패:', error); // l10n-ignore: 개발자 로그
    }
  }

  private setGear(value: Gear | null) {
    this.gear = value;
  }

  private setInitialized(value: boolean) {
    this.initialized = value;
  }
}

export default TripExchangeGearTrips;
