// 알림 유형(NT-10). 로컬 알림 data.type과 `notification_open` 이벤트의 type 파라미터 값이다.
enum NotificationType {
  Packing = 'packing',
  Useless = 'useless',
  NextTrip = 'next_trip',
  WeekendCamp = 'weekend_camp',
  // 주말 날씨 브리핑(NT-11 원격) — 서버 페이로드 data.type 값이다.
  WeekendBriefing = 'weekend_briefing',
  // 구독 체험 종료 리마인더(NT-13 로컬, SUB-10).
  TrialReminder = 'trial_reminder',
  // 커뮤니티 댓글·답글 알림(NT-14 원격) — 서버 페이로드 data.type 값이다.
  CommunityComment = 'community_comment',
  CommunityReply = 'community_reply',
  // 여행 둘러보기 질문·댓글 알림(TX-13 원격) — 서버 페이로드 data.type 값. 탭 이동은 data.route(`/trip-exchange/{bagId}`)로 한다.
  TripComment = 'trip_comment',
  Notice = 'notice',
  Unknown = 'unknown',
}

export default NotificationType;
