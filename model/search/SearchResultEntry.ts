import { AdListEntry } from '@/model/ads/AdListEntry';
import AdListEntryKind from '@/model/ads/AdListEntryKind';
import SearchResultEntryKind from './SearchResultEntryKind';

// SR-12: 결과 그리드 안 `직접 추가` 칸. `ordinal`은 광고 칸과 같은 뜻(앞에 놓인 장비 수)이라
// 뷰어빌리티 핸들러(`useAdSlotListState`)가 이 칸이 보일 때도 보이는 범위를 그대로 셈한다.
export type SearchCustomAddEntry = {
  kind: SearchResultEntryKind.CustomAdd;
  ordinal: number;
};

// 광고 모델의 타입은 그대로 두고 검색 쪽에서만 칸 종류를 넓힌다 — 광고가 섞이는 다른 목록(피드 등)은
// 직접 추가 칸을 모른다.
export type SearchResultEntry<T> = AdListEntry<T> | SearchCustomAddEntry;

// SR-12: 장비 4개(2열 × 2행) 뒤에 직접 추가 칸을 둔다.
// 6이 아닌 이유: 첫 광고 자리가 장비 6개 뒤(`AD_FIRST_POSITION = 6`, AD-1)라 6이면 칸과 광고가 한 행에
// 붙는다 — 누르는 버튼이 광고 바로 옆에 있으면 실수 클릭 위험이 있다. 4면 `[칸][장비5]` / `[장비6][광고]`로
// 행이 갈린다.
export const SEARCH_CUSTOM_ADD_AFTER_ITEM_COUNT = 4;

/**
 * SR-12: 장비 `SEARCH_CUSTOM_ADD_AFTER_ITEM_COUNT`개 뒤(결과가 그보다 적으면 마지막 장비 뒤)에
 * 직접 추가 칸을 한 번 끼운다.
 *
 * 자리는 **장비 칸 순번으로만** 센다 — 광고 칸은 세지 않아 광고가 켜져 있어도 "장비 4개 뒤"가 같고,
 * 더 보기로 뒤에 장비가 늘어도 앞쪽 자리는 움직이지 않는다. 장비가 없으면 끼우지 않는다
 * (0건은 SR-11 빈 상태가 맡는다). 끼울 게 없으면 받은 배열을 그대로 돌려줘 호출부 메모 참조를 지킨다.
 */
export const insertSearchCustomAddEntry = <T>(
  entries: readonly AdListEntry<T>[]
): readonly SearchResultEntry<T>[] => {
  let itemCount = 0;
  let insertIndex = -1;

  for (let index = 0; index < entries.length; index += 1) {
    if (entries[index].kind !== AdListEntryKind.Item) {
      continue;
    }

    itemCount += 1;
    insertIndex = index + 1;

    if (itemCount === SEARCH_CUSTOM_ADD_AFTER_ITEM_COUNT) {
      break;
    }
  }

  if (insertIndex < 0) {
    return entries;
  }

  const customAddEntry: SearchCustomAddEntry = {
    kind: SearchResultEntryKind.CustomAdd,
    ordinal: itemCount,
  };

  return [
    ...entries.slice(0, insertIndex),
    customAddEntry,
    ...entries.slice(insertIndex),
  ];
};
