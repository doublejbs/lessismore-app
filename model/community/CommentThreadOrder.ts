import CommunityComment from './CommunityComment';

/**
 * 답글은 작성 시각과 관계없이 자기 최상위 댓글 바로 아래(답글끼리는 작성순)에 둔다(CM-7).
 * 첫 로딩·더 보기·작성·수정 모두 이 정렬을 거친다. 커뮤니티 상세와 여행 질문·댓글(TX-13)이 함께 쓴다.
 */
export const sortCommentThread = (comments: CommunityComment[]) => {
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
};

/**
 * 화면에 그릴 댓글. 삭제 자리표시는 답글이 남은 경우에만 둔다(CM-9).
 * 차단한 사람(CM-17)의 답글은 빼고, 그 사람의 댓글은 남의 답글이 달렸을 때만 자리표시로 남긴다.
 */
export const filterVisibleComments = (
  comments: CommunityComment[],
  isBlocked: (authorId: string) => boolean
) => {
  const isBlockedComment = (comment: CommunityComment) =>
    isBlocked(comment.getAuthorId());
  const visible = comments.filter(
    comment => !(comment.isReply() && isBlockedComment(comment))
  );
  const replyParentIds = new Set(
    visible
      .filter(comment => comment.isReply())
      .map(comment => comment.getParentId())
  );

  return visible.filter(comment => {
    if (!comment.isDeletedPlaceholder() && !isBlockedComment(comment)) {
      return true;
    }

    return replyParentIds.has(comment.getId());
  });
};
