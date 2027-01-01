import { makeAutoObservable } from 'mobx';
import { Linking, Share } from 'react-native';
import { openBrowserAsync } from 'expo-web-browser';
import { ImperativeRouter } from 'expo-router';
import WarehouseDispatcherType from '../warehouse/WarehouseDispatcherType';
import BagStore from '../store/BagStore';
import GearStore, { GearExternalLinks } from '../store/GearStore';
import AlertManager from '../alert/AlertManager';
import ToastManager from '../toast/ToastManager';
import Gear from '../gear/Gear';
import { OfficialLink, selectOfficialLink } from '../gear/OfficialLink';
import OfficialLinkKind from '../gear/OfficialLinkKind';
import BagItem from '../bag/BagItem';
import app from '../app/App';
import ReplyStore from '../store/ReplyStore';
import ReplyItem from '../reply/ReplyItem';
import dayjs from 'dayjs';
import Firebase from '../firebase/Firebase';
import LogInAlertManager from '../login/LogInAlertManager';
import SearchDispatcher from '../search/SearchDispatcher';
import Order from '../order/Order';
import Warehouse from '../warehouse/Warehouse';
import BagDetail from '../bag-detail/BagDetail';
import { getGearShareUrl } from '@/constants/WebLinks';
import { Color } from '@/constants/DesignTokens';
import reviewSearchService from '../review/ReviewSearchService';
import { buildGearReviewQuery } from '../review/GearReviewQuery';
import { getGearReviewCacheId } from '../review/ReviewCacheKey';
import { buildGoogleReviewUrl } from '../review/ReviewGoogleUrl';
import {
  getUsableReviewCache,
  isFreshReviewCache,
  toReviewCache,
  VideoReview,
} from '../review/ReviewTypes';
import { BagActivitySummary } from '../bag/BagActivitySummary';
import GearUsageStatus from './GearUsageStatus';
import AppLanguage from '@/model/l10n/AppLanguage';
import { getAppLanguage } from '@/model/l10n/L10nRegistry';

// 덜어내기 시그널(GD-12) 판정 대상 최근 기록 수.
const DECLUTTER_RECENT_TRIP_COUNT = 3;
// createDate 신뢰 하한(2010-01-01 UTC, ms) — 이보다 작으면 초 단위·쓰레기 값으로 보고 보유 일수를 숨긴다(GD-9).

// GD-9 사용 지표 히어로 표시값.
export interface GearUsageStats {
  bagCount: number;
  usedCount: number;
  uselessCount: number;
  unrecordedCount: number;
}

// GD-10 여행 타임라인 1행 표시 데이터.
export interface GearTripRecord {
  bag: BagItem;
  status: GearUsageStatus;
}

// GD-11 활동 누적 합산값. 옵셔널 지표는 값이 있는 배낭이 하나도 없으면 null.
export interface GearActivityTotals {
  distanceM: number;
  durationSec: number;
  elevationGainM: number | null;
  activeEnergyKcal: number | null;
}

// GD-12 덜어내기 시그널. weightG가 null이면 무게 문구를 생략한다.
export interface GearDeclutterSignal {
  weightG: number | null;
}

class WarehouseDetail {
  public static new(
    router: ImperativeRouter,
    dispatcher: WarehouseDispatcherType
  ) {
    const searchDispatcher = SearchDispatcher.new();
    const warehouseOrder = Order.new(Warehouse.ORDER_KEY);
    const bagDetailOrder = Order.new(BagDetail.ORDER_KEY);

    return new WarehouseDetail(
      app.getBagStore()!,
      app.getGearStore()!,
      app.getReplyStore()!,
      router,
      dispatcher,
      app.getAlertManager()!,
      app.getToastManager()!,
      app.getFirebase()!,
      app.getLogInAlertManager()!,
      searchDispatcher,
      warehouseOrder,
      bagDetailOrder
    );
  }

