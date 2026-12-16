import TripExchangeNightsBucket from './TripExchangeNightsBucket';
import TripExchangeSeason from './TripExchangeSeason';

// 목록 조건(TX-4). 셋 다 단일 선택이고 null이면 조건 없음이다.
interface TripExchangeFilterValue {
  readonly season: TripExchangeSeason | null;
  readonly nightsBucket: TripExchangeNightsBucket | null;
  // 총 무게 상한(그램).
  readonly maxWeight: number | null;
}

export default TripExchangeFilterValue;
