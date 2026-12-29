enum ContentTranslationStatus {
  // 원문을 보이는 중(번역을 받아 둔 채 원문으로 되돌린 경우도 포함).
  Original = 'original',
  Loading = 'loading',
  Translated = 'translated',
}

export default ContentTranslationStatus;
