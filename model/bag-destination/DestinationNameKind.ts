// 해외판 여행지 이름을 정한 방식(L10N-15).
enum DestinationNameKind {
  // 아는 장소의 이름 그대로.
  Exact = 'Exact',
  // `{장소} 부근`.
  Near = 'Near',
  // 위도·경도.
  Coordinates = 'Coordinates',
}

export default DestinationNameKind;
