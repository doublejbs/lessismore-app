import { makeAutoObservable } from 'mobx';
import app from '@/model/app/App';
import { BLOCKED_AUTO_PAGE_LIMIT } from '@/model/block/BlockLimits';
import { watchBlockedEmptyList } from '@/model/block/BlockedAutoPaging';
import CommunityComment from '@/model/community/CommunityComment';
import CommunityCommentDeletedReason from '@/model/community/CommunityCommentDeletedReason';
import CommunityContentStatus from '@/model/community/CommunityContentStatus';
import {
  CommunityCommentData,
  CommunityReplyTarget,
} from '@/model/community/CommunityData';
import { COMMUNITY_COMMENT_MAX_LENGTH } from '@/model/community/CommunityLimits';
import CommunityReportReason from '@/model/community/CommunityReportReason';
import CommunityReportTargetType from '@/model/community/CommunityReportTargetType';
import {
  filterVisibleComments,
  sortCommentThread,
} from '@/model/community/CommentThreadOrder';
import { CommentThread } from '@/model/community-detail/CommentThread';
import { reportContent } from '@/model/report/ContentReportFlow';
import type { PublicTripCursor } from '@/model/store/TripExchangeStore';
import TripExchangeDispatcher from './TripExchangeDispatcher';

/**
 * 여행 상세의 질문·댓글(TX-13). 문법·제약은 커뮤니티 댓글(CM-7)과 같다 — 1~1,000자, 답글 한 단계,
 * 오래된 순 20개씩, 수정 없음(v1). 입력부는 평소 닫혀 있고 `질문 남기기` 행·`답글 달기`로 연다 —
 * 열린 동안 상세는 하단 주 액션(복사)을 숨긴다(화면당 주 액션 하나).
 */
class TripExchangeComments implements CommentThread {
  private ownerId = '';
  // 사본의 `commentCount`(함수가 센다) + 이 화면에서 쓰고 지운 만큼.
  private baseCount = 0;
  private countDelta = 0;
  private comments: CommunityComment[] = [];
  private cursor: PublicTripCursor | null = null;
  private moreComments = false;
  private initialized = false;
  private loadingComments = false;
  private loadFailed = false;
  private replyTarget: CommunityReplyTarget | null = null;
  private draft = '';
  private submitting = false;
  private composerOpen = false;
  // 입력부가 이미 열린 채 `답글 달기`를 누르면 입력란에 다시 포커스를 준다.
  private focusToken = 0;

  public static from(dispatcher: TripExchangeDispatcher, bagId: string) {
    return new TripExchangeComments(dispatcher, bagId);
  }

  private constructor(
    private readonly dispatcher: TripExchangeDispatcher,
    private readonly bagId: string
  ) {
    makeAutoObservable<TripExchangeComments, 'dispatcher'>(this, {
      dispatcher: false,
    });
  }

  // 사본을 읽은 뒤 1회 — 주인 uid(작성자 표시·`is_owner`)와 서버 댓글 수를 받는다.
  public async initialize(ownerId: string, commentCount: number) {
    this.setOwnerId(ownerId);
    this.setBaseCount(commentCount);
    this.setCountDelta(0);
    this.setComments([]);
    this.setCursor(null);
    this.setHasMore(true);
    await this.loadNextPage(0);
    this.setInitialized(true);
  }

  public async retry() {
    this.setHasMore(true);
    await this.loadNextPage(0);
  }

  public async loadMore() {
    await this.loadNextPage(0);
  }

  // CM-17: 보이는 댓글이 차단 필터로 0이 되면 다음 페이지를 받는다. 돌려주는 함수로 멈춘다.
  public watchBlockedEmpty() {
    return watchBlockedEmptyList({
      shouldLoad: () =>
        this.getComments().length === 0 &&
        this.comments.length > 0 &&
        this.moreComments &&
        !this.loadingComments,
      shouldReset: () => this.getComments().length > 0 || this.comments.length === 0,
      load: () => {
        void this.loadNextPage(BLOCKED_AUTO_PAGE_LIMIT);
      },
    });
  }

  public isInitialized() {
    return this.initialized;
  }

  public isLoadingComments() {
    return this.loadingComments;
  }

  public isLoadFailed() {
    return this.loadFailed;
  }

  public hasMoreComments() {
    return this.moreComments;
  }

  // 화면에 그릴 댓글 — 커뮤니티와 같은 정렬·차단·자리표시 규칙(CommentThreadOrder).
  public getComments() {
    return filterVisibleComments(this.comments, uid => this.dispatcher.isBlocked(uid));
  }

