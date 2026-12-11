import { makeAutoObservable } from 'mobx';
import { ImperativeRouter } from 'expo-router';
import { QueryDocumentSnapshot } from 'firebase/firestore';
import app from '@/model/app/App';
import CommunityComment from '@/model/community/CommunityComment';
import CommunityCommentDeletedReason from '@/model/community/CommunityCommentDeletedReason';
import CommunityContentStatus from '@/model/community/CommunityContentStatus';
import { CommunityCommentData } from '@/model/community/CommunityData';
import CommunityError from '@/model/community/CommunityError';
import CommunityReportReason from '@/model/community/CommunityReportReason';
import CommunityReportTargetType from '@/model/community/CommunityReportTargetType';
import CommunityValidationError from '@/model/community/CommunityValidationError';
import CommunityPost from '@/model/community/CommunityPost';
import { notifyCommunityPostDeleted } from '@/model/community/CommunityFeedInvalidation';
import { COMMUNITY_COMMENT_MAX_LENGTH } from '@/model/community/CommunityLimits';
import { CampSpot } from '@/model/camp-site/CampSpotTypes';
import { BLOCKED_AUTO_PAGE_LIMIT } from '@/model/block/BlockLimits';
import { watchBlockedEmptyList } from '@/model/block/BlockedAutoPaging';
import CommunityDetailDispatcher from './CommunityDetailDispatcher';

export interface CommunityReplyTarget {
  parentId: string;
  mentionedUserId: string;
  mentionedUserName: string;
}

export interface CommunityReportTarget {
  targetType: CommunityReportTargetType;
  targetAuthorId: string;
  commentId?: string;
}

class CommunityDetail {
  public static from(router: ImperativeRouter, postId: string) {
    return new CommunityDetail(
      router,
      postId,
      new CommunityDetailDispatcher(
        app.getCommunityStore()!,
        app.getCampSpotStore()!
      )
    );
  }

  private post: CommunityPost | null = null;
  private campSpot: CampSpot | null = null;
  private loading = true;
  private notFound = false;
  private error = false;
  private liked = false;
  private isLiking = false;
  private isVoting = false;
  private myVoteOptionIds: string[] = [];
  private comments: CommunityComment[] = [];
  private commentsCursor: QueryDocumentSnapshot | null = null;
  private moreComments = false;
  private loadingComments = false;
  private replyTarget: CommunityReplyTarget | null = null;
  private draft = '';
  private editingCommentId: string | null = null;
  private submittingComment = false;

  private constructor(
    private readonly router: ImperativeRouter,
    private readonly postId: string,
    private readonly dispatcher: CommunityDetailDispatcher
  ) {
    makeAutoObservable(this);
  }

  public async initialize(quiet = false) {
    if (!quiet) {
      this.setLoading(true);
    }

    this.setError(false);
    this.setNotFound(false);
    this.setCampSpot(null);

    try {
      const [postResult, likedResult, myVoteResult, commentsResult] =
        await Promise.allSettled([
          this.dispatcher.getPost(this.postId),
          this.dispatcher.isLiked(this.postId),
          this.dispatcher.getMyVote(this.postId),
          this.dispatcher.getCommentsPage(this.postId, null),
        ]);

      if (postResult.status === 'rejected') {
        if (this.isPermissionDenied(postResult.reason)) {
          this.setPost(null);
          this.setNotFound(true);
          this.setComments([]);

          return;
        }

        throw postResult.reason;
      }

      const post = postResult.value;

      if (!post) {
        this.setPost(null);
        this.setNotFound(true);
        this.setComments([]);

        return;
      }

      if (
        likedResult.status === 'rejected' ||
        myVoteResult.status === 'rejected' ||
        commentsResult.status === 'rejected'
      ) {
        throw new Error('Community detail load failed');
      }

      const campSpotId = post.getBagSnapshot()?.campSpotId;

      if (campSpotId) {
        try {
          this.setCampSpot(await this.dispatcher.getCampSpot(campSpotId));
        } catch {
          this.setCampSpot(null);
        }
      }

      this.setPost(post);
      this.setLiked(likedResult.value);
      this.setMyVoteOptionIds(myVoteResult.value);
      this.setComments(this.sortComments(commentsResult.value.comments));
      this.setCommentsCursor(commentsResult.value.cursor);
      this.setHasMoreComments(commentsResult.value.hasMore);
      this.setNotFound(false);
      void this.loadMoreIfAllBlocked(commentsResult.value.comments, 0);
    } catch {
      this.setError(true);
      this.showToast('community.detail.failed');
    } finally {
      if (!quiet) {
        this.setLoading(false);
      }
    }
  }

