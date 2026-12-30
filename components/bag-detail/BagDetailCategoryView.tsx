import { FC, useRef, useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import { observer } from 'mobx-react-lite';
import Gear from '@/model/gear/Gear';
import WarehouseFilter from '@/model/warehouse/WarehouseFilter';
import BagDetailGearView from './BagDetailGearView';
import BagDetail from '@/model/bag-detail/BagDetail';
import PretendardText from '@/components/PretendardText';
import AcgDisplayText from '@/components/acg/AcgDisplayText';
import { Acg, AcgType } from '@/constants/DesignTokens';
import { getWeightSum } from '@/model/weight/WeightBreakdown';
import { formatCategoryWeight } from '@/model/weight/WeightText';

interface Props {
  category: WarehouseFilter;
  gears: Gear[];
  bagDetail: BagDetail;
  onRefReady?: (categoryFilter: string, ref: View | null) => void;
}

const BagDetailCategoryView: FC<Props> = ({
  category,
  gears,
  bagDetail,
  onRefReady,
}) => {
  const categoryRef = useRef<View>(null);
  const name = bagDetail.getCategoryName(category.getFilter());
  const weightSum = getWeightSum(gears.map(gear => gear.getWeight()));
  // 무게를 모르는 카테고리는 이름만 둔다(WB-2).
  const subtotal = weightSum > 0 ? formatCategoryWeight(weightSum) : '';

  useEffect(() => {
    if (categoryRef.current && onRefReady) {
      onRefReady(category.getFilter(), categoryRef.current);
    }
  }, [category, onRefReady]);

  return (
    <View ref={categoryRef} style={styles.container}>
      <View
        style={styles.header}
        accessible
        accessibilityLabel={[name, subtotal].filter(Boolean).join(', ')}
      >
        <PretendardText style={styles.categoryTitle} weight='bold'>
          {name}
        </PretendardText>
        {subtotal ? (
          <AcgDisplayText style={styles.subtotal}>{subtotal}</AcgDisplayText>
        ) : null}
      </View>
      <View style={styles.gearList}>
        {gears.map((gear, index) => (
          <BagDetailGearView
            key={gear.getId()}
            gear={gear}
            bagDetail={bagDetail}
            divided={index > 0}
          />
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: 8,
  },
  header: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 8,
    marginBottom: 2,
  },
  /**
   * 카테고리는 **묶음 안의 라벨**이라 섹션 제목보다 한 단 작다 — 같은 크기로 두면
   * 목록 안에 섹션이 여럿 있는 것처럼 읽힌다. 행 이름과도 크기가 갈려야 한다.
   */
  categoryTitle: {
    ...AcgType.rowSubtitle,
    color: Acg.textMuted,
  },
  subtotal: {
    ...AcgType.rowSubtitle,
    color: Acg.ink,
  },
  // 행 사이 간격은 두지 않는다 — 헤어라인이 가르고, 여백은 행 자체의 패딩이 맡는다.
  gearList: {
    gap: 0,
  },
});

export default observer(BagDetailCategoryView);
