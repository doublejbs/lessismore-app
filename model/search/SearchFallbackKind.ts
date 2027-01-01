// 원래 검색이 0건일 때 대신 보인 결과의 종류. 값은 `search_no_result`의 `shown`으로도 쓴다.
enum SearchFallbackKind {
  // 다르게 적은 이름을 고쳐 찾음(SR-16)
  Corrected = 'corrected',
  // 뒤의 말을 빼고 찾음(SR-17)
  Similar = 'similar',
}

export default SearchFallbackKind;