  private gear: Gear | null = null;
  private bags: BagItem[] = [];
  private replies: ReplyItem[] = [];
  private initialized = false;
  private id: string = '';
  private showAddToBagModal = false;
  // GE-8: 배낭 장비 추가 검색에서 상세로 들어온 경우의 대상 배낭. 있으면 담기 버튼이 그 배낭에 바로 담는다.
  private bagContextId: string | null = null;
  // AD-1: 창고 담기 검색(/search, `GearAddMode.Warehouse`)에서 상세로 들어왔는지. 담기 흐름이라 광고를 두지 않는다.
  private gearAddFlow = false;
  // 카탈로그 문서에서 한 번에 읽은 외부 링크 원본(GD-5). 보여 줄 링크는 언어에 맞춰 여기서 고른다(GD-5b).
  // 아직 읽지 않았거나 커스텀 장비면 null.
  private externalLinks: GearExternalLinks | null = null;
  // 이 화면에서 수집한 미리보기 이미지(GD-5a). 아래 셋 모두 키는 링크 주소다.
  private loadedImages = new Map<string, string>();
  // 로드에 실패한 이미지는 아이콘으로 되돌린다 — 깨진 썸네일을 남기지 않는다.
  private failedImageUrls = new Set<string>();
  // og 수집 중인 링크. 카드가 이 동안 스켈레톤을 그려 레이아웃 점프를 막는다.
  private loadingImageUrls = new Set<string>();
  private videos: VideoReview[] = [];
  // `videos`가 어느 장비·언어의 결과인지(캐시 문서 id, GD-6). 지금 화면과 다르면 그리지 않는다.
  private videosKey = '';
  // 진행 중인 후기 조회의 캐시 문서 id. 같은 조회가 겹쳐 유튜브 쿼터를 두 번 쓰지 않게 한다.
  private loadingVideosKey = '';
  // 마지막으로 시작한 후기 조회 번호. 늦게 온 이전 조회(다른 언어·장비)의 응답을 화면에 싣지 않는다.
  private videosRequestId = 0;
  private reviewRatingAvg: number = 0;
  private reviewRatingCount: number = 0;

  private constructor(
    private readonly bagStore: BagStore,
    private readonly gearStore: GearStore,
    private readonly replyStore: ReplyStore,
    private readonly router: ImperativeRouter,
    private readonly dispatcher: WarehouseDispatcherType,
    private readonly alertManager: AlertManager,
    private readonly toastManager: ToastManager,
    private readonly firebase: Firebase,
    private readonly logInAlertManager: LogInAlertManager,
    private readonly searchDispatcher: SearchDispatcher,
    private readonly warehouseOrder: Order,
    private readonly bagDetailOrder: Order
  ) {
    makeAutoObservable(this);
  }

  public async initialize(id: string) {
    try {
      this.setInitialized(false);
      this.setId(id);
      await this.getGearData();
      this.setInitialized(true);
    } catch (e) {
      window.alert(app.getL10n().t('gearDetail.invalidAccess', { id, error: e }));
    }
  }

  /**
   * 화면에 다시 돌아왔을 때 **전체를 다시 읽는다**(GD-9/GD-10).
   *
   * 사용 여부 기록(`/useless/{id}`)·배낭 편집·리뷰 작성 등에서 돌아오면 장비 문서
   * (`used`/`useless`/`bags`)도, 함께한 여행 목록도, 리뷰도 바뀌어 있을 수 있다.
   * 무엇이 바뀌었는지 화면이 알 방법이 없어 통째로 다시 읽는다.
   *
   * **`initialize()`를 다시 부르지 않는다** — `initialized`가 false로 내려가면 래퍼가
   * 잠깐 아무것도 안 그려 화면이 깜빡인다. 읽는 내용은 같고 그 플래그만 건드리지 않는다.
   *
   * 첫 진입에서는 `initialize()`가 이미 읽으므로 아무것도 하지 않는다(아래 초기화 가드).
   */
  public async reload() {
    if (!this.isInitialized() || !this.id) {
      return;
    }

    try {
      await this.getGearData();
    } catch (e) {
      // 조용히 실패한다 — 이미 그려진 값이 있으므로 화면을 비우는 것보다 낫다.
      console.error('장비 상세 갱신 실패:', e); // l10n-ignore: 개발자 로그
    }
  }

