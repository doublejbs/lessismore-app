import { useCallback, useEffect, useRef } from 'react';
import { ViewToken } from 'react-native';
import app from '@/model/app/App';
import PublicTrip from '@/model/trip-exchange/PublicTrip';
import { createTripContent } from '@/model/translation/TranslatableContent';

// 빠르게 지나친 카드는 요청하지 않는다. FlatList는 렌더 사이에 이 참조가 바뀌면 오류를 낸다.
const VIEWABILITY_CONFIG = {
  itemVisiblePercentThreshold: 10,
  minimumViewTime: 250,
};

/**
 * 여행 목록에서 **화면에 들어온 카드만** 이름을 자동으로 번역한다(TR-7). 돌려준 값을 FlatList에 그대로 넘긴다.
 * **observer 컴포넌트에서** 쓴다 — 앱 언어가 바뀌거나 연결이 돌아오면 보이는 카드를 다시 요청한다.
 */
const useAutoTranslateVisibleTrips = (trips: readonly PublicTrip[]) => {
  const store = app.getContentTranslationStore();
  const { language } = app.getL10n();
  const isOnline = app.getNetworkStatus().isOnline();
  // state로 두면 스크롤할 때마다 목록 전체가 다시 그려진다.
  const visibleIdsRef = useRef<ReadonlySet<string>>(new Set());

  const handleViewableItemsChanged = useCallback(
    ({ viewableItems }: { viewableItems: ViewToken<PublicTrip>[] }) => {
      visibleIdsRef.current = new Set(
        viewableItems.map(({ item }) => item.getId())
      );
      viewableItems.forEach(({ item }) => {
        store.autoTranslate(createTripContent(item));
      });
    },
    [store]
  );

  useEffect(() => {
    if (!isOnline) {
      return;
    }

    trips
      .filter(trip => visibleIdsRef.current.has(trip.getId()))
      .forEach(trip => {
        store.autoTranslate(createTripContent(trip));
      });
  }, [store, trips, language, isOnline]);

  return {
    viewabilityConfig: VIEWABILITY_CONFIG,
    onViewableItemsChanged: handleViewableItemsChanged,
  };
};

export default useAutoTranslateVisibleTrips;
