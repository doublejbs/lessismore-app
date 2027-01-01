/** 확인 화면에서 항목이 어떤 상태인지(GE-12). 선택 여부와는 별개다. */
enum GearPasteItemState {
  // 창고에 이미 있는 장비를 쓴다.
  Existing = 'existing',
  Linked = 'linked',
  // 후보가 있지만 아직 고르지 않았다.
  NeedsPick = 'needsPick',
  // 적은 이름 그대로 새로 만든다.
  New = 'new',
}

export default GearPasteItemState;