  private async getGearData() {
    const gear = await this.gearStore.getGear(this.id);
    this.setGear(gear);

    if (gear) {
      void this.loadReviewContent(gear);
    }

    this.setBags(await this.bagStore.getBags(this.getGear()?.getBags() ?? []));
    await this.fetchReplies();
    await this.fetchReviewSummary();

    // 외부 링크는 카탈로그 장비(isCustom === false)에서만 읽는다(GD-5).
    // 커스텀 장비는 카탈로그 문서가 없어 자연히 미노출된다.
    if (gear && !gear.getIsCustom()) {
      this.setExternalLinks(await this.gearStore.getExternalLinks(this.id));

      // 아직 수집 전이면 지금 한 번 가져온다(GD-5a). 화면을 막지 않는다.
      void this.loadProductImage();
    } else {
      this.setExternalLinks(null);
    }
  }

  // 외부 후기(GD-6). Firestore 공유 캐시(DM-19)를 먼저 표시하고,
  // 7일이 지났거나 캐시가 없거나 queryVersion이 현재보다 낮으면 유튜브를 재조회해 최신화한다.
  // 재조회 실패 시 기존 캐시를 그대로 유지하고(가용성 우선), 캐시도 갱신하지 않는다.
  //
  // 언어는 시작할 때 한 번 읽어 끝까지 쓴다 — 도중에 앱 언어가 바뀌어도 결과는 그 언어의 캐시 문서에만
  // 저장되고 화면에는 실리지 않는다. 바뀐 언어의 조회는 화면 복귀 때 `reload()`가 시작한다.
  private async loadReviewContent(gear: Gear) {
    const language = getAppLanguage();
    const cacheId = getGearReviewCacheId(gear.getId(), language);

    if (this.loadingVideosKey === cacheId) {
      return;
    }

    const requestId = this.startVideosRequest(cacheId);

    try {
      const cached = await this.gearStore.getReviewCache(cacheId).catch(e => {
        console.error('장비 후기 캐시 조회 실패:', e); // l10n-ignore: 개발자 로그

        return null;
      });

      // 옛 규칙으로 담긴 캐시는 이미 부적합으로 판정된 결과라 표시하지 않고 재조회한다(DM-19).
      const usableCache = getUsableReviewCache(cached);

      if (usableCache) {
        this.setVideos(requestId, cacheId, usableCache.videos ?? []);
      }

      // 그 사이 다른 언어·장비로 옮겨갔으면 볼 사람이 없는 조회에 유튜브 쿼터를 쓰지 않는다.
      if (
        isFreshReviewCache(usableCache) ||
        this.videosRequestId !== requestId
      ) {
        return;
      }

      const { videoQuery, requiredTokens } = this.buildReviewQuery(
        gear,
        language
      );
      const videos = await reviewSearchService.getVideoReviews({
        query: videoQuery,
        requiredTokens,
        language,
      });

      // null = 조회 실패 → 같은 규칙으로 담긴 캐시를 그대로 두고, 공유 캐시도 갱신하지 않는다(DM-19).
      if (videos === null) {
        return;
      }

      this.setVideos(requestId, cacheId, videos);

      await this.gearStore
        .saveReviewCache(cacheId, toReviewCache(videos))
        .catch(e => {
          console.error('장비 후기 캐시 저장 실패:', e); // l10n-ignore: 개발자 로그
        });
    } catch (e) {
      console.error('장비 후기 조회 실패:', e); // l10n-ignore: 개발자 로그
    } finally {
      this.finishVideosRequest(requestId);
    }
  }

  private buildReviewQuery(gear: Gear, language: AppLanguage) {
    return buildGearReviewQuery(
      {
        name: gear.getName(),
        nameKorean: gear.getNameKorean(),
        nameJapanese: gear.getNameJapanese(),
        company: gear.getCompany(),
        companyKorean: gear.getCompanyKorean(),
      },
      language
    );
  }

