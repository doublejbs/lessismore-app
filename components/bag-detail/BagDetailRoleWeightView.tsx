import { FC, Fragment } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { observer } from 'mobx-react-lite';
import AcgDisplayText from '@/components/acg/AcgDisplayText';
import PretendardText from '@/components/PretendardText';
import { Acg, AcgType } from '@/constants/DesignTokens';
import app from '@/model/app/App';
import BagDetail from '@/model/bag-detail/BagDetail';
import { formatRoundedTotalWeight } from '@/model/weight/WeightText';

interface Props {
  bagDetail: BagDetail;
}

// 총 무게 아래의 기본 무게·착용·소모품 한 줄(BW-2). 누르면 나누기 화면으로 간다.
const BagDetailRoleWeightView: FC<Props> = ({ bagDetail }) => {
  const l10n = app.getL10n();
  const { base, worn, consumable } = bagDetail.getRoleWeights();
  const hasRoleWeight = worn > 0 || consumable > 0;
  const readOnly = bagDetail.isReadOnly() || bagDetail.isSnapshot();

  const handlePress = () => {
    bagDetail.goToGearRole();
  };

  // 오프라인에서는 보여 줄 값이 없으면 줄도 없다 — 나누기는 온라인에서만 된다.
  if (bagDetail.isEmpty() || (readOnly && !hasRoleWeight)) {
    return null;
  }

  const parts = [
    { label: l10n.t('gearRole.baseWeight'), grams: base, visible: true },
    { label: l10n.t('gearRole.worn'), grams: worn, visible: worn > 0 },
    {
      label: l10n.t('gearRole.consumables'),
      grams: consumable,
      visible: consumable > 0,
    },
  ]
    .filter(({ visible }) => visible)
    .map(({ label, grams }) => ({
      label,
      weight: formatRoundedTotalWeight(grams),
    }));

  const text = hasRoleWeight ? (
    <PretendardText style={styles.text}>
      {parts.map(({ label, weight }, index) => (
        <Fragment key={label}>
          {index > 0 ? l10n.t('common.metaSeparator') : ''}
          {`${label} `}
          <AcgDisplayText style={styles.number}>{weight}</AcgDisplayText>
        </Fragment>
      ))}
    </PretendardText>
  ) : (
    <PretendardText style={styles.text}>
      {l10n.t('gearRole.split')}
    </PretendardText>
  );

  if (readOnly) {
    return <View style={styles.row}>{text}</View>;
  }

  return (
    <TouchableOpacity
      style={styles.row}
      onPress={handlePress}
      activeOpacity={0.7}
      accessibilityRole='button'
      accessibilityLabel={
        hasRoleWeight
          ? parts.map(({ label, weight }) => `${label} ${weight}`).join(', ')
          : l10n.t('gearRole.split')
      }
      // 값만 읽으면 무엇을 하는 버튼인지 알 수 없다.
      {...(hasRoleWeight ? { accessibilityHint: l10n.t('gearRole.split') } : {})}
    >
      {text}
      <Ionicons name='chevron-forward' size={16} color={Acg.textMuted} />
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  row: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  // 큰 글자에서는 줄을 자르지 않고 다음 줄로 넘긴다.
  text: {
    ...AcgType.rowSubtitle,
    flexShrink: 1,
    color: Acg.ink,
  },
  number: {
    ...AcgType.rowSubtitle,
    color: Acg.ink,
  },
});

export default observer(BagDetailRoleWeightView);
