import { FC } from 'react';
import { Keyboard, View, TouchableOpacity, StyleSheet } from 'react-native';
import { observer } from 'mobx-react-lite';
import CustomGear from '@/model/gear/custom/CustomGear';
import PretendardText from '@/components/PretendardText';
import { Acg, AcgType, Color, Spacing } from '@/constants/DesignTokens';
import app from '@/model/app/App';

const ERROR_RED = '#FF3B30';
const SECONDARY_MIN_HEIGHT = 44;

interface Props {
  customGear: CustomGear;
  onAddAnother: () => void;
}

const CustomGearConfirmView: FC<Props> = ({ customGear, onAddAnother }) => {
  const errorMessage = customGear.getErrorMessage();
  const isLoading = customGear.isLoading();
  const isNameEmpty = customGear.getName().trim().length === 0;
  const isDisabled = isNameEmpty || isLoading;
  const addAnotherLabel = app.getL10n().t('gearEdit.saveAndAddAnother');

  // 비로그인이면 저장 대신 로그인 모달이 뜬다 — 키보드가 시트를 가리지 않게 내린다.
  const dismissKeyboardForLogIn = () => {
    if (!customGear.isLoggedIn()) {
      Keyboard.dismiss();
    }
  };

  const handleClickConfirm = async () => {
    dismissKeyboardForLogIn();
    await customGear.register();
  };

  const handleClickAddAnother = async () => {
    dismissKeyboardForLogIn();

    if (await customGear.registerAndAddAnother()) {
      onAddAnother();
    }
  };

  return (
    <View style={styles.container}>
      {errorMessage && (
        <PretendardText style={styles.errorMessage}>
          {errorMessage}
        </PretendardText>
      )}
      <TouchableOpacity
        style={[
          styles.addAnotherButton,
          isNameEmpty && styles.confirmButtonDisabled,
        ]}
        onPress={handleClickAddAnother}
        disabled={isDisabled}
        accessibilityRole='button'
        accessibilityLabel={addAnotherLabel}
        accessibilityState={{ disabled: isDisabled, busy: isLoading }}
      >
        <PretendardText weight='semibold' style={styles.addAnotherButtonText}>
          {addAnotherLabel}
        </PretendardText>
      </TouchableOpacity>
      <TouchableOpacity
        style={[
          styles.confirmButton,
          isNameEmpty && styles.confirmButtonDisabled,
        ]}
        onPress={handleClickConfirm}
        disabled={isDisabled}
        accessibilityRole='button'
        accessibilityLabel={app.getL10n().t('common.confirm')}
        accessibilityState={{ disabled: isDisabled, busy: isLoading }}
      >
        <PretendardText weight='semibold' style={styles.confirmButtonText}>
          {app.getL10n().t('common.confirm')}
        </PretendardText>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'column',
    gap: Spacing.item,
  },
  errorMessage: {
    width: '100%',
    textAlign: 'center',
    color: ERROR_RED,
  },
  // 보조 액션 — 흰 면 + 잉크 테두리 알약(SearchEmptyCustomAddView의 보조 버튼과 같은 값).
  addAnotherButton: {
    width: '100%',
    minHeight: SECONDARY_MIN_HEIGHT,
    borderRadius: SECONDARY_MIN_HEIGHT,
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: Acg.ink,
    backgroundColor: Acg.paper,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addAnotherButtonText: {
    ...AcgType.control,
    color: Acg.ink,
    textAlign: 'center',
  },
  confirmButton: {
    width: '100%',
    backgroundColor: Color.textPrimary,
    minHeight: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmButtonDisabled: {
    opacity: 0.4,
  },
  confirmButtonText: {
    color: Color.background,
    textAlign: 'center',
  },
});

export default observer(CustomGearConfirmView);
