// 여행 상세에 들어온 경로(TX-7 `trip_exchange_detail_view`의 `source`).
enum TripExchangeDetailSource {
  List = 'list',
  Gear = 'gear',
  Deeplink = 'deeplink',
  // `둘러보기` 미리 보기(TX-12)
  Preview = 'preview',
  // 홈 `다른 사람 배낭`(HM-18)
  Home = 'home',
}

export default TripExchangeDetailSource;
