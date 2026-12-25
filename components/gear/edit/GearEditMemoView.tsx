import { forwardRef } from 'react';
import { Platform, StyleSheet, TextInput, View } from 'react-native';
import { observer } from 'mobx-react-lite';
import GearEdit from '@/model/gear/edit/GearEdit';
import PretendardText from '@/components/PretendardText';
import KeyboardDoneAccessoryView from '@/components/ui/KeyboardDoneAccessoryView';
import { AcgType, Color, Radius } from '@/constants/DesignTokens';
import app from '@/model/app/App';

interface Props {
  gearEdit: GearEdit;
  onFocus?: () => void;
}

// 메모 최대 길이(GE-9). 글자 수 표시는 두지 않는다.
const MEMO_MAX_LENGTH = 1000;
const MEMO_MIN_LINES = 3;
const MEMO_PADDING_VERTICAL = 12;
// iOS 키보드 '완료' 바는 이 메모 입력 하나에만 붙인다 — Fabric은 같은 nativeID의 첫 입력에만 바인딩한다(GE-9).
const MEMO_ACCESSORY_ID = 'gearEditMemoAccessory';
const IS_IOS = Platform.OS === 'ios';

// 장비 메모 입력(GE-9) — 여러 줄, 최소 3줄 높이에서 내용에 맞춰 늘어난다.
const GearEditMemoView = forwardRef<TextInput, Props>(
  ({ gearEdit, onFocus }, ref) => {
    const l10n = app.getL10n();

    const handleChangeMemo = (text: string) => {
      gearEdit.setMemo(text);
    };

    return (
      <View style={styles.container}>
        <PretendardText weight='medium' style={styles.label}>
          {l10n.t('gearEdit.memo')}
        </PretendardText>
        <TextInput
          ref={ref}
          style={styles.input}
          value={gearEdit.getMemo()}
          onChangeText={handleChangeMemo}
          placeholder={l10n.t('gearEdit.memoPlaceholder')}
          placeholderTextColor={Color.textSecondary}
          multiline
          textAlignVertical='top'
          maxLength={MEMO_MAX_LENGTH}
          {...(onFocus ? { onFocus } : {})}
          {...(IS_IOS ? { inputAccessoryViewID: MEMO_ACCESSORY_ID } : {})}
        />
        <KeyboardDoneAccessoryView nativeID={MEMO_ACCESSORY_ID} />
      </View>
    );
  }
);

GearEditMemoView.displayName = 'GearEditMemoView';

const styles = StyleSheet.create({
  container: {
    flexDirection: 'column',
    gap: 6,
  },
  label: {
    ...AcgType.rowSubtitle,
  },
  // 고정 height 대신 minHeight — 최소 3줄 뒤 내용에 맞춰 늘어난다(Dynamic Type, GE-9).
  input: {
    minHeight:
      AcgType.control.lineHeight * MEMO_MIN_LINES + MEMO_PADDING_VERTICAL * 2,
    borderRadius: Radius.input,
    backgroundColor: Color.inputBg,
    paddingHorizontal: 12,
    paddingTop: MEMO_PADDING_VERTICAL,
    paddingBottom: MEMO_PADDING_VERTICAL,
    fontSize: AcgType.control.fontSize,
    lineHeight: AcgType.control.lineHeight,
    letterSpacing: AcgType.control.letterSpacing,
  },
});

export default observer(GearEditMemoView);
