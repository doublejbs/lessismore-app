import {
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  Unsubscribe,
} from 'firebase/firestore';
import { makeAutoObservable, reaction } from 'mobx';
import Firebase from '../firebase/Firebase';
import NetworkStatus from '../offline/NetworkStatus';
import {
  TRIP_EXCHANGE_CONSENTS_COLLECTION,
  TRIP_EXCHANGE_TERMS_VERSION,
} from '../trip-exchange/TripExchangeConstants';

/**
 * 내 여행 공유 동의(DM-39 `trip-exchange-consents/{uid}`, TX-2·TX-3·TX-6).
 *
 * 로그인 uid를 따라 내 동의 문서를 **실시간 구독**한다 — 자격(`eligible`)·공유 중인 여행 수는
 * 서버 함수가 쓰므로, 동의 직후·여행 장비를 바꾼 뒤 몇 초 지나 값이 바뀌면 화면이 따라 바뀐다.
 * 앱이 쓰는 것은 `enabled`·`termsVersion`·`agreedAt`뿐이다(보안 규칙이 강제).
 */
// 첫 구독 응답을 기다리는 상한(ms). 오프라인이면 캐시에 문서가 없을 때 응답이 영영 오지 않는다.
const OFFLINE_FIRST_SNAPSHOT_TIMEOUT_MS = 3000;

class TripExchangeConsentStore {
  public static new(firebase: Firebase, networkStatus: NetworkStatus) {
    return new TripExchangeConsentStore(firebase, networkStatus);
  }

  private loaded = false;
  // 오프라인이라 동의 상태를 모른다 — 화면은 동의 화면 대신 `온라인에서 볼 수 있어요`를 둔다.
  private offlineUnknown = false;
  private enabled = false;
  private termsVersion = 0;
  // 서버가 아직 계산하지 않았으면 null(동의 직후 몇 초).
  private eligible: boolean | null = null;
  private sharedTripCount = 0;
  private maxTripGearCount = 0;
  private unsubscribe: Unsubscribe | null = null;
  private snapshotTimer: ReturnType<typeof setTimeout> | null = null;

  private constructor(
    private readonly firebase: Firebase,
    private readonly networkStatus: NetworkStatus
  ) {
    makeAutoObservable<
      TripExchangeConsentStore,
      'unsubscribe' | 'snapshotTimer' | 'firebase' | 'networkStatus'
    >(this, {
      unsubscribe: false,
      snapshotTimer: false,
      firebase: false,
      networkStatus: false,
    });
  }

  public initialize() {
    reaction(
      () => this.firebase.getUserId(),
      userId => {
        this.subscribe(userId);
      },
      { fireImmediately: true }
    );
  }

  public isLoaded() {
    return this.loaded;
  }

  // 오프라인 첫 진입이라 동의 상태를 아직 모른다(`isActive`가 false여도 동의 전이라는 뜻이 아니다).
  public isOfflineUnknown() {
    return this.offlineUnknown;
  }

  // 공유가 켜져 있고 지금 버전에 동의했는가(TX-2 — 버전이 낮으면 다시 동의를 받는다).
  public isActive() {
    return this.enabled && this.termsVersion >= TRIP_EXCHANGE_TERMS_VERSION;
  }

  public isEnabled() {
    return this.enabled;
  }

  // 서버가 계산한 자격(TX-3). 아직 계산 전이면 null.
  public getEligible() {
    return this.eligible;
  }

  public getSharedTripCount() {
    return this.sharedTripCount;
  }

  public getMaxTripGearCount() {
    return this.maxTripGearCount;
  }

  // 동의(TX-2) — 버전과 시각을 기록한다. 화면은 문서 구독으로 따라온다 — 로컬 쓰기도 구독에 바로
  // 반영되므로 여기서 값을 직접 바꾸지 않는다(쓰는 사이 계정이 바뀌면 다른 계정에 값이 묻는다).
  public async agree() {
    const userId = this.firebase.getUserId();

    if (!userId) {
      throw new Error('not logged in');
    }

    await setDoc(
      this.getDocRef(userId),
      {
        enabled: true,
        termsVersion: TRIP_EXCHANGE_TERMS_VERSION,
        agreedAt: serverTimestamp(),
      },
      { merge: true }
    );
  }

