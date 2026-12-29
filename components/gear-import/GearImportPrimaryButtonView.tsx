import { FC } from 'react';
import { StyleSheet, TouchableOpacity } from 'react-native';
import PretendardText from '@/components/PretendardText';
import { Acg, AcgType, Radius } from '@/constants/DesignTokens';

interface Props {
  label: string;
  onPress: () => void;
  disabled: boolean;
  busy: boolean;
}

// 화면당 하나인 라임 주 액션(HM-8). 두 단계가 같은 버튼을 쓴다.
const GearImportPrimaryButtonView: FC<Props> = ({
  label,
  onPress,
  disabled,
  busy,
}) => {
  return (
    <TouchableOpacity
      style={[styles.button, disabled && styles.disabled]}
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.7}
      accessibilityRole='button'
      accessibilityState={{ disabled, busy }}
    >
      <PretendardText style={styles.label} weight='semibold'>
        {label}
      </PretendardText>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  button: {
    minHeight: 52,
    borderRadius: Radius.pill,
    backgroundColor: Acg.lime,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  disabled: {
    opacity: 0.5,
  },
  label: {
    ...AcgType.control,
    color: Acg.ink,
    textAlign: 'center',
  },
});

export default GearImportPrimaryButtonView;
