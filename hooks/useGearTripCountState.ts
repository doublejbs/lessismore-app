import { useEffect, useState } from 'react';
import app from '@/model/app/App';
import TripExchangeDispatcher from '@/model/trip-exchange/TripExchangeDispatcher';

interface GearTripCount {
  readonly gearId: string;
  // 첫 페이지에서 보일 여행 수(내 여행·숨김·차단 사용자 제외).
  readonly count: number;
  // 첫 페이지 뒤로 더 있다 — `20+`로 보인다.
  readonly hasMore: boolean;
}

/**
 * 장비 상세의 `이 장비를 쓰는 여행 {n}`(TX-10).
 *
 * 서버 집계는 내 여행·숨김·차단 사용자 몫까지 세서 눌러 들어가면 비어 있을 수 있다 — 대신 장비별 목록의
 * **첫 페이지**를 읽어 목록과 같은 규칙(`TripExchangeDispatcher.isListable`)으로 거른 수를 쓴다.
 * 첫 페이지 뒤로 더 있으면 `hasMore`(화면은 `20+`). 커스텀 장비는 대상이 아니라 세지 않는다.
 * 실패하면 0(행을 숨긴다). 결과에 장비 id를 함께 들고 있어 다른 장비가 들어오면 이전 값을 쓰지 않는다.
 */
const useGearTripCountState = (gearId: string, isCustom: boolean) => {
  const [result, setResult] = useState<GearTripCount | null>(null);

  useEffect(() => {
    let cancelled = false;

    if (!app.getTripExchangeStore() || isCustom || !gearId) {
      return;
    }

    const load = async () => {
      try {
        const dispatcher = TripExchangeDispatcher.new();
        const page = await dispatcher.getGearPage(gearId, null);
        const count = page.trips.filter(trip =>
          dispatcher.isListable(trip)
        ).length;

        if (!cancelled) {
          setResult({ gearId, count, hasMore: page.hasMore });
        }
      } catch (error) {
        console.warn('장비별 공유 여행 수 조회 실패:', error); // l10n-ignore: 개발자 로그
      }
    };

    void load();

    return () => {
      cancelled = true;
    };
  }, [gearId, isCustom]);

  const current = !isCustom && result?.gearId === gearId ? result : null;

  return {
    count: current?.count ?? 0,
    hasMore: current?.hasMore ?? false,
  };
};

export default useGearTripCountState;
