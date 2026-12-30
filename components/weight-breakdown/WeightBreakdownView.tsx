import { FC } from 'react';
import { StyleSheet, View } from 'react-native';
import { WeightBreakdown } from '@/model/weight/WeightBreakdown';
import WeightBreakdownBarView from './WeightBreakdownBarView';
import { getWeightBreakdownColor } from './WeightBreakdownColor';
import WeightBreakdownRowView from './WeightBreakdownRowView';

interface Props {
  breakdown: WeightBreakdown;
}

// 무게 막대 + 카테고리별 구성표(WB-1). 무게를 하나도 모르면 그리지 않는다.
const WeightBreakdownView: FC<Props> = ({ breakdown }) => {
  if (breakdown.totalWeight <= 0) {
    return null;
  }

  return (
    <View style={styles.wrap}>
      <WeightBreakdownBarView items={breakdown.items} />
      <View style={styles.table}>
        {breakdown.items.map((item, index) => (
          <WeightBreakdownRowView
            key={item.category}
            item={item}
            color={getWeightBreakdownColor(index)}
          />
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    gap: 16,
  },
  table: {
    gap: 8,
  },
});

export default WeightBreakdownView;
