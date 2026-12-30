import { FC, Fragment } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { observer } from 'mobx-react-lite';
import AcgDisplayText from '@/components/acg/AcgDisplayText';
import PretendardText from '@/components/PretendardText';
import { Acg, AcgType } from '@/constants/DesignTokens';
import app from '@/model/app/App';
import { WeightBreakdownItem } from '@/model/weight/WeightBreakdown';
import { getWeightBreakdownLabel } from '@/model/weight/WeightBreakdownLabel';
import { formatQuantityWeight } from '@/model/gear-quantity/GearQuantityText';
import { formatCategoryWeight } from '@/model/weight/WeightText';

interface Props {
  item: WeightBreakdownItem;
  color: string;
}

const NBSP = '\u00A0';

const DOT_SIZE = 8;
const DOT_GAP = 8;

// `100%`가 들어가는 폭. 행마다 비중 자릿수가 달라도 무게의 오른쪽 끝이 맞는다.
const PERCENTAGE_MIN_WIDTH = 36;

// 무게(AcgDisplayText)와 같은 확대 상한 — 두 숫자 열이 이름 자리를 다 차지하지 않게 한다.
const NUMBER_MAX_SCALE = 1.5;

const toUnbreakable = (text: string) => {
  return text.replace(/ /g, NBSP);
};

// 구성표의 한 행(WB-1). 행 전체를 접근성 요소 하나로 읽는다.
const WeightBreakdownRowView: FC<Props> = ({ item, color }) => {
  const { fontScale } = useWindowDimensions();
  const label = getWeightBreakdownLabel(item.category);
  const weight = formatCategoryWeight(item.weight);
  const percentage = `${Math.round(item.percentage)}%`;
  const parts = item.parts.map(part => ({
    category: part.category,
    label: getWeightBreakdownLabel(part.category),
    weight: formatQuantityWeight(
      part.weight,
      part.quantity,
      formatCategoryWeight
    ),
  }));
  // 줄은 구분점 뒤에서만 바뀐다 — 점이 다음 줄 맨 앞에 오지 않게 한다.
  const separator = app
    .getL10n()
    .t('common.metaSeparator')
    .replace(/^ /, NBSP);

  return (
    <View
      style={styles.row}
      accessible
      accessibilityLabel={[
        label,
        weight,
        percentage,
        ...parts.map(part => `${part.label} ${part.weight}`),
      ].join(', ')}
    >
      <View style={styles.main}>
        <View
          style={[styles.dot, { backgroundColor: color }]}
          accessibilityElementsHidden
          importantForAccessibility='no'
        />
        <PretendardText style={styles.name}>{label}</PretendardText>
        <AcgDisplayText style={styles.weight}>{weight}</AcgDisplayText>
        <PretendardText
          style={[
            styles.percentage,
            {
              minWidth:
                PERCENTAGE_MIN_WIDTH * Math.min(fontScale, NUMBER_MAX_SCALE),
            },
          ]}
          maxFontSizeMultiplier={NUMBER_MAX_SCALE}
        >
          {percentage}
        </PretendardText>
      </View>
      {parts.length > 0 ? (
        <PretendardText style={styles.parts}>
          {parts.map((part, index) => (
            <Fragment key={part.category}>
              {index > 0 ? separator : ''}
              {`${toUnbreakable(part.label)}${NBSP}`}
              <AcgDisplayText style={styles.partWeight}>
                {toUnbreakable(part.weight)}
              </AcgDisplayText>
            </Fragment>
          ))}
        </PretendardText>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    gap: 4,
  },
  main: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  dot: {
    width: DOT_SIZE,
    height: DOT_SIZE,
    borderRadius: DOT_SIZE / 2,
    marginRight: DOT_GAP,
  },
  // 폭이 모자라면 이름이 양보해 줄을 바꾼다 — 무게와 비중은 줄지 않는다.
  name: {
    ...AcgType.rowSubtitle,
    flex: 1,
    minWidth: 0,
    color: Acg.ink,
  },
  weight: {
    ...AcgType.rowSubtitle,
    flexShrink: 0,
    marginLeft: 12,
    color: Acg.ink,
    textAlign: 'right',
  },
  percentage: {
    ...AcgType.meta,
    flexShrink: 0,
    marginLeft: 12,
    color: Acg.textMuted,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  parts: {
    ...AcgType.meta,
    marginLeft: DOT_SIZE + DOT_GAP,
    color: Acg.textMuted,
  },
  partWeight: {
    ...AcgType.meta,
    color: Acg.ink,
  },
});

export default observer(WeightBreakdownRowView);