  public async refresh() {
    await this.initialize(this.post !== null);
  }

  public async toggleLike() {
    if (!this.requireLogin()) {
      return;
    }

    if (!this.post || this.isLiking) {
      return;
    }

    this.setIsLiking(true);
    const previous = this.liked;
    const optimistic = !previous;
    this.setLiked(optimistic);
    this.post.applyLikeCountDelta(optimistic ? 1 : -1);

    try {
      const liked = await this.dispatcher.toggleLike(this.postId);
      this.setLiked(liked);
      if (liked !== optimistic) {
        this.post.applyLikeCountDelta(liked ? 1 : -1);
        this.post.applyLikeCountDelta(optimistic ? -1 : 1);
      }
      app.getAnalyticsManager()?.logClick('community_like', { liked });
    } catch {
      this.setLiked(previous);
      this.post.applyLikeCountDelta(optimistic ? -1 : 1);
      this.showToast('community.detail.failed');
    } finally {
      this.setIsLiking(false);
    }
  }

  public async vote(optionId: string) {
    if (!this.requireLogin()) {
      return;
    }

    if (!this.post || !this.post.hasPoll() || this.isVoting) {
      return;
    }

    const previousOptionIds = this.myVoteOptionIds;
    const poll = this.post.getPoll();

    if (!poll) {
      return;
    }

    const selected = previousOptionIds.includes(optionId);

    if ((!poll.allowMultiple && selected)
      || (poll.allowMultiple && selected && previousOptionIds.length === 1)) {
      return;
    }

    this.setIsVoting(true);
    this.post.applyVote(optionId, previousOptionIds);
    const nextOptionIds = poll.allowMultiple
      ? (selected
        ? previousOptionIds.filter(id => id !== optionId)
        : [...previousOptionIds, optionId])
      : [optionId];
    this.setMyVoteOptionIds(nextOptionIds);
    try {
      await this.dispatcher.vote(this.postId, optionId);
      const action = previousOptionIds.length === 0
        ? 'create'
        : poll.allowMultiple
          ? selected ? 'remove' : 'add'
          : 'switch';
      app.getAnalyticsManager()?.logClick('community_vote', {
        multiple: poll.allowMultiple,
        action,
      });

      if (!poll.allowMultiple && previousOptionIds.length > 0) {
        this.showToast('community.poll.changed');
      }
    } catch (error) {
      this.post.rollbackVote(optionId, previousOptionIds);
      this.setMyVoteOptionIds(previousOptionIds);

      if (
        this.isCommunityError(error, CommunityValidationError.PollExpired)
      ) {
        this.showToast('community.poll.closed');
      } else {
        this.showToast('community.detail.failed');
      }
    } finally {
      this.setIsVoting(false);
    }
  }

