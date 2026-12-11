/**
 * WH-9 창고 직접 정렬 — 순수 함수 모음.
 *
 * 순서는 `users/{uid}.gearOrder`(DM-2)에 장비 ID 배열로 저장된다. 빠진 ID(새로 담은 장비)·
 * 삭제된 ID가 섞여 있을 수 있으므로 읽을 때 여기서 정리한다.
 */

/**
 * `createDate desc`로 읽은 목록을 `gearOrder` 순으로 다시 늘어놓는다(WH-9).
 *
 * - `gearOrder`에 없는 장비(새로 담은 장비)는 **맨 앞**에 들어온 순서(최근 추가순) 그대로 둔다.
 * - 그 뒤에 `gearOrder` 순서대로 둔다. 목록에 없는 ID(삭제된 장비)는 무시한다.
 * - `gearOrder`가 비어 있으면 입력 순서(최근 추가순) 그대로다.
 */
export const applyManualGearOrder = <T>(
  items: T[],
  gearOrder: string[],
  getId: (item: T) => string
): T[] => {
  if (gearOrder.length === 0) {
    return items;
  }

  const orderIndex = new Map<string, number>();

  gearOrder.forEach((id, index) => {
    if (!orderIndex.has(id)) {
      orderIndex.set(id, index);
    }
  });

  const unordered: T[] = [];
  const ordered: T[] = [];

  items.forEach(item => {
    if (orderIndex.has(getId(item))) {
      ordered.push(item);
    } else {
      unordered.push(item);
    }
  });

  ordered.sort(
    (a, b) => (orderIndex.get(getId(a)) ?? 0) - (orderIndex.get(getId(b)) ?? 0)
  );

  return [...unordered, ...ordered];
};

/**
 * 보이는 장비끼리만 순서를 바꾼 결과를 전체 순서에 반영한다(WH-9 필터·검색 중 옮기기).
 *
 * 전체 순서에서 보이는 장비들이 차지하던 **자리**에 새 보이는 순서대로 다시 채운다 —
 * 숨은 장비의 자리는 그대로다. `visibleIdsNewOrder`에 있지만 전체 순서에 없는 ID는 무시한다.
 */
export const applyVisibleReorder = (
  fullOrderIds: string[],
  visibleIdsNewOrder: string[]
): string[] => {
  const fullIdSet = new Set(fullOrderIds);
  const visible = visibleIdsNewOrder.filter(id => fullIdSet.has(id));
  const visibleSet = new Set(visible);
  let cursor = 0;

  return fullOrderIds.map(id => {
    if (!visibleSet.has(id)) {
      return id;
    }

    const next = visible[cursor];

    cursor += 1;

    return next ?? id;
  });
};

/**
 * 배열에서 한 항목을 `fromIndex`에서 `toIndex`로 옮긴 새 배열(드래그·접근성 이동 공용, WH-9).
 * 범위를 벗어나면 원본 복사본을 돌려준다.
 */
export const moveItem = <T>(
  items: T[],
  fromIndex: number,
  toIndex: number
): T[] => {
  const next = [...items];

  if (
    fromIndex < 0 ||
    fromIndex >= next.length ||
    toIndex < 0 ||
    toIndex >= next.length
  ) {
    return next;
  }

  const [moved] = next.splice(fromIndex, 1);

  next.splice(toIndex, 0, moved);

  return next;
};

/** 두 ID 배열이 같은 순서인지 */
export const isSameOrder = (a: string[], b: string[]): boolean =>
  a.length === b.length && a.every((id, index) => id === b[index]);
