import { forwardRef } from 'react';
import { View, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import CustomGear from '@/model/gear/custom/CustomGear';
import { observer } from 'mobx-react-lite';
import PretendardText from '@/components/PretendardText';
import { AcgType, Color, Radius } from '@/constants/DesignTokens';
import useWeightInputState from '@/hooks/useWeightInputState';
import app from '@/model/app/App';
import { getWeightInputUnit } from '@/model/weight/WeightText';

interface Props {
  customGear: CustomGear;
  onFocus?: () => void;
}

const CustomGearWeightView = forwardRef<TextInput, Props>(
  ({ customGear, onFocus }, ref) => {
    const { value, handleChangeText } = useWeightInputState({
      grams: customGear.getWeight(),
      onChangeGrams: grams => customGear.setWeight(grams),
    });
    const label = app
      .getL10n()
      .t('gearEdit.weight', { unit: getWeightInputUnit() });

    return (
      <View style={styles.container}>
        <PretendardText weight='medium' style={styles.label}>
          {label}
        </PretendardText>
        <View style={styles.inputContainer}>
          <TextInput
            ref={ref}
            style={styles.input}
            onChangeText={handleChangeText}
            value={value}
            accessibilityLabel={label}
            placeholder={app.getL10n().t('gearEdit.weightPlaceholder')}
            keyboardType='numeric'
            onFocus={onFocus}
          />
          {value ? (
            <TouchableOpacity
              onPress={() => handleChangeText('')}
              style={styles.clearButton}
              accessibilityRole='button'
              accessibilityLabel={app.getL10n().t('gearEdit.clearInput')}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name='close-circle' size={20} color={Color.iconMuted} />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>
    );
  }
);

CustomGearWeightView.displayName = 'CustomGearWeightView';

const styles = StyleSheet.create({
  container: {
    flexDirection: 'column',
    gap: 12,
  },
  label: {
    ...AcgType.rowSubtitle,
  },
  inputContainer: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
  },
  input: {
    flex: 1,
    // 단일행 TextInput — 줄간을 얹지 않는다(HM-8, 안드로이드 커서 이슈).
    fontSize: AcgType.control.fontSize,
    letterSpacing: AcgType.control.letterSpacing,
    borderRadius: Radius.input,
    backgroundColor: Color.inputBg,
    borderWidth: 1,
    borderColor: Color.borderLight,
    padding: 16,
  },
  clearButton: {
    position: 'absolute',
    right: 16,
    padding: 4,
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: 28,
    minWidth: 28,
  },
});

export default observer(CustomGearWeightView);
