// 동의 화면을 연 자리(TX-7 `trip_exchange_consent_view`의 `source`).
enum TripExchangeConsentSource {
  // 여행 탭 `둘러보기` 세그먼트(TX-2)
  Segment = 'segment',
  // 정보 탭 공유 설정에서 다시 켤 때(TX-6)
  Settings = 'settings',
}

export default TripExchangeConsentSource;
