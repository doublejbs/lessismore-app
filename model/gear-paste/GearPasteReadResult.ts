/** 읽은 결과(GE-12). 값은 측정 이벤트 `click_gear_paste_read`의 `result`로 쓴다. */
enum GearPasteReadResult {
  Success = 'ok',
  Empty = 'empty',
  // 글자 수나 항목 수 제한을 넘어 앞부분만 읽었다.
  TooLong = 'too_long',
}

export default GearPasteReadResult;
