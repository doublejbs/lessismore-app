// 번역 함수 `translateContent`가 받는 콘텐츠 종류(TR-4). 값은 서버 계약이라 바꾸지 않는다.
enum TranslationTargetType {
  CommunityPost = 'communityPost',
  CommunityComment = 'communityComment',
  Trip = 'trip',
  TripComment = 'tripComment',
  GearComment = 'gearComment',
}

export default TranslationTargetType;