  /**
   * `질문·댓글 {n}`의 n. 서버 값에 이 화면의 증감을 더하되, 함수가 아직 세지 않은 동안에도
   * 읽어 온 댓글보다 작게 보이지 않게 한다.
   */
  public getCount() {
    const loadedCount = this.comments.filter(
      comment => !comment.isDeletedPlaceholder()
    ).length;

    return Math.max(0, this.baseCount + this.countDelta, loadedCount);
  }

  public getOwnerId() {
    return this.ownerId;
  }

  public getPostId() {
    return this.bagId;
  }

  public isComposerOpen() {
    return this.composerOpen;
  }

  public getFocusToken() {
    return this.focusToken;
  }

  // `질문 남기기` 행 — 비로그인이면 로그인 모달(TX-13).
  public openComposer() {
    if (!this.requireLogin()) {
      return;
    }

    this.setComposerOpen(true);
    this.setFocusToken(this.focusToken + 1);
  }

  // 키보드를 내렸는데 쓴 것이 없으면 입력부를 닫고 주 액션을 되돌린다.
  public closeComposerIfEmpty() {
    if (this.draft.trim() || this.submitting) {
      return;
    }

    this.closeComposer();
  }

  public closeComposer() {
    this.setComposerOpen(false);
    this.setReplyTarget(null);
  }

  public startReply(comment: CommunityComment) {
    if (comment.isDeletedPlaceholder() || !this.requireLogin()) {
      return;
    }

    this.setReplyTarget({
      parentId: comment.getParentId() ?? comment.getId(),
      mentionedUserId: comment.getAuthorId(),
      mentionedUserName: comment.getAuthorName(),
    });
    this.setComposerOpen(true);
    this.setFocusToken(this.focusToken + 1);
  }

  public cancelReply() {
    this.setReplyTarget(null);
  }

  public getReplyTarget() {
    return this.replyTarget;
  }

  // 수정은 두지 않는다(TX-13 v1) — 행에서 `수정`을 숨기고 계약만 채운다.
  public startEdit() {}

  public cancelEdit() {}

  public isEditingComment() {
    return false;
  }

  public getDraft() {
    return this.draft;
  }

  public setDraft(value: string) {
    this.draft = value;
  }

  public isSubmittingComment() {
    return this.submitting;
  }

  public async submitComment() {
    if (!this.requireLogin()) {
      return;
    }

    const body = this.draft.trim();

    if (!body || body.length > COMMUNITY_COMMENT_MAX_LENGTH || this.submitting) {
      return;
    }

    const replyTarget = this.replyTarget;

    this.setSubmitting(true);

    try {
      const { commentId, parentId } = await this.dispatcher.createComment(
        this.bagId,
        body,
        replyTarget
      );
      const now = new Date();
      const commentData: CommunityCommentData = {
        id: commentId,
        status: CommunityContentStatus.Published,
        authorId: this.dispatcher.getUserId(),
        authorName: this.dispatcher.getNickname(),
        body,
        createdAt: now,
        updatedAt: now,
        ...(parentId && replyTarget
          ? {
              parentId,
              mentionedUserId: replyTarget.mentionedUserId,
              mentionedUserName: replyTarget.mentionedUserName,
            }
          : {}),
      };

      this.setComments(
        sortCommentThread([...this.comments, CommunityComment.from(commentData)])
      );
      this.setCountDelta(this.countDelta + 1);
      this.setDraft('');
      this.closeComposer();
      app.getAnalyticsManager()?.logEvent('trip_exchange_comment_create', {
        is_reply: Boolean(parentId),
        is_owner: this.dispatcher.getUserId() === this.ownerId,
      });
    } catch (error) {
      console.warn('여행 질문·댓글 작성 실패:', error); // l10n-ignore: 개발자 로그
      this.showToast('tripExchange.comment.failed');
    } finally {
      this.setSubmitting(false);
    }
  }

  // 본인 댓글 삭제 — 확인 알럿 뒤 자리표시로 바꾼다(답글이 없으면 목록에서 빠진다).
  public deleteComment(commentId: string) {
    if (!this.requireLogin()) {
      return;
    }

    const l10n = app.getL10n();

    app.getAlertManager()?.show({
      message: l10n.t('community.comment.deleteConfirm'),
      confirmText: l10n.t('common.delete'),
      onConfirm: async () => {
        try {
          await this.dispatcher.deleteComment(this.bagId, commentId);
          this.replaceWithPlaceholder(commentId);
          this.setCountDelta(this.countDelta - 1);
        } catch (error) {
          console.warn('여행 질문·댓글 삭제 실패:', error); // l10n-ignore: 개발자 로그
          this.showToast('tripExchange.comment.failed');
        }
      },
    });
  }

