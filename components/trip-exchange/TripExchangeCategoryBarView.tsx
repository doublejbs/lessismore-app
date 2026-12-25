import { FC } from 'react';
import { StyleSheet, View } from 'react-native';
import PretendardText from '@/components/PretendardText';
import { Acg, AcgType } from '@/constants/DesignTokens';
import GearFilter from '@/model/gear/GearFilter';
import {
  GEAR_FILTER_NAMES,
  getGearFilterName,
} from '@/model/gear/GearFilterName';
import {
  PUBLIC_TRIP_BASE_KEY,
  PublicTripCategoryShare,
} from '@/model/trip-exchange/PublicTrip';
import app from '@/model/app/App';

interface Props {
  shares: PublicTripCategoryShare[];
  /**
   * 범례에 보일 최대 카테고리 수(무게 비중 큰 순). 없으면 전부 보이고 줄바꿈한다(상세 요약 TX-5).
   * 값이 있으면 범례를 한 줄로 두고 넘치는 몫은 잘린다(목록 카드 TX-4 — 상위 3개).
   */
  legendLimit?: number;
}

// 카테고리별 데이터 시각화 색(의미색 예외) — 배낭 상세 요약(BagDetailSummaryView)과 같은 팔레트.
const PALETTE = [
  '#4A90E2',
  '#50C878',
  '#FFD700',
  '#FF6B6B',
  '#9B59B6',
  '#FF8C00',
  '#20B2AA',
  '#FF69B4',
];

const getPaletteColor = (index: number) => {
  return PALETTE[index % PALETTE.length];
};

const getCategoryLabel = (category: string) => {
  if (category === PUBLIC_TRIP_BASE_KEY) {
    return app.getL10n().t('bagDetail.summary.base');
  }

  return GEAR_FILTER_NAMES[category as GearFilter]
    ? getGearFilterName(category as GearFilter)
    : app.getL10n().t('category.etc');
};

/**
 * 공유 여행 카테고리별 무게 막대 + 범례(TX-5 상세 요약·TX-4 목록 카드 공용). 막대 색과 범례 순서가
 * 두 자리에서 같아야 카드에서 본 색을 상세에서 그대로 찾는다.
 */
const TripExchangeCategoryBarView: FC<Props> = ({ shares, legendLimit }) => {
  if (shares.length === 0) {
    return null;
  }

  const isLimited = legendLimit !== undefined;
  const legendShares = isLimited ? shares.slice(0, legendLimit) : shares;

  return (
    <View style={styles.wrap}>
      <View style={styles.bar}>
        {shares.map((share, index) => (
          <View
            key={share.category}
            style={{
              flex: share.percentage,
              backgroundColor: getPaletteColor(index),
            }}
          />
        ))}
      </View>
      <View style={[styles.legend, isLimited && styles.legendSingleLine]}>
        {legendShares.map((share, index) => (
          <View key={share.category} style={styles.legendItem}>
            <View
              style={[styles.dot, { backgroundColor: getPaletteColor(index) }]}
            />
            <PretendardText style={styles.legendText} numberOfLines={1}>
              {`${getCategoryLabel(share.category)} ${Math.round(share.percentage)}%`}
            </PretendardText>
          </View>
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    gap: 12,
  },
  bar: {
    flexDirection: 'row',
    height: 10,
    borderRadius: 5,
    overflow: 'hidden',
    gap: 2,
  },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: 14,
    rowGap: 6,
  },
  legendSingleLine: {
    flexWrap: 'nowrap',
    overflow: 'hidden',
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    ...AcgType.meta,
    color: Acg.textMuted,
    flexShrink: 1,
  },
});

export default TripExchangeCategoryBarView;
