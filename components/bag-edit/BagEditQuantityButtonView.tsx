import { FC } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import PretendardText from '@/components/PretendardText';
import { Acg, AcgRadius, AcgType } from '@/constants/DesignTokens';
import app from '@/model/app/App';

interface Props {
  name: string;
  quantity: number;
  expanded: boolean;
  onPress: () => void;
}

// 담은 장비의 수량 버튼(GQ-2). 누르면 행 아래에 수량 조절이 펼쳐진다.
const BagEditQuantityButtonView: FC<Props> = ({
  name,
  quantity,
  expanded,
  onPress,
}) => {
  const l10n = app.getL10n();

  return (
    <TouchableOpacity
      style={styles.touchable}
      onPress={onPress}
      activeOpacity={0.7}
      accessibilityRole='button'
      accessibilityLabel={l10n.t('gearQuantity.gearQuantity', {
        name,
        quantity,
      })}
      accessibilityState={{ expanded }}
    >
      <View style={[styles.chip, expanded && styles.chipExpanded]}>
        <PretendardText
          weight='medium'
          style={[styles.label, expanded && styles.labelExpanded]}
        >
          {l10n.t('gearQuantity.button', { quantity })}
        </PretendardText>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  // 보이는 칩보다 넓은 44pt 터치 영역.
  touchable: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chip: {
    minWidth: 44,
    minHeight: 32,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: AcgRadius.chip,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Acg.controlFill,
  },
  chipExpanded: {
    backgroundColor: Acg.ink,
  },
  label: {
    ...AcgType.control,
    color: Acg.ink,
  },
  labelExpanded: {
    color: Acg.paper,
  },
});

export default BagEditQuantityButtonView;
