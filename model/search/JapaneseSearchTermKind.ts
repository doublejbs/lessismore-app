/** 일본어 검색어를 이루는 말의 뜻(SR-14). */
enum JapaneseSearchTermKind {
  Brand = 'brand',
  // 장비 종류·모델 이름. 이 말만으로도 찾을 수 있다.
  Name = 'name',
  // 다른 말을 꾸미는 말(`ミニ`, `メンズ`). 이 말뿐이면 바꾸지 않는다.
  Modifier = 'modifier',
  // 검색에 쓰지 않는 말(`の`, `登山用`).
  Filler = 'filler',
}

export default JapaneseSearchTermKind;
