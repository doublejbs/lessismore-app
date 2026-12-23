import { FC } from 'react';
import {
  StyleSheet,
  TextInput,
  TextInputProps,
  TouchableOpacity,
  View,
} from 'react-native';
import { observer } from 'mobx-react-lite';
import { Ionicons } from '@expo/vector-icons';
import { Acg, AcgRadius, AcgType, Color } from '@/constants/DesignTokens';
import app from '@/model/app/App';

interface Props extends TextInputProps {
  value: string;
  onChangeText: (value: string) => void;
  accessibilityLabel: string;
}

const CLEAR_BUTTON_SIZE = 44;

// 지우기(×)가 붙는 단일행 입력 — 링크 입력과 여행 이름이 함께 쓴다.
const GearImportTextFieldView: FC<Props> = ({
  value,
  onChangeText,
  editable = true,
  ...props
}) => {
  return (
    <View style={styles.container}>
      <TextInput
        {...props}
        style={styles.input}
        value={value}
        onChangeText={onChangeText}
        editable={editable}
        placeholderTextColor={Acg.textMuted}
      />
      {value !== '' && editable ? (
        <TouchableOpacity
          style={styles.clearButton}
          onPress={() => onChangeText('')}
          accessibilityRole='button'
          accessibilityLabel={app.getL10n().t('gearEdit.clearInput')}
        >
          <Ionicons name='close-circle' size={20} color={Color.iconMuted} />
        </TouchableOpacity>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: AcgRadius.thumb,
    backgroundColor: Acg.controlFill,
  },
  // 단일행 입력에는 줄간을 얹지 않는다(HM-8, 안드로이드 커서 이슈).
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: 52,
    paddingLeft: 16,
    paddingRight: 4,
    paddingVertical: 12,
    fontFamily: 'Pretendard-Regular',
    fontSize: AcgType.control.fontSize,
    letterSpacing: AcgType.control.letterSpacing,
    color: Acg.ink,
  },
  clearButton: {
    width: CLEAR_BUTTON_SIZE,
    height: CLEAR_BUTTON_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default observer(GearImportTextFieldView);
