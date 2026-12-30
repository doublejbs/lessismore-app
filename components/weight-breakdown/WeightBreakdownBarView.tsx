import { FC } from 'react';
import { StyleSheet, View } from 'react-native';
import { WeightBreakdownItem } from '@/model/weight/WeightBreakdown';
import { getWeightBreakdownColor } from './WeightBreakdownColor';

interface Props {
  items: readonly WeightBreakdownItem[];
}

// 카테고리별 무게 막대 — 여행 상세·둘러보기 상세·둘러보기 카드가 함께 쓴다.
const WeightBreakdownBarView: FC<Props> = ({ items }) => {
  return (
    <View style={styles.bar}>
      {items.map((item, index) => (
        <View
          key={item.category}
          style={{
            flex: item.percentage,
            backgroundColor: getWeightBreakdownColor(index),
          }}
        />
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    height: 10,
    borderRadius: 5,
    overflow: 'hidden',
    gap: 2,
  },
});

export default WeightBreakdownBarView;
