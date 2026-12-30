import { FC } from 'react';
import { StyleSheet, View } from 'react-native';
import { observer } from 'mobx-react-lite';
import PretendardText from '@/components/PretendardText';
import WeightBreakdownBarView from '@/components/weight-breakdown/WeightBreakdownBarView';
import { getWeightBreakdownColor } from '@/components/weight-breakdown/WeightBreakdownColor';
import { Acg, AcgType } from '@/constants/DesignTokens';
import { WeightBreakdownItem } from '@/model/weight/WeightBreakdown';
import { getWeightBreakdownLabel } from '@/model/weight/WeightBreakdownLabel';

interface Props {
  items: readonly WeightBreakdownItem[];
  // 범례에 보일 최대 카테고리 수(무게 비중 큰 순). 한 줄로 두고 넘치는 몫은 잘린다.
  legendLimit: number;
}

/**
 * 목록 카드(TX-4)의 카테고리별 무게 막대 + 비중 범례. 막대와 색 순서는 상세의 구성표(WB-1)와
 * 같아야 카드에서 본 색을 상세에서 그대로 찾는다.
 */
const TripExchangeCategoryBarView: FC<Props> = ({ items, legendLimit }) => {
  if (items.length === 0) {
    return null;
  }

  return (
    <View style={styles.wrap}>
      <WeightBreakdownBarView items={items} />
      <View style={styles.legend}>
        {items.slice(0, legendLimit).map((item, index) => (
          <View key={item.category} style={styles.legendItem}>
            <View
              style={[
                styles.dot,
                { backgroundColor: getWeightBreakdownColor(index) },
              ]}
            />
            <PretendardText style={styles.legendText} numberOfLines={1}>
              {`${getWeightBreakdownLabel(item.category)} ${Math.round(item.percentage)}%`}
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
  legend: {
    flexDirection: 'row',
    flexWrap: 'nowrap',
    columnGap: 14,
    rowGap: 6,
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

export default observer(TripExchangeCategoryBarView);
