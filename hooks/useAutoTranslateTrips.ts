import { useEffect } from 'react';
import app from '@/model/app/App';
import PublicTrip from '@/model/trip-exchange/PublicTrip';
import { createTripContent } from '@/model/translation/TranslatableContent';

/**
 * 지금 화면에 보이는 여행의 이름을 자동으로 번역한다(TR-7). 한국어판에서는 아무것도 하지 않는다.
 * **observer 컴포넌트에서** 쓴다 — 앱 언어가 바뀌거나 연결이 돌아오면 보이는 여행을 다시 요청한다.
 * 중복 요청은 스토어가 거르므로 `trips`가 렌더마다 새 배열이어도 된다.
 */
const useAutoTranslateTrips = (trips: readonly PublicTrip[]) => {
  const store = app.getContentTranslationStore();
  const { language } = app.getL10n();
  const isOnline = app.getNetworkStatus().isOnline();

  useEffect(() => {
    if (!isOnline) {
      return;
    }

    trips.forEach(trip => {
      store.autoTranslate(createTripContent(trip));
    });
  }, [store, trips, language, isOnline]);
};

export default useAutoTranslateTrips;
