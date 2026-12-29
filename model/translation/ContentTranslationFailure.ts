// 번역하지 못한 이유(TR-3) — 다시 시도할 만한지에 따라 안내가 다르다.
enum ContentTranslationFailure {
  // 연결·시간 초과·모델 실패·깨진 응답. 다시 시도할 수 있다.
  Failed = 'failed',
  // 지워졌거나 숨겨진 글.
  Unavailable = 'unavailable',
  // 하루 번역 상한(TR-4).
  LimitReached = 'limitReached',
}

export default ContentTranslationFailure;