  private startVideosRequest(cacheId: string): number {
    this.loadingVideosKey = cacheId;
    this.videosRequestId += 1;

    return this.videosRequestId;
  }

  private finishVideosRequest(requestId: number) {
    if (this.videosRequestId === requestId) {
      this.loadingVideosKey = '';
    }
  }

  // 마지막으로 시작한 조회의 결과만 받는다.
  private setVideos(requestId: number, key: string, value: VideoReview[]) {
    if (this.videosRequestId !== requestId) {
      return;
    }

    this.videos = value;
    this.videosKey = key;
  }

  // 언어가 바뀌면 새 결과가 올 때까지 이전 언어의 영상을 감춘다.
  public getExternalVideos(): VideoReview[] {
    const gear = this.gear;

    if (
      !gear ||
      this.videosKey !== getGearReviewCacheId(gear.getId(), getAppLanguage())
    ) {
      return [];
    }

    return this.videos;
  }

  // `Google에서 후기 더 보기` 링크(GD-6). 이름·브랜드가 모두 비어 검색어를 만들 수 없으면 null.
  public getGoogleReviewUrl(): string | null {
    const gear = this.gear;

    if (!gear) {
      return null;
    }

    const language = getAppLanguage();
    const { webQuery } = this.buildReviewQuery(gear, language);

    return buildGoogleReviewUrl(webQuery, language);
  }

  // 구글 후기 행 탭(GD-6): 외부 브라우저로 구글 검색을 연다. 실패는 조용히 무시.
  public async openGoogleReviews() {
    const url = this.getGoogleReviewUrl();

    if (!url) {
      return;
    }

    app.getAnalyticsManager()?.logClick('gear_review', { source: 'google' });

    try {
      await Linking.openURL(url);
    } catch {
      // 외부 브라우저 열기 실패는 조용히 무시
    }
  }

  // 외부 후기 영상 탭(GD-6): 유튜브 영상을 연다. 실패는 조용히 무시.
  public async openExternalVideo(video: VideoReview) {
    app.getAnalyticsManager()?.logClick('gear_review', { source: 'youtube' });

    try {
      await Linking.openURL(`https://www.youtube.com/watch?v=${video.videoId}`);
    } catch {
      // 외부 앱/브라우저 열기 실패는 조용히 무시
    }
  }

  public getCoupangUrl() {
    return this.externalLinks?.coupangUrl;
  }

  private setExternalLinks(value: GearExternalLinks | null) {
    this.externalLinks = value;
    // 화면에 돌아올 때마다 실패한 이미지를 한 번 더 그려 본다.
    this.failedImageUrls.clear();
  }

  /**
   * 지금 앱 언어로 보여 줄 공식 링크(GD-5b). 언어가 바뀌면 링크와 이미지가 함께 바뀐다.
   * 커스텀 장비이거나 보여 줄 링크가 없으면 undefined.
   */
  public getOfficialLink(): OfficialLink | undefined {
    const links = this.externalLinks;

    if (!links) {
      return undefined;
    }

    return selectOfficialLink({
      language: getAppLanguage(),
      company: links.company,
      productUrl: links.productUrl,
      productImageUrl: links.productImageUrl,
      officialLinks: links.officialLinks,
    });
  }

  /**
   * 지금 링크의 미리보기 이미지를 처음 한 번 수집한다(GD-5a). 실패는 조용히 넘긴다.
   *
   * 결과를 링크 주소에 묶어 둔다 — 수집 중에 언어나 장비가 바뀌어도 다른 링크에 붙지 않는다.
   */
  public async loadProductImage() {
    const link = this.getOfficialLink();

    if (
      !link ||
      link.kind === OfficialLinkKind.BrandHome ||
      link.imageUrl ||
      this.loadedImages.has(link.url) ||
      this.loadingImageUrls.has(link.url)
    ) {
      return;
    }

    this.setProductImageLoading(link.url, true);

    try {
      const imageUrl = await app.getGearPreviewStore()?.load(this.id, link);

      if (imageUrl) {
        this.setLoadedImage(link.url, imageUrl);
      }
    } finally {
      this.setProductImageLoading(link.url, false);
    }
  }

