import TripExchangeConsentScreenView from '@/components/trip-exchange/TripExchangeConsentScreenView';

// 여행 공유 동의(TX-2) 단독 화면 — `둘러보기` 미리 보기의 잠금 카드(TX-12)와 정보 탭 공유 설정에서
// 다시 켤 때(TX-6) 연다. 연 자리는 `source` 파라미터로 받는다.
const TripExchangeConsentRoute = () => {
  return <TripExchangeConsentScreenView />;
};

export default TripExchangeConsentRoute;
