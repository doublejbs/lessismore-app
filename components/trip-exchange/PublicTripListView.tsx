import { FC, ReactElement, useMemo } from 'react';
import {
  ActivityIndicator,
  FlatList,
  NativeScrollEvent,
  NativeSyntheticEvent,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { observer } from 'mobx-react-lite';
import { useRouter } from 'expo-router';
import PretendardText from '@/components/PretendardText';
import {
  Acg,
  AcgLayout,
  AcgPillButton,
  AcgType,
  Spacing,
} from '@/constants/DesignTokens';
import useAutoTranslateVisibleTrips from '@/hooks/useAutoTranslateVisibleTrips';
import PublicTrip from '@/model/trip-exchange/PublicTrip';
import PublicTripPager from '@/model/trip-exchange/PublicTripPager';
import TripExchangeDetailSource from '@/model/trip-exchange/TripExchangeDetailSource';
import app from '@/model/app/App';
import TripExchangeTripCardView from './TripExchangeTripCardView';

interface Props {
  pager: PublicTripPager;
  // 상세 진입 경로(TX-7 `source`).
  source: TripExchangeDetailSource;
  header?: ReactElement | null;
  // 빈 상태 본문 — 목록마다 문구·액션이 다르다.
  empty: ReactElement;
  onLoadMore: () => void;
  onRetry: () => void;
  bottomInset: number;
  // iOS 투명 네이티브 헤더 아래 화면에서 시스템 자동 인셋을 받는다(LG-1).
  automaticInset?: boolean;
  // 다시 그릴 때 돌아갈 스크롤 위치와, 위치가 바뀔 때 알릴 곳(세그먼트 전환 후 복귀, TX-4).
  initialScrollOffset?: number;
  onScrollOffsetChange?: (offset: number) => void;
}

// 스크롤 위치 저장 이벤트 간격(ms).
const SCROLL_EVENT_THROTTLE = 100;

// 카드 사이 간격(TX-4).
const CardSeparator = () => <View style={styles.separator} />;

/**
 * 공유 여행 무한 스크롤 목록(TX-4 둘러보기·TX-10 장비별 여행 공용). 아이템은 상세 미리 보기 카드이고
 * 카드 사이 간격으로 가른다(헤어라인 없음, TX-4).
 */
const PublicTripListView: FC<Props> = ({
  pager,
  source,
  header = null,
  empty,
  onLoadMore,
  onRetry,
  bottomInset,
  automaticInset = false,
  initialScrollOffset = 0,
  onScrollOffsetChange,
}) => {
  const router = useRouter();
  const l10n = app.getL10n();
  const trips = pager.getTrips();
  const isLoading = pager.isLoading() || !pager.isLoaded();
  const { viewabilityConfig, onViewableItemsChanged } =
    useAutoTranslateVisibleTrips(trips);

  const handlePressTrip = (trip: PublicTrip) => {
    router.push({
      pathname: '/trip-exchange/[id]',
      params: { id: trip.getId(), source },
    });
  };

  const contentOffset = useMemo(
    () => ({ x: 0, y: initialScrollOffset }),
    [initialScrollOffset]
  );

  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    onScrollOffsetChange?.(event.nativeEvent.contentOffset.y);
  };

  const handleEndReached = () => {
    if (pager.canLoadMore()) {
      onLoadMore();
    }
  };

  // 빈 페이지 건너뛰기 상한에 걸려 멈췄을 때(TX-4) — 스크롤 끝 이벤트가 다시 오지 않아 직접 누르게 한다.
  const loadMoreButton = (
    <TouchableOpacity
      style={styles.textButton}
      onPress={onLoadMore}
      activeOpacity={0.7}
      accessibilityRole='button'
    >
      <PretendardText weight='semibold' style={styles.textButtonLabel}>
        {l10n.t('tripExchange.list.loadMore')}
      </PretendardText>
    </TouchableOpacity>
  );

  const handleRetryLoadMore = () => {
    void pager.retryLoadMore();
  };

  const renderEmpty = () => {
    if (isLoading) {
      return <ActivityIndicator style={styles.loading} color={Acg.ink} />;
    }

    if (pager.isFailed()) {
      return (
        <View style={styles.emptyContainer}>
          <PretendardText style={styles.emptyText}>
            {l10n.t('tripExchange.list.loadFailed')}
          </PretendardText>
          <TouchableOpacity
            style={styles.textButton}
            onPress={onRetry}
            accessibilityRole='button'
          >
            <PretendardText weight='semibold' style={styles.textButtonLabel}>
              {l10n.t('common.retry')}
            </PretendardText>
          </TouchableOpacity>
        </View>
      );
    }

    if (pager.isStalled() || pager.isLoadingMore()) {
      return (
        <View style={styles.emptyContainer}>
          {pager.isLoadingMore() ? (
            <ActivityIndicator color={Acg.ink} />
          ) : (
            loadMoreButton
          )}
        </View>
      );
    }

    return empty;
  };

  const renderFooter = () => (
    <View style={{ minHeight: bottomInset }}>
      {trips.length > 0 && pager.isLoadingMore() && (
        <ActivityIndicator style={styles.footerLoading} color={Acg.ink} />
      )}
      {trips.length > 0 && pager.isStalled() && (
        <View style={styles.footerButton}>{loadMoreButton}</View>
      )}
      {/* 이미 행이 있을 때 다음 페이지 실패 — 목록은 두고 같은 자리에서 이어 읽는다(TX-4). */}
      {trips.length > 0 && pager.isLoadMoreFailed() && (
        <View style={styles.footerButton}>
          <PretendardText style={styles.emptyText}>
            {l10n.t('tripExchange.list.loadFailed')}
          </PretendardText>
          <TouchableOpacity
            style={styles.textButton}
            onPress={handleRetryLoadMore}
            activeOpacity={0.7}
            accessibilityRole='button'
          >
            <PretendardText weight='semibold' style={styles.textButtonLabel}>
              {l10n.t('common.retry')}
            </PretendardText>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );

  return (
    <FlatList
      style={styles.list}
      contentContainerStyle={styles.content}
      data={isLoading ? [] : trips}
      keyExtractor={trip => trip.getId()}
      renderItem={({ item }) => (
        <TripExchangeTripCardView trip={item} onPress={handlePressTrip} />
      )}
      ItemSeparatorComponent={CardSeparator}
      ListHeaderComponent={header}
      ListHeaderComponentStyle={header ? styles.header : undefined}
      ListEmptyComponent={renderEmpty()}
      ListFooterComponent={renderFooter()}
      viewabilityConfig={viewabilityConfig}
      onViewableItemsChanged={onViewableItemsChanged}
      onEndReached={handleEndReached}
      onEndReachedThreshold={0.5}
      showsVerticalScrollIndicator={false}
      contentInsetAdjustmentBehavior={automaticInset ? 'automatic' : 'never'}
      contentOffset={contentOffset}
      onScroll={onScrollOffsetChange ? handleScroll : undefined}
      scrollEventThrottle={SCROLL_EVENT_THROTTLE}
    />
  );
};

const styles = StyleSheet.create({
  list: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
  },
  // 머리(조건 칩·요약 등)와 첫 카드 사이.
  header: {
    marginBottom: Spacing.item,
  },
  separator: {
    height: Spacing.item,
  },
  loading: {
    marginTop: AcgLayout.emptyStateTop,
  },
  footerLoading: {
    marginVertical: AcgLayout.communityCardGap,
  },
  footerButton: {
    alignItems: 'center',
    paddingTop: AcgLayout.titleDescriptionGap,
  },
  emptyContainer: {
    marginTop: AcgLayout.emptyStateTop,
    alignItems: 'center',
    gap: AcgLayout.titleDescriptionGap,
  },
  emptyText: {
    ...AcgType.body,
    color: Acg.textMuted,
    textAlign: 'center',
  },
  textButton: {
    minHeight: AcgPillButton.minHeight,
    paddingHorizontal: Spacing.item,
    justifyContent: 'center',
  },
  textButtonLabel: {
    ...AcgType.control,
    color: Acg.ink,
    textDecorationLine: 'underline',
  },
});

export default observer(PublicTripListView);
