/** 목록 불러오기 결과(GE-10). 값은 측정 이벤트 `click_gear_import_load`의 `result`로도 쓴다. */
enum GearImportLoadResult {
  Success = 'success',
  // 받는 형식이 아닌 링크 — 요청하지 않는다.
  InvalidLink = 'invalid_link',
  // 없는 목록(HTTP 400·404).
  NotFound = 'not_found',
  // 네트워크 오류·시간 초과·서버 오류.
  Network = 'network',
  // 읽을 항목 0건.
  Empty = 'empty',
}

export default GearImportLoadResult;
