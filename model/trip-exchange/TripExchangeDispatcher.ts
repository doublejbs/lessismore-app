import app from '@/model/app/App';
import Firebase from '@/model/firebase/Firebase';
import BlockedUserStore from '@/model/store/BlockedUserStore';
import TripExchangeConsentStore from '@/model/store/TripExchangeConsentStore';
import TripExchangeStore, {
  PublicTripCursor,
  PublicTripPage,
} from '@/model/store/TripExchangeStore';
import PublicTrip from './PublicTrip';
import TripExchangeFilterValue from './TripExchangeFilterValue';

/**
 * 여행 둘러보기 화면들이 쓰는 데이터 통로(TX-4·TX-5·TX-10). 화면·도메인은 Firestore를 직접 알지 않는다.
 */
class TripExchangeDispatcher {
  public static new() {
    return new TripExchangeDispatcher(
      app.getTripExchangeStore()!,
      app.getTripExchangeConsentStore()!,
      app.getBlockedUserStore(),
      app.getFirebase()
    );
  }

  private constructor(
    private readonly store: TripExchangeStore,
    private readonly consentStore: TripExchangeConsentStore,
    private readonly blockedUserStore: BlockedUserStore | null,
    private readonly firebase: Firebase
  ) {}

  public async getPage(
    filter: TripExchangeFilterValue,
    cursor: PublicTripCursor | null
  ): Promise<PublicTripPage> {
    return await this.store.getPage(filter, cursor);
  }

  public async countTrips(filter: TripExchangeFilterValue) {
    return await this.store.countTrips(filter);
  }

  // 미리 보기 잠금 카드의 전체 공유 여행 수(TX-12) — 앱 세션 동안 캐시된다(TripExchangeStore).
  public async getTotalTripCount() {
    return await this.store.getTotalTripCount();
  }

  public async getGearPage(
    gearId: string,
    cursor: PublicTripCursor | null
  ): Promise<PublicTripPage> {
    return await this.store.getGearPage(gearId, cursor);
  }

  // 미리 보기(TX-12) 원본 — 앱 세션 동안 캐시된다(TripExchangeStore).
  public async getPreviewTrips(refresh = false) {
    return await this.store.getPreviewTrips(refresh);
  }

  public async getTrip(bagId: string) {
    return await this.store.getTrip(bagId);
  }

  public getConsentStore() {
    return this.consentStore;
  }

  public getUserId() {
    return this.firebase.getUserId();
  }

  public isLoggedIn() {
    return this.firebase.isLoggedIn();
  }

  /**
   * 목록·미리 보기에 보일 여행인가(TX-4·TX-12) — 운영자 숨김, 내 여행, 내가 차단한 사용자의 여행은 뺀다.
   * 차단 목록이 observable이라 차단하는 순간 목록에서 빠진다(CM-17).
   */
  public isListable(trip: PublicTrip) {
    if (trip.isHidden()) {
      return false;
    }

    const userId = this.firebase.getUserId();

    if (userId && trip.getOwnerId() === userId) {
      return false;
    }

    return !this.blockedUserStore?.isBlocked(trip.getOwnerId());
  }
}

export default TripExchangeDispatcher;