  public async submitComment() {
    if (!this.requireLogin()) {
      return;
    }

    const body = this.draft.trim();

    if (!body || body.length > COMMUNITY_COMMENT_MAX_LENGTH || this.submittingComment) {
      return;
    }

    this.setSubmittingComment(true);

    try {
      if (this.editingCommentId) {
        const commentId = this.editingCommentId;
        const target = this.comments.find(
          comment => comment.getId() === commentId
        );

        if (!target) {
          this.setEditingCommentId(null);
          this.setDraft('');

          return;
        }

        await this.dispatcher.updateComment(this.postId, commentId, body);
        const now = new Date();
        const parentId = target.getParentId();
        const updatedCommentData: CommunityCommentData = {
          id: target.getId(),
          status: CommunityContentStatus.Published,
          authorId: target.getAuthorId(),
          authorName: target.getAuthorName(),
          body,
          createdAt: target.getCreatedAt(),
          updatedAt: now,
        };

        if (parentId) {
          updatedCommentData.parentId = parentId;
        }

        const mentionedUserId = target.getMentionedUserId();

        if (mentionedUserId) {
          updatedCommentData.mentionedUserId = mentionedUserId;
        }

        const mentionedUserName = target.getMentionedUserName();

        if (mentionedUserName) {
          updatedCommentData.mentionedUserName = mentionedUserName;
        }

        this.setComments(
          this.sortComments(
            this.comments.map(comment =>
              comment.getId() === commentId
                ? CommunityComment.from(updatedCommentData)
                : comment
            )
          )
        );
        this.setEditingCommentId(null);
      } else {
        const commentId = await this.dispatcher.createComment(
          this.postId,
          body,
          this.replyTarget ?? undefined
        );
        const now = new Date();
        const commentData: CommunityCommentData = {
          id: commentId,
          status: CommunityContentStatus.Published,
          authorId: app.getFirebase().getUserId(),
          authorName: app.getFirebase().getNickname(),
          body,
          createdAt: now,
          updatedAt: now,
          ...(this.replyTarget
            ? {
                parentId: this.replyTarget.parentId,
                mentionedUserId: this.replyTarget.mentionedUserId,
                mentionedUserName: this.replyTarget.mentionedUserName,
              }
            : {}),
        };
        this.setComments(
          this.sortComments([
            ...this.comments,
            CommunityComment.from(commentData),
          ])
        );
        this.post?.applyCommentCountDelta(1);
      }

      const depth = this.replyTarget ? 1 : 0;
      this.setDraft('');
      this.setReplyTarget(null);
      app.getAnalyticsManager()?.logClick('community_comment_submit', {
        depth: depth === 1 ? 'reply' : 'comment',
      });
    } catch {
      this.showToast('community.detail.failed');
    } finally {
      this.setSubmittingComment(false);
    }
  }

  public async loadMoreComments() {
    await this.loadNextCommentsPage(0);
  }

  // CM-17: 보이는 댓글이 차단 필터로 0이 되면 다음 페이지를 받는다. 돌려주는 함수로 멈춘다.
  public watchBlockedEmpty() {
    return watchBlockedEmptyList({
      shouldLoad: () =>
        this.getComments().length === 0 &&
        this.comments.length > 0 &&
        this.moreComments &&
        !this.loading &&
        !this.loadingComments,
      shouldReset: () => this.getComments().length > 0 || this.comments.length === 0,
      load: () => {
        void this.loadNextCommentsPage(BLOCKED_AUTO_PAGE_LIMIT);
      },
    });
  }

  private async loadNextCommentsPage(autoDepth: number) {
    if (this.loadingComments || !this.moreComments) {
      return;
    }

    this.setLoadingComments(true);

    let pageComments: CommunityComment[] = [];

    try {
      const page = await this.dispatcher.getCommentsPage(
        this.postId,
        this.commentsCursor
      );
      pageComments = page.comments;
      this.setComments(this.sortComments([...this.comments, ...page.comments]));
      this.setCommentsCursor(page.cursor);
      this.setHasMoreComments(page.hasMore);
    } catch {
      this.showToast('community.detail.failed');
    } finally {
      this.setLoadingComments(false);
    }

    await this.loadMoreIfAllBlocked(pageComments, autoDepth);
  }

  // CM-17: 받은 한 페이지가 전부 차단한 사람 것이면 화면에 늘어난 게 없으니 다음 페이지를 이어 받는다.
  // 연쇄는 `BLOCKED_AUTO_PAGE_LIMIT`번까지만 — 차단한 사람이 댓글을 도배해도 무한히 읽지 않는다.
  private async loadMoreIfAllBlocked(pageComments: CommunityComment[], autoDepth: number) {
    const blockedUserStore = app.getBlockedUserStore();

    if (
      pageComments.length === 0 ||
      !this.moreComments ||
      autoDepth >= BLOCKED_AUTO_PAGE_LIMIT ||
      !pageComments.every(comment => blockedUserStore?.isBlocked(comment.getAuthorId()))
    ) {
      return;
    }

    await this.loadNextCommentsPage(autoDepth + 1);
  }