  private setLoadedImage(linkUrl: string, imageUrl: string) {
    this.loadedImages.set(linkUrl, imageUrl);
  }

  private setProductImageLoading(linkUrl: string, isLoading: boolean) {
    if (isLoading) {
      this.loadingImageUrls.add(linkUrl);
    } else {
      this.loadingImageUrls.delete(linkUrl);
    }
  }

  /** 지금 링크의 og를 수집 중인지 — 카드가 스켈레톤을 그릴 구간(GD-5a). */
  public getIsProductImageLoading() {
    const link = this.getOfficialLink();

    return link ? this.loadingImageUrls.has(link.url) : false;
  }

  /** 카드에 그릴 이미지. 없거나 로드에 실패했으면 undefined — 카드는 아이콘으로 떨어진다. */
  public getProductImageUrl() {
    const link = this.getOfficialLink();

    if (
      !link ||
      this.failedImageUrls.has(link.url) ||
      !app.getGearPreviewStore()?.isHostAllowed(link.url)
    ) {
      return undefined;
    }

    return link.imageUrl ?? this.loadedImages.get(link.url);
  }

  /** 이미지 로드 실패(404·Referer 차단 등)를 그 링크에 기록한다. */
  public markProductImageFailed(linkUrl: string) {
    this.failedImageUrls.add(linkUrl);
  }

  /**
   * 지금 보여 주는 공식 링크(GD-5b)를 **인앱 브라우저**로 연다(GD-5).
   *
   * 쿠팡(`openCoupangUrl`)과 달리 `Linking`을 쓰지 않는다 — 제품 정보를 확인하고
   * 돌아오는 동선이라 앱을 떠날 이유가 없다. 실패는 조용히 무시한다.
   */
  public async openProductUrl() {
    const url = this.getOfficialLink()?.url;

    if (!url) {
      return;
    }

    app.getAnalyticsManager()?.logClick('gear_purchase', { source: 'brand' });

    try {
      await openBrowserAsync(url, {
        toolbarColor: Color.background,
        controlsColor: Color.textPrimary,
        dismissButtonStyle: 'close',
      });
    } catch {
      // 인앱 브라우저 열기 실패는 조용히 무시
    }
  }

  /**
   * 쿠팡 파트너스 링크를 연다(GD-5).
   *
   * 브랜드 링크와 달리 인앱 브라우저로 감싸지 않는다 — 파트너스 링크는 유니버설
   * 링크라 쿠팡 앱이 깔려 있으면 앱으로 넘어가는데, 인앱 브라우저는 그 전환을
   * 막아 수수료 귀속에 불리하다.
   */
  public async openCoupangUrl() {
    const url = this.getCoupangUrl();

    if (!url) {
      return;
    }

    app.getAnalyticsManager()?.logClick('gear_purchase', { source: 'coupang' });

    try {
      await Linking.openURL(url);
    } catch {
      // 링크 열기 실패는 조용히 무시
    }
  }

  // 공유(GD-7): 장비 웹 랜딩 URL을 OS 공유 시트로 내보낸다(카탈로그 장비만).
  // 랜딩(WEB_BASE_URL/gear-share/{id})에서 앱으로 딥링크(lessismoreapp://gear-detail/{id})된다.
  public async share() {
    const gear = this.getGear();

    if (!gear || gear.getIsCustom()) {
      return;
    }

    app.getAnalyticsManager()?.logClick('gear_share');

    const url = getGearShareUrl(gear.getId());

    try {
      // URL만 공유 — 텍스트를 붙이면 '복사' 시 링크로 동작하지 않는다(CS-7과 동일).
      await Share.share({ message: url });
    } catch {
      // 공유 시트 취소·실패는 조용히 무시
    }
  }

  public edit() {
    if (this.getGear()) {
      this.router.push(`/gear-edit/${this.getGear()?.getId()}`);
    }
  }

