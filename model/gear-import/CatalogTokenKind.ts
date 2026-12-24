/** 이름을 이루는 조각의 뜻(GE-10 카탈로그 연결). 어긋났을 때 얼마나 중요한지를 가른다. */
enum CatalogTokenKind {
  // 제품을 알아보게 하는 말(`Duplex`, `NeoAir`).
  Name = 'name',
  // 같은 제품군 안에서 모델을 가르는 말(`Pro`, `Lite`, `Solid`).
  Variant = 'variant',
  // 단위 없는 숫자 — 세대·용량·인원일 수 있다.
  Number = 'number',
  // 단위가 붙은 숫자(`40L`, `2P`, `20F`).
  Measure = 'measure',
  Size = 'size',
  // 성별·연령.
  Fit = 'fit',
  Color = 'color',
  // 본체가 아니라 딸린 물건임을 알리는 말(`Groundsheet`, `Pole`, `Repair`).
  Accessory = 'accessory',
  // 물건의 종류(`Tent`, `Backpack`).
  Noun = 'noun',
  // 붙어 있든 없든 같은 제품인 말(`the`, `ultralight`).
  Filler = 'filler',
}

export default CatalogTokenKind;
