// 카테고리별 데이터 시각화 색(의미색 예외 — DesignTokens 컨벤션상 허용).
const PALETTE = [
  '#4A90E2',
  '#50C878',
  '#FFD700',
  '#FF6B6B',
  '#9B59B6',
  '#FF8C00',
  '#20B2AA',
  '#FF69B4',
];

/** 무거운 순서대로 색을 돌려 쓴다. */
export const getWeightBreakdownColor = (index: number): string => {
  return PALETTE[index % PALETTE.length];
};
