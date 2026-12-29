// 공지 푸시 토픽(NT-5). 값은 FCM 토픽 이름이라 바꾸면 이미 구독한 기기가 공지를 받지 못한다.
enum NoticeTopic {
  Korean = 'notice-ko',
  English = 'notice-en',
  Japanese = 'notice-ja',
  // 언어별 토픽 이전의 앱이 구독하던 전체 토픽 — 지금 앱은 해제만 한다.
  LegacyAll = 'all',
}

export default NoticeTopic;
