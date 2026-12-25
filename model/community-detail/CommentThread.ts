import CommunityComment from '@/model/community/CommunityComment';
import { CommunityReplyTarget } from '@/model/community/CommunityData';

/**
 * 댓글 행·입력부(CommunityDetailCommentRowView·CommunityDetailCommentComposerView)가 기대하는 계약.
 * 커뮤니티 상세(CM-7)와 여행 질문·댓글(TX-13)이 같은 행·입력부를 쓴다.
 */
export interface CommentThread {
  // 신고·차단에 남길 자리 id — 커뮤니티는 게시글 id, 여행은 배낭 id.
  getPostId(): string;
  startReply(comment: CommunityComment): void;
  startEdit(comment: CommunityComment): void;
  deleteComment(commentId: string): void | Promise<void>;
  getReplyTarget(): CommunityReplyTarget | null;
  cancelReply(): void;
  isEditingComment(): boolean;
  cancelEdit(): void;
  getDraft(): string;
  setDraft(value: string): void;
  isSubmittingComment(): boolean;
  submitComment(): Promise<void>;
}
