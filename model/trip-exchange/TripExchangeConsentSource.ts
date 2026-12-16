// 동의 화면을 연 자리(TX-7 `trip_exchange_consent_view`의 `source`).
enum TripExchangeConsentSource {
  // 여행 탭 `둘러보기` 미리 보기의 잠금 카드(TX-12)
  Segment = 'segment',
  // 정보 탭 공유 설정에서 다시 켤 때(TX-6)
  Settings = 'settings',
}

export default TripExchangeConsentSource;
