import BagViewSegment from './BagViewSegment';

// 다른 화면에서 여행 탭으로 넘기는 일회성 세그먼트 선택(HM-18 홈 `전체 보기` → `둘러보기`).
// 여행 탭이 포커스를 얻을 때 소비한다 — 탭이 이미 떠 있어도(라우트 파라미터가 그대로여도) 다시 동작한다.
let pendingSegment: BagViewSegment | null = null;

export const setPendingBagViewSegment = (segment: BagViewSegment): void => {
  pendingSegment = segment;
};

export const consumePendingBagViewSegment = (): BagViewSegment | null => {
  const segment = pendingSegment;

  pendingSegment = null;

  return segment;
};
