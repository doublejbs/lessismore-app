import { FC, useEffect, useState } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { observer } from 'mobx-react-lite';
import PretendardText from '@/components/PretendardText';
import {
  Acg,
  AcgLayout,
  AcgPillButton,
  AcgType,
  Spacing,
} from '@/constants/DesignTokens';
import TripExchangeList from '@/model/trip-exchange/TripExchangeList';
import TripExchangeDetailSource from '@/model/trip-exchange/TripExchangeDetailSource';
import app from '@/model/app/App';
import PublicTripListView from './PublicTripListView';
import TripExchangeFilterView from './TripExchangeFilterView';

interface Props {
  list: TripExchangeList;
  bottomInset: number;
}

// 둘러보기 목록·조건 검색(TX-4). 조건 칩 → 조건 요약 한 줄 → 공유 여행 행.
const TripExchangeListView: FC<Props> = ({ list, bottomInset }) => {
  const l10n = app.getL10n();
  const pager = list.getPager();
  const summary = list.getSummary();
  // 마운트할 때 한 번만 읽는다 — 매 렌더 새 값을 넘기면 iOS가 스크롤 중에 위치를 되돌린다.
  const [initialScrollOffset] = useState(() => list.getScrollOffset());

  useEffect(() => {
    void list.initialize();
  }, [list]);

  const handleLoadMore = () => {
    void list.loadMore();
  };

  const handleRetry = () => {
    void list.reload();
  };

  const handleClearFilters = () => {
    list.clearFilters();
  };

  const handleScrollOffsetChange = (offset: number) => {
    list.saveScrollOffset(offset);
  };

  const header = (
    <View style={styles.header}>
      <TripExchangeFilterView list={list} />
      {summary ? (
        <PretendardText style={styles.summary} numberOfLines={1}>
          {summary}
        </PretendardText>
      ) : null}
    </View>
  );

  const empty = list.hasFilter() ? (
    <View style={styles.emptyContainer}>
      <PretendardText style={styles.emptyText}>
        {l10n.t('tripExchange.list.emptyFiltered')}
      </PretendardText>
      <TouchableOpacity
        style={styles.textButton}
        onPress={handleClearFilters}
        accessibilityRole='button'
      >
        <PretendardText weight='semibold' style={styles.textButtonLabel}>
          {l10n.t('tripExchange.list.clearFilters')}
        </PretendardText>
      </TouchableOpacity>
    </View>
  ) : (
    <View style={styles.emptyContainer}>
      <PretendardText style={styles.emptyText}>
        {l10n.t('tripExchange.list.emptyTitle')}
      </PretendardText>
    </View>
  );

  return (
    <PublicTripListView
      pager={pager}
      source={TripExchangeDetailSource.List}
      header={header}
      empty={empty}
      onLoadMore={handleLoadMore}
      onRetry={handleRetry}
      bottomInset={bottomInset}
      initialScrollOffset={initialScrollOffset}
      onScrollOffsetChange={handleScrollOffsetChange}
    />
  );
};

const styles = StyleSheet.create({
  header: {
    gap: Spacing.item,
    paddingBottom: 4,
  },
  summary: {
    ...AcgType.meta,
    color: Acg.textMuted,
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

export default observer(TripExchangeListView);