  public startReply(comment: CommunityComment) {
    if (comment.isDeletedPlaceholder()) {
      return;
    }

    this.setReplyTarget({
      parentId: comment.getParentId() ?? comment.getId(),
      mentionedUserId: comment.getAuthorId(),
      mentionedUserName: comment.getAuthorName(),
    });
  }

  public cancelReply() {
    this.setReplyTarget(null);
  }

  public async deleteComment(commentId: string) {
    if (!this.requireLogin()) {
      return;
    }

    app.getAlertManager()?.show({
      message: app.getL10n().t('community.comment.deleteConfirm'),
      confirmText: app.getL10n().t('common.delete'),
      onConfirm: async () => {
        try {
          await this.dispatcher.deleteComment(this.postId, commentId);
          const target = this.comments.find(comment => comment.getId() === commentId);

          if (target) {
            const targetParentId = target.getParentId();
            const placeholderData: CommunityCommentData = {
              id: target.getId(),
              status: CommunityContentStatus.Deleted,
              deletedReason: CommunityCommentDeletedReason.Author,
              authorId: target.getAuthorId(),
              authorName: '',
              body: '',
              createdAt: target.getCreatedAt(),
              updatedAt: new Date(),
              ...(targetParentId ? { parentId: targetParentId } : {}),
            };
            this.setComments(
              this.sortComments(
                this.comments.map(comment =>
                  comment.getId() === commentId
                    ? CommunityComment.from(placeholderData)
                    : comment
                )
              )
            );
          }

          this.post?.applyCommentCountDelta(-1);
        } catch {
          this.showToast('community.detail.failed');
        }
      },
    });
  }

  public deletePost() {
    if (!this.requireLogin()) {
      return;
    }

    app.getAlertManager()?.show({
      message: app.getL10n().t('community.detail.deleteConfirm'),
      confirmText: app.getL10n().t('common.delete'),
      onConfirm: async () => {
        try {
          await this.dispatcher.deletePost(this.postId);
          notifyCommunityPostDeleted(this.postId);
          this.showToast('community.detail.deleted');
          this.router.back();
        } catch {
          this.showToast('community.detail.failed');
        }
      },
    });
  }

  public async report(target: CommunityReportTarget, reason: CommunityReportReason) {
    if (!this.requireLogin()) {
      return;
    }

    try {
      await this.dispatcher.report({
        targetType: target.targetType,
        postId: this.postId,
        targetAuthorId: target.targetAuthorId,
        reason,
        ...(target.commentId ? { commentId: target.commentId } : {}),
      });
      app.getToastManager()?.show({
        message: app.getL10n().t('community.report.done'),
      });
      app.getAnalyticsManager()?.logClick('community_report', {
        target: target.targetType,
      });
    } catch {
      this.showToast('community.report.failed');
    }
  }

  public setDraft(value: string) {
    this.draft = value;
  }

  public getPost() {
    return this.post;
  }

  public getCampSpot() {
    return this.campSpot;
  }

  public isLoading() {
    return this.loading;
  }

  public isNotFound() {
    return this.notFound;
  }

  public hasError() {
    return this.error;
  }

  public isLiked() {
    return this.liked;
  }

  public isLikeInProgress() {
    return this.isLiking;
  }

  public isVoteInProgress() {
    return this.isVoting;
  }

  public getMyVoteOptionIds() {
    return this.myVoteOptionIds;
  }

  /**
   * 화면에 그릴 댓글. 삭제 자리표시는 답글이 남은 경우에만 둔다(CM-9).
   * 차단한 사람(CM-17)의 답글은 빼고, 그 사람의 댓글은 남의 답글이 달렸을 때만 자리표시로 남긴다 —
   * 차단 목록이 observable이라 차단 순간 다시 계산된다.
   */
  public getComments() {
    const blockedUserStore = app.getBlockedUserStore();
    const isBlocked = (comment: CommunityComment) =>
      blockedUserStore?.isBlocked(comment.getAuthorId()) ?? false;
    const comments = this.comments.filter(
      comment => !(comment.isReply() && isBlocked(comment))
    );
    const replyParentIds = new Set(
      comments
        .filter(comment => comment.isReply())
        .map(comment => comment.getParentId())
    );

    return comments.filter(comment => {
      if (!comment.isDeletedPlaceholder() && !isBlocked(comment)) {
        return true;
      }

      return replyParentIds.has(comment.getId());
    });
  }

