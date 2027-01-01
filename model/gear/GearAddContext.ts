import GearAddMode from './GearAddMode';
import { GearPickParams } from './GearPickHandoff';

// GE-8: 장비 추가 검색(/search) 진입 컨텍스트. 검색 결과 카드 `+` 담기 동작을 결정한다.
// - Warehouse: 창고 등록만(배낭 담기 모달 없음)
// - Bag: 창고 등록 + `bagId` 배낭에 바로 담기
// - Pick: 쓰기 없이 `pick.onPick`으로 장비를 돌려주고 모달을 닫는다(OB-13)
// 미지정(undefined)이면 탐색 탭 기본 동작(창고 등록 후 배낭 담기 모달, SR-3).
export interface GearAddContext {
  mode: GearAddMode;
  bagId?: string;
  pick?: GearPickParams;
  // 탐색 탭 화면을 창고 담기로 쓰는지(SR-3 `?from=gear-add`). 담기 동작만 바뀌고 배치·이동처·계측은 탐색 탭 그대로다.
  isSearchTab?: boolean;
}
