enum DestinationSearchStatus {
  // 검색어가 비어 있다.
  Idle = 'Idle',
  // 검색어를 입력했지만 아직 검색하지 않았다.
  NotSearched = 'NotSearched',
  Searching = 'Searching',
  Loaded = 'Loaded',
  Failed = 'Failed',
}

export default DestinationSearchStatus;