  public async delete(gear: Gear) {
    this.alertManager.show({
      message: app.getL10n().t('gearEdit.deleteConfirm', { name: gear.getDisplayName() }),
      confirmText: app.getL10n().t('gearEdit.deleteAction'),
      onConfirm: async () => {
        await this.deleteGear(gear);
      },
    });
  }

  private async deleteGear(gear: Gear) {
    await this.dispatcher.remove(gear);
    this.toastManager.show({ message: app.getL10n().t('gearEdit.deleted') });
    this.close();
  }

  private setGear(gear: Gear | null) {
    this.gear = gear;
  }

  public getGear() {
    return this.gear;
  }

  private setBags(value: BagItem[]) {
    this.bags = value;
  }

  // GD-9: 담김/사용/사용 안함/미기록 지표. 미기록은 음수 방지(max 0) — 3-상태 원칙상 '사용 안함'에 합산하지 않는다.
  // 기준은 gear.bags 배열이 아니라 **실제 로드된 배낭 목록** — 삭제 잔여 id가 남아 있어도
  // 타임라인 행 수·"함께한 여행 N회" 헤더와 수치가 항상 일치한다.
  public getUsageStats(): GearUsageStats {
    const gear = this.getGear();

    if (!gear) {
      return { bagCount: 0, usedCount: 0, uselessCount: 0, unrecordedCount: 0 };
    }

    const loadedBags = this.bags;
    const bagCount = loadedBags.length;
    const usedCount = loadedBags.filter(bag =>
      gear.hasUsed(bag.getID())
    ).length;
    const uselessCount = loadedBags.filter(bag =>
      gear.hasUseless(bag.getID())
    ).length;

    return {
      bagCount,
      usedCount,
      uselessCount,
      unrecordedCount: Math.max(0, bagCount - usedCount - uselessCount),
    };
  }

  // GD-10: 여행 타임라인 — startDate 내림차순, 날짜 없는 배낭은 뒤로, 동순위는 editDate 내림차순.
  public getTripRecords(): GearTripRecord[] {
    const gear = this.getGear();

    if (!gear) {
      return [];
    }

    const sorted = [...this.bags].sort((a, b) => {
      const aStart = a.getStartDateValue();
      const bStart = b.getStartDateValue();

      if (aStart !== null && bStart !== null && aStart !== bStart) {
        return bStart - aStart;
      }

      if (aStart === null && bStart !== null) {
        return 1;
      }

      if (aStart !== null && bStart === null) {
        return -1;
      }

      return b.getEditDateValue() - a.getEditDateValue();
    });

    return sorted.map(bag => {
      const bagId = bag.getID();
      const status = gear.hasUsed(bagId)
        ? GearUsageStatus.Used
        : gear.hasUseless(bagId)
          ? GearUsageStatus.Useless
          : GearUsageStatus.Unrecorded;

      return {
        bag,
        status,
      };
    });
  }

  // GD-11: 사용한 여행의 운동 기록 합산. 대상이 하나도 없으면 null(섹션 미렌더).
  public getActivityTotals(): GearActivityTotals | null {
    const gear = this.getGear();

    if (!gear) {
      return null;
    }

    const activities = this.bags
      .filter(bag => gear.hasUsed(bag.getID()))
      .map(bag => bag.getActivity())
      .filter((activity): activity is BagActivitySummary => activity !== null);

    if (activities.length === 0) {
      return null;
    }

    const sumOptional = (values: (number | undefined)[]): number | null => {
      const present = values.filter((value): value is number => value != null);

      if (present.length === 0) {
        return null;
      }

      return present.reduce((acc, value) => acc + value, 0);
    };

    return {
      // 타입상 필수 필드지만 Firestore 실데이터 결손(NaN 노출)을 방어한다.
      distanceM: activities.reduce(
        (acc, activity) => acc + (activity.distance ?? 0),
        0
      ),
      durationSec: activities.reduce(
        (acc, activity) => acc + (activity.duration ?? 0),
        0
      ),
      elevationGainM: sumOptional(
        activities.map(activity => activity.elevationGain)
      ),
      activeEnergyKcal: sumOptional(
        activities.map(activity => activity.activeEnergy)
      ),
    };
  }

