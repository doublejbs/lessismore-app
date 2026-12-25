import { makeAutoObservable } from 'mobx';
import * as Clipboard from 'expo-clipboard';
import type { ImperativeRouter } from 'expo-router';
import app from '@/model/app/App';
import { getPublicTripUrl } from '@/constants/WebLinks';
import BlockSurface from '@/model/block/BlockSurface';
import { confirmUserBlock } from '@/model/block/UserBlockFlow';
import CommunityReportReason from '@/model/community/CommunityReportReason';
import CommunityReportTargetType from '@/model/community/CommunityReportTargetType';
import { reportContent } from '@/model/report/ContentReportFlow';
import PublicTrip from './PublicTrip';
import TripExchangeComments from './TripExchangeComments';
import TripExchangeCopy, {
  TripExchangeCopyResult,
} from './TripExchangeCopy';
import TripExchangeDetailSource from './TripExchangeDetailSource';
import TripExchangeDispatcher from './TripExchangeDispatcher';

/**
 * 여행 상세(TX-5) — 공개 사본 읽기 전용. 동의·자격·로그인 없이도 열린다(딥링크 포함).
 * 주 액션은 `이 배낭 복사해서 시작하기`(TX-9, 로그인 필요).
 */
class TripExchangeDetail {
  private trip: PublicTrip | null = null;
  private initialized = false;
  // 네트워크 등으로 읽지 못했다 — `더 이상 공유되지 않는` 것과 다르다(다시 시도를 둔다).
  private loadFailed = false;
  // 내 여행을 `공유하지 않기`로 뺐다 — 사본은 함수가 곧 지운다. 이 화면은 바로 닫힌 상태로 둔다.
  private excluded = false;
  private excluding = false;
  private copying = false;
  private viewLogged = false;
  // 질문·댓글(TX-13) — 사본을 읽은 뒤 그 주인·댓글 수로 초기화한다.
  private readonly comments: TripExchangeComments;

  public static from(
    dispatcher: TripExchangeDispatcher,
    bagId: string,
    source: TripExchangeDetailSource
  ) {
    return new TripExchangeDetail(dispatcher, bagId, source);
  }

  private constructor(
    private readonly dispatcher: TripExchangeDispatcher,
    private readonly bagId: string,
    private readonly source: TripExchangeDetailSource
  ) {
    this.comments = TripExchangeComments.from(dispatcher, bagId);
    makeAutoObservable<TripExchangeDetail, 'dispatcher' | 'comments'>(this, {
      dispatcher: false,
      comments: false,
    });
  }

  public async initialize() {
    if (!this.viewLogged) {
      this.setViewLogged(true);
      app
        .getAnalyticsManager()
        ?.logEvent('trip_exchange_detail_view', { source: this.source });
    }

    await this.load();
  }

  // 오류 화면의 `다시 시도`.
  public async retry() {
    this.setInitialized(false);
    await this.load();
  }

  public isInitialized() {
    return this.initialized;
  }

  public getComments() {
    return this.comments;
  }

  public getTrip() {
    return this.trip;
  }

  // 사본이 없거나 운영자가 숨겼으면 `더 이상 공유되지 않는 여행이에요`(TX-5). 읽기 실패는 따로 본다.
  public isUnavailable() {
    if (this.loadFailed) {
      return false;
    }

    return this.excluded || !this.trip || this.trip.isHidden();
  }

  public isLoadFailed() {
    return this.loadFailed;
  }

  // 주 액션 `이 배낭 복사해서 시작하기` — 내 여행에는 두지 않는다(TX-5, 내 여행 복사는 BD-8).
  public canCopy() {
    return (
      this.initialized &&
      !this.loadFailed &&
      !this.isUnavailable() &&
      !this.isMine()
    );
  }

  public isMine() {
    const userId = this.dispatcher.getUserId();

    return !!this.trip && !!userId && this.trip.getOwnerId() === userId;
  }

  public isCopying() {
    return this.copying;
  }

