import { FC } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { observer } from 'mobx-react-lite';
import CategoryChipView from '@/components/browse/CategoryChipView';
import { AcgLayout } from '@/constants/DesignTokens';
import TripExchangeList from '@/model/trip-exchange/TripExchangeList';
import TripExchangeNightsBucket from '@/model/trip-exchange/TripExchangeNightsBucket';
import TripExchangeSeason from '@/model/trip-exchange/TripExchangeSeason';
import { TRIP_EXCHANGE_WEIGHT_LIMITS } from '@/model/trip-exchange/TripExchangeConstants';
import {
  getNightsBucketLabel,
  getSeasonLabel,
  getWeightLimitLabel,
} from '@/model/trip-exchange/TripExchangeFormat';
import app from '@/model/app/App';

interface Props {
  list: TripExchangeList;
}

const SEASONS = Object.values(TripExchangeSeason);
const NIGHTS_BUCKETS = Object.values(TripExchangeNightsBucket);

// 조건 칩 세 줄(TX-4) — 계절·박수·총 무게 상한. 공용 칩 문법, 줄마다 가로 스크롤.
const TripExchangeFilterView: FC<Props> = ({ list }) => {
  const l10n = app.getL10n();

  return (
    <View style={styles.container}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipRow}
        accessibilityLabel={l10n.t('tripExchange.list.filterSeason')}
      >
        {SEASONS.map(season => (
          <CategoryChipView
            key={season}
            label={getSeasonLabel(season)}
            selected={list.getSeason() === season}
            onPress={() => list.selectSeason(season)}
          />
        ))}
      </ScrollView>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipRow}
        accessibilityLabel={l10n.t('tripExchange.list.filterNights')}
      >
        {NIGHTS_BUCKETS.map(bucket => (
          <CategoryChipView
            key={bucket}
            label={getNightsBucketLabel(bucket)}
            selected={list.getNightsBucket() === bucket}
            onPress={() => list.selectNightsBucket(bucket)}
          />
        ))}
      </ScrollView>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipRow}
        accessibilityLabel={l10n.t('tripExchange.list.filterWeight')}
      >
        {TRIP_EXCHANGE_WEIGHT_LIMITS.map(limit => (
          <CategoryChipView
            key={limit}
            label={getWeightLimitLabel(limit)}
            selected={list.getMaxWeight() === limit}
            onPress={() => list.selectMaxWeight(limit)}
          />
        ))}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: AcgLayout.chipGap,
  },
  chipRow: {
    gap: AcgLayout.chipGap,
  },
});

export default observer(TripExchangeFilterView);