  public getPostId() {
    return this.postId;
  }

  public hasMoreCommentsPage() {
    return this.moreComments;
  }

  public isLoadingComments() {
    return this.loadingComments;
  }

  public getReplyTarget() {
    return this.replyTarget;
  }

  public getDraft() {
    return this.draft;
  }

  public isSubmittingComment() {
    return this.submittingComment;
  }

  public startEdit(comment: CommunityComment) {
    if (
      comment.isDeletedPlaceholder() ||
      comment.getAuthorId() !== app.getFirebase().getUserId()
    ) {
      return;
    }

    this.setEditingCommentId(comment.getId());
    this.setDraft(comment.getBody());
    this.setReplyTarget(null);
  }

  public cancelEdit() {
    this.setEditingCommentId(null);
    this.setDraft('');
  }

  public isEditingComment() {
    return this.editingCommentId !== null;
  }

  private requireLogin() {
    if (app.getFirebase().isLoggedIn()) {
      return true;
    }

    app.getLogInAlertManager()?.show();

    return false;
  }

  private showToast(key: string) {
    app.getToastManager()?.show({ message: app.getL10n().t(key) });
  }

  private isCommunityError(error: unknown, code: CommunityValidationError) {
    return error instanceof CommunityError && error.code === code;
  }

  private isPermissionDenied(error: unknown) {
    return (
      typeof error === 'object'
      && error !== null
      && 'code' in error
      && (error as { code?: unknown }).code === 'permission-denied'
    );
  }

  private sortComments(comments: CommunityComment[]) {
    const roots = comments
      .filter(comment => !comment.isReply())
      .sort((left, right) => left.getCreatedAt().getTime() - right.getCreatedAt().getTime());
    const replies = comments.filter(comment => comment.isReply());
    const sorted: CommunityComment[] = [];

    roots.forEach(root => {
      sorted.push(root);
      replies
        .filter(reply => reply.getParentId() === root.getId())
        .sort((left, right) => left.getCreatedAt().getTime() - right.getCreatedAt().getTime())
        .forEach(reply => sorted.push(reply));
    });

    replies
      .filter(reply => !roots.some(root => root.getId() === reply.getParentId()))
      .forEach(reply => sorted.push(reply));

    return sorted;
  }

  private setPost(value: CommunityPost | null) {
    this.post = value;
  }

  private setMyVoteOptionIds(value: string[]) {
    this.myVoteOptionIds = value;
  }

  private setCampSpot(value: CampSpot | null) {
    this.campSpot = value;
  }

  private setLoading(value: boolean) {
    this.loading = value;
  }

  private setNotFound(value: boolean) {
    this.notFound = value;
  }

  private setError(value: boolean) {
    this.error = value;
  }

  private setLiked(value: boolean) {
    this.liked = value;
  }

  private setIsLiking(value: boolean) {
    this.isLiking = value;
  }

  private setIsVoting(value: boolean) {
    this.isVoting = value;
  }

  private setComments(value: CommunityComment[]) {
    this.comments = value;
  }

  private setCommentsCursor(value: QueryDocumentSnapshot | null) {
    this.commentsCursor = value;
  }

  private setHasMoreComments(value: boolean) {
    this.moreComments = value;
  }

  private setLoadingComments(value: boolean) {
    this.loadingComments = value;
  }

  private setReplyTarget(value: CommunityReplyTarget | null) {
    this.replyTarget = value;
  }

  private setSubmittingComment(value: boolean) {
    this.submittingComment = value;
  }

  private setEditingCommentId(value: string | null) {
    this.editingCommentId = value;
  }
}

export default CommunityDetail;
