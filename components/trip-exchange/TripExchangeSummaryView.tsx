import { FC } from 'react';
import { StyleSheet, View } from 'react-native';
import { observer } from 'mobx-react-lite';
import PretendardText from '@/components/PretendardText';
import AcgDisplayText from '@/components/acg/AcgDisplayText';
import { Acg, AcgType } from '@/constants/DesignTokens';
import GearFilter from '@/model/gear/GearFilter';
import {
  GEAR_FILTER_NAMES,
  getGearFilterName,
} from '@/model/gear/GearFilterName';
import PublicTrip, {
  PUBLIC_TRIP_BASE_KEY,
} from '@/model/trip-exchange/PublicTrip';
import app from '@/model/app/App';

interface Props {
  trip: PublicTrip;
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

const getCategoryLabel = (category: string) => {
  if (category === PUBLIC_TRIP_BASE_KEY) {
    return app.getL10n().t('bagDetail.summary.base');
  }

  return GEAR_FILTER_NAMES[category as GearFilter]
    ? getGearFilterName(category as GearFilter)
    : app.getL10n().t('category.etc');
};

// 여행 상세 요약(TX-5) — 총 무게 + 카테고리별 무게 분해. 배낭 상세 요약과 같은 문법이다.
const TripExchangeSummaryView: FC<Props> = ({ trip }) => {
  const shares = trip.getCategoryShares();

  return (
    <View style={styles.wrap}>
      <View style={styles.weightBlock}>
        <PretendardText style={styles.label}>
          {app.getL10n().t('bagDetail.totalWeight')}
        </PretendardText>
        <AcgDisplayText style={styles.value}>{trip.getWeightLabel()}</AcgDisplayText>
      </View>
      {shares.length > 0 && (
        <>
          <View style={styles.bar}>
            {shares.map((share, index) => (
              <View
                key={share.category}
                style={{
                  flex: share.percentage,
                  backgroundColor: PALETTE[index % PALETTE.length],
                }}
              />
            ))}
          </View>
          <View style={styles.legend}>
            {shares.map((share, index) => (
              <View key={share.category} style={styles.legendItem}>
                <View
                  style={[
                    styles.dot,
                    { backgroundColor: PALETTE[index % PALETTE.length] },
                  ]}
                />
                <PretendardText style={styles.legendText}>
                  {`${getCategoryLabel(share.category)} ${Math.round(share.percentage)}%`}
                </PretendardText>
              </View>
            ))}
          </View>
        </>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    marginTop: 12,
    gap: 12,
  },
  weightBlock: {
    gap: 2,
  },
  label: {
    ...AcgType.meta,
    color: Acg.textMuted,
  },
  value: {
    ...AcgType.displayLarge,
    color: Acg.ink,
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
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    ...AcgType.meta,
    color: Acg.textMuted,
  },
});

export default observer(TripExchangeSummaryView);
