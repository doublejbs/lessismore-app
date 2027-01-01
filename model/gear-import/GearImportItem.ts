import GearFilter from '@/model/gear/GearFilter';

/** 커스텀 장비로 저장할 이름과 브랜드. */
export interface GearImportCustomName {
  readonly name: string;
  readonly company: string;
}

/** 불러온 목록의 항목 하나 — 저장하면 장비 한 건이 된다(GE-10). */
export interface GearImportItem {
  // 목록 안의 순번. 같은 이름·무게의 항목도 서로 다른 항목으로 다룬다.
  readonly key: string;
  // 수량으로 저장하지 못해 무게를 곱했으면 ` ×{qty}`가 붙은 이름.
  readonly name: string;
  // `name`에서 브랜드를 나눠 저장할 때(GE-12). LighterPack은 브랜드를 추측하지 않아 비운다.
  readonly customName?: GearImportCustomName;
  // LighterPack 카테고리명(목록 묶음용). 없으면 빈 문자열.
  readonly sourceCategory: string;
  readonly memo: string;
  // 한 개 무게(g). 정수이고, 수량이 2 이상이면 소수 둘째 자리까지다. `isWeightMultiplied`면 수량을 곱한 값이다.
  readonly weight: number;
  // 여행에 담을 수량. 1~99의 정수(GQ-6).
  readonly quantity: number;
  // 수량이 정수가 아니거나 99를 넘어 무게에 곱했는지. 한 개 무게가 아니라 카탈로그와 연결하지 않는다.
  readonly isWeightMultiplied: boolean;
  readonly category: GearFilter;
  readonly worn: boolean;
  readonly consumable: boolean;
  // 수량이 0인 항목은 기본 선택에서 뺀다.
  readonly selectedByDefault: boolean;
}
