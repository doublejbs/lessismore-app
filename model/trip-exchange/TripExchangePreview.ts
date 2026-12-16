import { makeAutoObservable } from 'mobx';
import PublicTrip from './PublicTrip';
import TripExchangeDispatcher from './TripExchangeDispatcher';
import { TRIP_EXCHANGE_PREVIEW_SIZE } from './TripExchangeConstants';

/**
 * 미리 보기(TX-12) — 최근 공유 여행 몇 개. 홈 `다른 사람 배낭`(HM-18)과 `둘러보기` 첫 화면이 쓴다.
 *
 * 조회 결과는 스토어가 앱 세션 동안 캐시하므로 화면마다 이 객체를 만들어도 한 번만 읽는다.
 * 거르기(숨김·내 여행·차단 사용자)는 읽을 때마다 다시 한다 — 로그인·차단이 바뀌면 바로 따라간다.
 * 누구나 본다(비로그인 포함).
 */
class TripExchangePreview {
  private rawTrips: PublicTrip[] = [];
  private loading = false;
  private loaded = false;
  private failed = false;
  // 새로고침이 겹치면 앞선 요청 결과를 버린다.
  private requestVersion = 0;

  public static from(dispatcher: TripExchangeDispatcher) {
    return new TripExchangePreview(dispatcher);
  }

  private constructor(private readonly dispatcher: TripExchangeDispatcher) {
    makeAutoObservable<TripExchangePreview, 'dispatcher' | 'requestVersion'>(
      this,
      {
        dispatcher: false,
        requestVersion: false,
      }
    );
  }

  // `refresh`면 캐시를 버리고 새로 읽는다(당겨서 새로고침). 아니면 캐시를 쓴다.
  public async load(refresh = false) {
    const version = this.requestVersion + 1;

    this.requestVersion = version;
    this.setLoading(true);

    try {
      const trips = await this.dispatcher.getPreviewTrips(refresh);

      if (version !== this.requestVersion) {
        return;
      }

      this.setRawTrips(trips);
      this.setFailed(false);
    } catch (error) {
      console.warn('여행 미리 보기 조회 실패:', error); // l10n-ignore: 개발자 로그

      if (version !== this.requestVersion) {
        return;
      }

      this.setRawTrips([]);
      this.setFailed(true);
    } finally {
      if (version === this.requestVersion) {
        this.setLoading(false);
        this.setLoaded(true);
      }
    }
  }

  // 거른 뒤 앞에서부터 `size`개(기본 5 — TX-12, 홈은 3 — HM-18).
  public getTrips(size = TRIP_EXCHANGE_PREVIEW_SIZE) {
    return this.rawTrips
      .filter(trip => this.dispatcher.isListable(trip))
      .slice(0, size);
  }

  public isLoading() {
    return this.loading;
  }

  public isLoaded() {
    return this.loaded;
  }

  public isFailed() {
    return this.failed;
  }

  private setRawTrips(value: PublicTrip[]) {
    this.rawTrips = value;
  }

  private setLoading(value: boolean) {
    this.loading = value;
  }

  private setLoaded(value: boolean) {
    this.loaded = value;
  }

  private setFailed(value: boolean) {
    this.failed = value;
  }
}

export default TripExchangePreview;
