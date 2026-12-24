import GearFilter from '@/model/gear/GearFilter';

/** 불러온 목록의 항목 하나 — 저장하면 장비 한 건이 된다(GE-10). */
export interface GearImportItem {
  // 목록 안의 순번. 같은 이름·무게의 항목도 서로 다른 항목으로 다룬다.
  readonly key: string;
  // 수량이 2 이상이면 ` ×{qty}`가 붙은 이름.
  readonly name: string;
  // LighterPack 카테고리명(목록 묶음용). 없으면 빈 문자열.
  readonly sourceCategory: string;
  readonly memo: string;
  // 그램(정수). 수량을 곱한 값.
  readonly weight: number;
  // 수량이 1이 아닌지. 카탈로그 장비는 창고에 하나만 담겨 연결하지 않는다.
  readonly isMultiple: boolean;
  readonly category: GearFilter;
  readonly worn: boolean;
  readonly consumable: boolean;
  // 수량이 0인 항목은 기본 선택에서 뺀다.
  readonly selectedByDefault: boolean;
}