  // 철회(TX-6) — 끄면 함수가 내 사본을 전부 지운다. 화면은 문서 구독으로 따라온다.
  public async revoke() {
    const userId = this.firebase.getUserId();

    if (!userId) {
      return;
    }

    await setDoc(this.getDocRef(userId), { enabled: false }, { merge: true });
  }

  private subscribe(userId: string) {
    this.unsubscribe?.();
    this.unsubscribe = null;
    this.clearSnapshotTimer();
    this.reset();

    if (!userId) {
      this.setLoaded(true);

      return;
    }

    this.startSnapshotTimer(userId);

    // 메타데이터 변경도 받는다 — 캐시 응답(문서 없음) 뒤 서버가 "역시 없음"을 확인해 준 것은 데이터 변경이
    // 아니라 `fromCache`만 바뀌는 이벤트라, 이걸 받지 않으면 오프라인 `모름` 상태에서 풀리지 않는다.
    this.unsubscribe = onSnapshot(
      this.getDocRef(userId),
      { includeMetadataChanges: true },
      snapshot => {
        // 구독 사이 계정이 바뀌었으면 버린다.
        if (this.firebase.getUserId() !== userId) {
          return;
        }

        // 캐시에 문서가 없다는 첫 응답은 서버 응답을 기다린다 — 동의한 사람에게 동의 화면이 깜빡이지 않게.
        if (snapshot.metadata.fromCache && !snapshot.exists()) {
          return;
        }

        const data = snapshot.data() ?? {};

        this.apply({
          enabled: data.enabled === true,
          termsVersion: Number(data.termsVersion) || 0,
          eligible: typeof data.eligible === 'boolean' ? data.eligible : null,
          sharedTripCount: Number(data.sharedTripCount) || 0,
          maxTripGearCount: Number(data.maxTripGearCount) || 0,
        });
      },
      error => {
        // 읽기 실패는 동의 전과 같게 둔다 — 동의 화면이 다시 뜰 뿐 데이터는 안전하다.
        console.warn('여행 공유 동의 구독 실패:', error); // l10n-ignore: 개발자 로그
        this.setLoaded(true);
      }
    );
  }

  // 오프라인 첫 진입에 캐시가 없으면 구독 응답이 오지 않는다 — 상한이 지나도 못 받았고 오프라인이면
  // `모름`으로 로드를 끝내 화면이 계속 돌지 않게 한다. 온라인이 되어 응답이 오면 `apply`가 덮는다.
  private startSnapshotTimer(userId: string) {
    this.snapshotTimer = setTimeout(() => {
      this.snapshotTimer = null;

      if (
        this.loaded ||
        this.firebase.getUserId() !== userId ||
        !this.networkStatus.isOffline()
      ) {
        return;
      }

      this.markOfflineUnknown();
    }, OFFLINE_FIRST_SNAPSHOT_TIMEOUT_MS);
  }

  private clearSnapshotTimer() {
    if (this.snapshotTimer) {
      clearTimeout(this.snapshotTimer);
      this.snapshotTimer = null;
    }
  }

  private markOfflineUnknown() {
    this.offlineUnknown = true;
    this.loaded = true;
  }

  private apply(value: {
    enabled: boolean;
    termsVersion: number;
    eligible: boolean | null;
    sharedTripCount: number;
    maxTripGearCount: number;
  }) {
    this.enabled = value.enabled;
    this.termsVersion = value.termsVersion;
    this.eligible = value.eligible;
    this.sharedTripCount = value.sharedTripCount;
    this.maxTripGearCount = value.maxTripGearCount;
    this.offlineUnknown = false;
    this.loaded = true;
  }

  private reset() {
    this.loaded = false;
    this.offlineUnknown = false;
    this.enabled = false;
    this.termsVersion = 0;
    this.eligible = null;
    this.sharedTripCount = 0;
    this.maxTripGearCount = 0;
  }

  private setLoaded(value: boolean) {
    this.loaded = value;
  }

  private getDocRef(userId: string) {
    return doc(
      this.firebase.getStore(),
      TRIP_EXCHANGE_CONSENTS_COLLECTION,
      userId
    );
  }
}

export default TripExchangeConsentStore;
