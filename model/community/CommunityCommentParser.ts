import { DocumentData } from 'firebase/firestore';
import CommunityCommentDeletedReason from './CommunityCommentDeletedReason';
import CommunityContentStatus from './CommunityContentStatus';
import { CommunityCommentData, toDate } from './CommunityData';

/**
 * 댓글 문서 → `CommunityCommentData`. 커뮤니티 댓글(`community-posts/{id}/comments`)과
 * 여행 둘러보기 질문·댓글(`public-trips/{bagId}/comments`, TX-13)이 같은 필드를 쓴다.
 */
export const toCommunityCommentData = (
  id: string,
  data: DocumentData
): CommunityCommentData => {
  return {
    id,
    status: data.status as CommunityContentStatus,
    ...(data.deletedReason
      ? { deletedReason: data.deletedReason as CommunityCommentDeletedReason }
      : {}),
    authorId: data.authorId ?? '',
    authorName: data.authorName ?? '',
    body: data.body ?? '',
    ...(data.parentId ? { parentId: data.parentId } : {}),
    ...(data.mentionedUserId ? { mentionedUserId: data.mentionedUserId } : {}),
    ...(data.mentionedUserName
      ? { mentionedUserName: data.mentionedUserName }
      : {}),
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
};