  // GD-12: 기록된 여행 3회 이상 + 기록 기준 최근 3회 모두 '사용 안함'이면 덜어내기 시그널.
  // 최근 판정은 startDate 내림차순, 날짜 없으면 editDate로 대체한다.
  public getDeclutterSignal(): GearDeclutterSignal | null {
    const gear = this.getGear();

    if (!gear) {
      return null;
    }

    const recorded = this.bags.filter(
      bag => gear.hasUsed(bag.getID()) || gear.hasUseless(bag.getID())
    );

    if (recorded.length < DECLUTTER_RECENT_TRIP_COUNT) {
      return null;
    }

    const recentBags = [...recorded]
      .sort((a, b) => {
        const aKey = a.getStartDateValue() ?? a.getEditDateValue();
        const bKey = b.getStartDateValue() ?? b.getEditDateValue();

        return bKey - aKey;
      })
      .slice(0, DECLUTTER_RECENT_TRIP_COUNT);
    const isAllUseless = recentBags.every(bag => gear.hasUseless(bag.getID()));

    if (!isAllUseless) {
      return null;
    }

    const weight = Number(gear.getWeight());

    return {
      weightG: Number.isFinite(weight) && weight > 0 ? weight : null,
    };
  }

  private setInitialized(initialized: boolean) {
    this.initialized = initialized;
  }

  public isInitialized() {
    return this.initialized;
  }

  public close() {
    // 공유 딥링크로 상세가 첫 화면으로 열리면 돌아갈 화면이 없어 back()이 실패한다
    // ('GO_BACK not handled'). 이 경우 창고(홈) 탭으로 보낸다.
    if (this.router.canGoBack()) {
      this.router.back();
    } else {
      this.router.replace('/');
    }
  }

  private setId(id: string) {
    this.id = id;
  }

  public goToBag(bag: BagItem) {
    this.router.push(`/bag/${bag.getID()}`);
  }

  public async fetchReplies() {
    try {
      const blockedUserStore = app.getBlockedUserStore();
      const data = await this.replyStore.getLatestComment(
        this.id,
        authorId => blockedUserStore?.isBlocked(authorId) ?? false
      );

      if (data) {
        this.setReplies([
          ReplyItem.new(
            data.id,
            data.content,
            dayjs(data.createdAt),
            data.authorId
          ),
        ]);
      }
    } catch (error) {
      console.error(error);
    }
  }

  // 리뷰 별점 요약(RP-6): 평균 별점·별점 리뷰 수를 로드한다.
  // 실패 시 조용히 삼키고 0을 유지한다(가용성 우선).
  private async fetchReviewSummary() {
    try {
      const summary = await this.replyStore.getGearCommentSummary(this.id);

      if (summary) {
        this.setReviewRatingSummary(summary.ratingAvg, summary.ratingCount);
      } else {
        this.setReviewRatingSummary(0, 0);
      }
    } catch (error) {
      console.error(error);
    }
  }

  private setReviewRatingSummary(avg: number, count: number) {
    this.reviewRatingAvg = avg;
    this.reviewRatingCount = count;
  }

  public getReviewRatingAvg() {
    return this.reviewRatingAvg;
  }

  public getReviewRatingCount() {
    return this.reviewRatingCount;
  }

  private setReplies(value: ReplyItem[]) {
    this.replies = value;
  }

  // 차단한 사람(CM-17)의 리뷰는 미리보기에서도 뺀다.
  public getReplies() {
    return this.visibleReplies;
  }

  private get visibleReplies() {
    return (
      app.getBlockedUserStore()?.filterVisible(this.replies, reply =>
        reply.getAuthorId()
      ) ?? this.replies
    );
  }

  public hasReplies() {
    return this.getReplies().length > 0;
  }

  public replyCount() {
    return this.replies.length;
  }

  public getId() {
    return this.id;
  }

