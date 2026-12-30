import { FC } from 'react';
import { View, StyleSheet } from 'react-native';
import { observer } from 'mobx-react-lite';
import BagDetail from '@/model/bag-detail/BagDetail';
import PretendardText from '@/components/PretendardText';
import AcgDisplayText from '@/components/acg/AcgDisplayText';
import WeightBreakdownView from '@/components/weight-breakdown/WeightBreakdownView';
import BagDetailRoleWeightView from './BagDetailRoleWeightView';
import { Acg, AcgLayout, AcgType } from '@/constants/DesignTokens';
import app from '@/model/app/App';
import { formatTotalWeight } from '@/model/weight/WeightText';

interface Props {
  bagDetail: BagDetail;
}

const BagDetailSummaryView: FC<Props> = ({ bagDetail }) => {
  const total = formatTotalWeight(
    bagDetail.getWeightGram(),
    bagDetail.getWeight()
  );

  return (
    <View style={styles.wrap}>
      {/*
        이 화면의 주 수치다. 손그림 라임 동그라미로 두르던 것을 걷었다(2026-08-11) —
        라임은 화면당 하나(하단 주 액션)이고, 큰 숫자는 장식 없이도 이미 앵커다.
        라벨을 값 위에 두는 건 홈·레퍼런스의 지표 문법과 같다.
      */}
      <View style={styles.weightBlock}>
        <PretendardText style={styles.label}>{app.getL10n().t('bagDetail.totalWeight')}</PretendardText>
        <AcgDisplayText style={styles.value}>{total}</AcgDisplayText>
        <BagDetailRoleWeightView bagDetail={bagDetail} />
      </View>

      <WeightBreakdownView breakdown={bagDetail.getWeightBreakdown()} />
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: AcgLayout.screenPadding,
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

export default observer(BagDetailSummaryView);
