/** 여행에서 장비를 어떻게 가져가는지(BW-1). 값은 `bag.gearRoles`에 그대로 저장된다. */
enum GearRole {
  // 배낭에 넣는 것.
  Carried = 'carried',
  // 입거나 들고 걷는 것.
  Worn = 'worn',
  // 식량·물·연료처럼 줄어드는 것.
  Consumable = 'consumable',
}

export default GearRole;
