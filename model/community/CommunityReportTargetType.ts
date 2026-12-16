enum CommunityReportTargetType {
  Post = 'post',
  Comment = 'comment',
  // 장비·배낭 댓글(CM-10, DM-28) — targetPostId=장비 id, targetCommentId=댓글 id.
  GearComment = 'gear_comment',
  // 박지 이용자 후기(CM-10, DM-28) — targetPostId=박지 id, targetCommentId=작성자 uid(후기 문서 id).
  CampReview = 'camp_review',
  // 사용자 차단 알림(CM-17) — targetId=차단 uid.
  User = 'user',
  // 여행 둘러보기 공개 배낭(TX-5) — targetId=targetPostId=배낭 id, targetAuthorId=소유자 uid.
  Trip = 'trip',
  // 공개 배낭 질문·댓글(TX-13) — targetPostId=배낭 id, targetCommentId=댓글 id(문서 id 대상 조각도 댓글 id).
  TripComment = 'trip_comment',
}

export default CommunityReportTargetType;
