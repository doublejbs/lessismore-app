import { FC } from 'react';
import { StyleSheet, View } from 'react-native';
import { observer } from 'mobx-react-lite';
import PretendardText from '@/components/PretendardText';
import AcgDisplayText from '@/components/acg/AcgDisplayText';
import { Acg, AcgType } from '@/constants/DesignTokens';
import PublicTrip from '@/model/trip-exchange/PublicTrip';
import app from '@/model/app/App';
import TripExchangeCategoryBarView from './TripExchangeCategoryBarView';

interface Props {
  trip: PublicTrip;
}

// 여행 상세 요약(TX-5) — 총 무게 + 카테고리별 무게 분해. 배낭 상세 요약과 같은 문법이다.
const TripExchangeSummaryView: FC<Props> = ({ trip }) => {
  return (
    <View style={styles.wrap}>
      <View style={styles.weightBlock}>
        <PretendardText style={styles.label}>
          {app.getL10n().t('bagDetail.totalWeight')}
        </PretendardText>
        <AcgDisplayText style={styles.value}>{trip.getWeightLabel()}</AcgDisplayText>
      </View>
      <TripExchangeCategoryBarView shares={trip.getCategoryShares()} />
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
});

export default observer(TripExchangeSummaryView);