  // 남의 댓글 `신고`(CM-10, 대상 유형 `trip_comment`) — 배낭 id·댓글 id를 함께 남긴다.
  public async report(commentId: string, targetAuthorId: string, reason: CommunityReportReason) {
    await reportContent({
      targetType: CommunityReportTargetType.TripComment,
      postId: this.bagId,
      commentId,
      targetAuthorId,
      reason,
    });
  }

  private replaceWithPlaceholder(commentId: string) {
    const target = this.comments.find(comment => comment.getId() === commentId);

    if (!target) {
      return;
    }

    const parentId = target.getParentId();
    const placeholderData: CommunityCommentData = {
      id: target.getId(),
      status: CommunityContentStatus.Deleted,
      deletedReason: CommunityCommentDeletedReason.Author,
      authorId: target.getAuthorId(),
      authorName: '',
      body: '',
      createdAt: target.getCreatedAt(),
      updatedAt: new Date(),
      ...(parentId ? { parentId } : {}),
    };

    this.setComments(
      sortCommentThread(
        this.comments.map(comment =>
          comment.getId() === commentId ? CommunityComment.from(placeholderData) : comment
        )
      )
    );
  }

  private async loadNextPage(autoDepth: number) {
    if (this.loadingComments || !this.moreComments) {
      return;
    }

    this.setLoadingComments(true);
    this.setLoadFailed(false);

    let pageComments: CommunityComment[] = [];

    try {
      const page = await this.dispatcher.getCommentsPage(this.bagId, this.cursor);

      // 이 화면에서 먼저 붙인 새 댓글이 다음 페이지로 다시 올 수 있다 — id로 한 번만 둔다.
      const knownIds = new Set(this.comments.map(comment => comment.getId()));

      pageComments = page.comments;
      this.setComments(
        sortCommentThread([
          ...this.comments,
          ...page.comments.filter(comment => !knownIds.has(comment.getId())),
        ])
      );
      this.setCursor(page.cursor);
      this.setHasMore(page.hasMore);
    } catch (error) {
      console.warn('여행 질문·댓글 조회 실패:', error); // l10n-ignore: 개발자 로그
      this.setLoadFailed(true);
    } finally {
      this.setLoadingComments(false);
    }

    await this.loadMoreIfAllBlocked(pageComments, autoDepth);
  }

  // CM-17: 받은 한 페이지가 전부 차단한 사람 것이면 다음 페이지를 이어 받는다(최대 `BLOCKED_AUTO_PAGE_LIMIT`번).
  private async loadMoreIfAllBlocked(pageComments: CommunityComment[], autoDepth: number) {
    if (
      pageComments.length === 0 ||
      !this.moreComments ||
      autoDepth >= BLOCKED_AUTO_PAGE_LIMIT ||
      !pageComments.every(comment => this.dispatcher.isBlocked(comment.getAuthorId()))
    ) {
      return;
    }

    await this.loadNextPage(autoDepth + 1);
  }

  private requireLogin() {
    if (this.dispatcher.isLoggedIn()) {
      return true;
    }

    app.getLogInAlertManager()?.show();

    return false;
  }

  private showToast(key: string) {
    app.getToastManager()?.showSimple(app.getL10n().t(key));
  }

  private setOwnerId(value: string) {
    this.ownerId = value;
  }

  private setBaseCount(value: number) {
    this.baseCount = value;
  }

  private setCountDelta(value: number) {
    this.countDelta = value;
  }

  private setComments(value: CommunityComment[]) {
    this.comments = value;
  }

  private setCursor(value: PublicTripCursor | null) {
    this.cursor = value;
  }

  private setHasMore(value: boolean) {
    this.moreComments = value;
  }

  private setInitialized(value: boolean) {
    this.initialized = value;
  }

  private setLoadingComments(value: boolean) {
    this.loadingComments = value;
  }

  private setLoadFailed(value: boolean) {
    this.loadFailed = value;
  }

  private setReplyTarget(value: CommunityReplyTarget | null) {
    this.replyTarget = value;
  }

  private setSubmitting(value: boolean) {
    this.submitting = value;
  }

  private setComposerOpen(value: boolean) {
    this.composerOpen = value;
  }

  private setFocusToken(value: number) {
    this.focusToken = value;
  }
}

export default TripExchangeComments;
