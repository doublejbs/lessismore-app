import { FC } from 'react';
import {
  AccessibilityActionEvent,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AcgDisplayText from '@/components/acg/AcgDisplayText';
import PretendardText from '@/components/PretendardText';
import { Acg, AcgRadius, AcgType } from '@/constants/DesignTokens';
import app from '@/model/app/App';
import {
  MAX_GEAR_QUANTITY,
  MIN_GEAR_QUANTITY,
} from '@/model/gear-quantity/GearQuantities';

interface Props {
  name: string;
  quantity: number;
  onChange: (difference: number) => void;
}

const BUTTON_SIZE = 44;
const DISABLED_OPACITY = 0.3;

// 행 아래에 펼쳐지는 수량 조절(GQ-2). 스크린 리더에는 조절 가능한 요소 하나로 읽힌다.
const BagEditQuantityStepperView: FC<Props> = ({
  name,
  quantity,
  onChange,
}) => {
  const l10n = app.getL10n();
  const isMin = quantity <= MIN_GEAR_QUANTITY;
  const isMax = quantity >= MAX_GEAR_QUANTITY;

  const handlePressDecrease = () => {
    onChange(-1);
  };

  const handlePressIncrease = () => {
    onChange(1);
  };

  const handleAccessibilityAction = (event: AccessibilityActionEvent) => {
    onChange(event.nativeEvent.actionName === 'increment' ? 1 : -1);
  };

  return (
    <View
      style={styles.container}
      accessible
      accessibilityRole='adjustable'
      accessibilityLabel={`${name} ${l10n.t('gearQuantity.label')}`}
      accessibilityValue={{
        min: MIN_GEAR_QUANTITY,
        max: MAX_GEAR_QUANTITY,
        now: quantity,
        text: l10n.t('gearQuantity.button', { quantity }),
      }}
      accessibilityActions={[
        { name: 'increment', label: l10n.t('gearQuantity.increase') },
        { name: 'decrement', label: l10n.t('gearQuantity.decrease') },
      ]}
      onAccessibilityAction={handleAccessibilityAction}
    >
      <PretendardText style={styles.label}>
        {l10n.t('gearQuantity.label')}
      </PretendardText>
      <View style={styles.controls}>
        <TouchableOpacity
          style={[styles.button, isMin && styles.buttonDisabled]}
          onPress={handlePressDecrease}
          disabled={isMin}
          activeOpacity={0.7}
          accessibilityRole='button'
          accessibilityLabel={l10n.t('gearQuantity.decrease')}
        >
          <Ionicons name='remove' size={20} color={Acg.ink} />
        </TouchableOpacity>
        <AcgDisplayText style={styles.value}>{String(quantity)}</AcgDisplayText>
        <TouchableOpacity
          style={[styles.button, isMax && styles.buttonDisabled]}
          onPress={handlePressIncrease}
          disabled={isMax}
          activeOpacity={0.7}
          accessibilityRole='button'
          accessibilityLabel={l10n.t('gearQuantity.increase')}
        >
          <Ionicons name='add' size={20} color={Acg.ink} />
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 8,
    paddingLeft: 16,
    paddingRight: 8,
    marginBottom: 8,
    borderRadius: AcgRadius.thumb,
    backgroundColor: Acg.controlFill,
  },
  label: {
    ...AcgType.control,
    color: Acg.ink,
    flexShrink: 1,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  button: {
    width: BUTTON_SIZE,
    height: BUTTON_SIZE,
    borderRadius: BUTTON_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Acg.paper,
  },
  buttonDisabled: {
    opacity: DISABLED_OPACITY,
  },
  value: {
    ...AcgType.sectionTitle,
    minWidth: 44,
    textAlign: 'center',
  },
});

export default BagEditQuantityStepperView;
