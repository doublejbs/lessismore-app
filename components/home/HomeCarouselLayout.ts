import { AcgLayout } from '@/constants/DesignTokens';

// 홈 가로 캐러셀(HM-11 박지·HM-18 다른 사람 배낭) 공통 치수 — 두 캐러셀의 폭·간격·스냅이 같아야 한다.
export const HOME_CAROUSEL_CARD_GAP = 10;
// 다음 카드가 화면 오른쪽에 살짝 보이는 폭 — 옆으로 넘길 수 있다는 신호.
export const HOME_CAROUSEL_CARD_PEEK = 28;

// 카드가 하나면 화면 폭(좌우 패딩 제외)을 다 쓰고, 둘 이상이면 다음 카드를 엿보이게 줄인다.
export const getHomeCarouselCardWidth = (screenWidth: number, count: number) => {
  const fullWidth = screenWidth - AcgLayout.screenPadding * 2;

  return count > 1 ? fullWidth - HOME_CAROUSEL_CARD_PEEK : fullWidth;
};

export const getHomeCarouselSnapInterval = (cardWidth: number) => {
  return cardWidth + HOME_CAROUSEL_CARD_GAP;
};

// 가로 스크롤 위치 → 현재 쪽(0부터, 범위 안으로 자른다).
export const getHomeCarouselPage = (
  offsetX: number,
  cardWidth: number,
  count: number
) => {
  const page = Math.round(offsetX / getHomeCarouselSnapInterval(cardWidth));

  return Math.min(Math.max(page, 0), count - 1);
};
