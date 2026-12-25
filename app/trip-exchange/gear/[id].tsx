import { Redirect, useLocalSearchParams } from 'expo-router';

// 장비별 여행(TX-10)은 폐기했다 — 옛 딥링크(`lessismoreapp://trip-exchange/gear/{gearId}`)는 장비 상세로 보낸다.
const TripExchangeGearRedirectRoute = () => {
  const { id = '' } = useLocalSearchParams<{ id: string }>();

  return <Redirect href={`/gear-detail/${id}`} />;
};

export default TripExchangeGearRedirectRoute;