  // TX-9 — 비로그인이면 로그인부터. 동의는 필요 없다.
  public async copy(router: ImperativeRouter) {
    const trip = this.trip;
    const l10n = app.getL10n();

    if (!trip || this.copying || this.isMine()) {
      return;
    }

    if (!this.dispatcher.isLoggedIn()) {
      app.getLogInAlertManager()?.show();

      return;
    }

    this.setCopying(true);

    try {
      const result = await TripExchangeCopy.new().copy(trip);

      app.getAnalyticsManager()?.logEvent('trip_exchange_copy', {
        gear_count: trip.getGearCount(),
        added_gear_count: result.addedGearCount,
      });
      app.getToastManager()?.show({ message: this.getCopyDoneMessage(result) });
      router.push(`/bag/${result.bagId}`);
    } catch (error) {
      console.warn('공개 배낭 복사 실패:', error); // l10n-ignore: 개발자 로그
      app.getAlertManager()?.show({
        message: l10n.t('tripExchange.copy.failed'),
        confirmText: l10n.t('common.ok'),
        onConfirm: async () => {},
      });
    } finally {
      this.setCopying(false);
    }
  }

  // 완료 토스트(TX-9) — 일부 장비만 담겼으면 담긴 수를, 창고에 새로 들어간 장비가 있으면 그 수를 알린다.
  private getCopyDoneMessage(result: TripExchangeCopyResult) {
    const l10n = app.getL10n();

    if (result.includedGearCount < result.expectedGearCount) {
      return l10n.t('tripExchange.copy.partial', {
        count: result.includedGearCount,
        total: result.expectedGearCount,
      });
    }

    if (result.addedGearCount > 0) {
      return l10n.t('tripExchange.copy.doneWithGears', {
        count: result.addedGearCount,
      });
    }

    return l10n.t('tripExchange.copy.done');
  }

  // `⋯` → `웹 링크 복사`(TX-5).
  public async copyWebLink() {
    await Clipboard.setStringAsync(getPublicTripUrl(this.bagId));
    app
      .getToastManager()
      ?.showSimple(app.getL10n().t('tripExchange.detail.linkCopied'));
  }

  // `⋯` → `신고`(CM-10 경로, 대상 유형 `trip`). 신고 문서 id의 대상은 배낭 id다.
  public async report(reason: CommunityReportReason) {
    if (!this.trip) {
      return;
    }

    await reportContent({
      targetType: CommunityReportTargetType.Trip,
      postId: this.bagId,
      targetAuthorId: this.trip.getOwnerId(),
      reason,
    });
  }

  // `⋯` → `{닉네임} 차단`(CM-17). 차단하면 상세를 닫는다.
  public block(onBlocked: () => void) {
    if (!this.trip) {
      return;
    }

    confirmUserBlock({
      uid: this.trip.getOwnerId(),
      name: this.trip.getOwnerName(),
      surface: BlockSurface.TripExchange,
      postId: this.bagId,
      onBlocked,
    });
  }

  // 내 여행이면 `⋯` → `공유하지 않기`(TX-5·TX-6) — 이 여행만 뺀다. 함수가 사본을 지운다.
  // 성공하면 화면을 `더 이상 공유되지 않는 여행이에요` 상태로 바꾼다.
  public async excludeMine() {
    const l10n = app.getL10n();

    if (this.excluding) {
      return;
    }

    this.setExcluding(true);

    try {
      await app.getBagStore()!.updateTripExchangeExcluded(this.bagId, true);
      this.setExcluded(true);
      app
        .getToastManager()
        ?.showSimple(l10n.t('tripExchange.exclude.excludedToast'));
    } catch (error) {
      console.warn('둘러보기 공유 빼기 실패:', error); // l10n-ignore: 개발자 로그
      app.getToastManager()?.showSimple(l10n.t('tripExchange.exclude.failed'));
    } finally {
      this.setExcluding(false);
    }
  }

  private async load() {
    this.setLoadFailed(false);

    try {
      this.setTrip(
        this.bagId ? await this.dispatcher.getTrip(this.bagId) : null
      );
    } catch (error) {
      console.warn('공개 배낭 조회 실패:', error); // l10n-ignore: 개발자 로그
      this.setTrip(null);
      this.setLoadFailed(true);
    } finally {
      this.setInitialized(true);
    }

    const trip = this.trip;

    if (trip && !this.isUnavailable()) {
      await this.comments.initialize(trip.getOwnerId(), trip.getCommentCount());
    }
  }

  private setTrip(value: PublicTrip | null) {
    this.trip = value;
  }

  private setInitialized(value: boolean) {
    this.initialized = value;
  }

  private setLoadFailed(value: boolean) {
    this.loadFailed = value;
  }

  private setExcluded(value: boolean) {
    this.excluded = value;
  }

  private setExcluding(value: boolean) {
    this.excluding = value;
  }

  private setCopying(value: boolean) {
    this.copying = value;
  }

  private setViewLogged(value: boolean) {
    this.viewLogged = value;
  }
}

export default TripExchangeDetail;
