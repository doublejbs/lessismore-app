// SR-12: 검색 결과 그리드에 광고(AD-1) 말고 끼우는 칸의 종류.
// 값은 `AdListEntryKind`('item'·'ad')와 겹치지 않아야 한 목록 안에서 종류로 갈라진다.
enum SearchResultEntryKind {
  CustomAdd = 'customAdd',
}

export default SearchResultEntryKind;