  public goToReply() {
    if (this.firebase.isLoggedIn()) {
      this.router.push(`/reply/${this.getId()}`);
    } else {
      this.logInAlertManager.show();
    }
  }

  public async addToWarehouse(gear: Gear): Promise<boolean> {
    if (!this.firebase.isLoggedIn()) {
      this.logInAlertManager.show();
      return false;
    }

    if (!(await this.registerToWarehouse(gear))) {
      return false;
    }

    await this.warehouseOrder.saveLastOrderOption();
    await this.bagDetailOrder.saveLastOrderOption();
    this.toastManager.show({ message: app.getL10n().t('gearDetail.added') });
    this.setShowAddToBagModal(true);

    await this.initialize(this.getId());

    return true;
  }

  // 저장하지 못했으면 알리고 false를 돌려준다(SR-3).
  private async registerToWarehouse(gear: Gear): Promise<boolean> {
    try {
      await this.searchDispatcher.registerConfirmed(gear);

      return true;
    } catch (error) {
      console.error('Error in WarehouseDetail.registerToWarehouse:', error);
      this.toastManager.show({ message: app.getL10n().t('search.addFailed') });

      return false;
    }
  }

  // GE-8: 배낭 장비 추가 컨텍스트. 창고에 없으면 등록 후 그 배낭에 바로 담고, 담으면 검색으로 돌아간다.
  public setBagContext(bagId: string) {
    this.bagContextId = bagId;
  }

  public isBagContext() {
    return this.bagContextId !== null;
  }

  public setGearAddFlow(isGearAddFlow: boolean) {
    this.gearAddFlow = isGearAddFlow;
  }

  // 장비 추가 검색(/search)에서 연 상세인지 — 창고 담기·배낭 담기 모두.
  public isGearAddFlow() {
    return this.gearAddFlow || this.isBagContext();
  }

  // AD-1: 광고는 카탈로그 장비를 둘러볼 때만 둔다 — 내 창고 장비(내 정보)·커스텀 장비와 담기 흐름(도구)에는
  // 없다. 보는 중에 창고에 담으면 `isAdded`가 바뀌어 광고를 해제하고 자리를 접는다.
  public shouldShowAd() {
    const gear = this.gear;

    if (!gear) {
      return false;
    }

    return !gear.isAdded() && !gear.getIsCustom() && !this.isGearAddFlow();
  }

  public isInBagContextBag() {
    return (
      this.bagContextId !== null &&
      (this.getGear()?.getBags().includes(this.bagContextId) ?? false)
    );
  }

  public async addToBag(gear: Gear): Promise<boolean> {
    if (!this.firebase.isLoggedIn()) {
      this.logInAlertManager.show();
      return false;
    }

    const bagId = this.bagContextId;

    if (bagId === null) {
      return this.addToWarehouse(gear);
    }

    // 창고에 없으면 먼저 등록한다(이미 보유면 재등록하지 않아 gear-rank 중복 집계를 피한다).
    if (!gear.isAdded()) {
      if (!(await this.registerToWarehouse(gear))) {
        return false;
      }

      await this.warehouseOrder.saveLastOrderOption();
      await this.bagDetailOrder.saveLastOrderOption();
    }

    if (gear.getBags().includes(bagId)) {
      this.toastManager.show({ message: app.getL10n().t('gearDetail.alreadyInBag') });
      this.router.back();

      return true;
    }

    try {
      await this.bagStore.addGear(bagId, gear);
    } catch {
      this.toastManager.show({
        message: app.getL10n().t('gearEdit.bagAddFailed'),
      });

      return false;
    }

    this.toastManager.show({ message: app.getL10n().t('gearDetail.addedToBag') });
    this.router.back();

    return true;
  }

  private setShowAddToBagModal(value: boolean) {
    this.showAddToBagModal = value;
  }

  public shouldShowAddToBagModal() {
    return this.showAddToBagModal;
  }

  public async closeAddToBagModal() {
    this.setShowAddToBagModal(false);
    await this.initialize(this.getId());
  }
}

export default WarehouseDetail;
