import { FC, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { observer } from 'mobx-react-lite';
import { Ionicons } from '@expo/vector-icons';
import PretendardText from '@/components/PretendardText';
import GearImportPrimaryButtonView from '@/components/gear-import/GearImportPrimaryButtonView';
import KeyboardDoneAccessoryView from '@/components/ui/KeyboardDoneAccessoryView';
import {
  Acg,
  AcgLayout,
  AcgPillButton,
  AcgRadius,
  AcgType,
} from '@/constants/DesignTokens';
import app from '@/model/app/App';
import GearPaste from '@/model/gear-paste/GearPaste';
import GearPasteReadError from '@/model/gear-paste/GearPasteReadError';

interface Props {
  gearPaste: GearPaste;
  // 시트 위쪽의 빈 높이. 키보드가 가리는 높이를 셀 때 더한다.
  keyboardOffset: number;
  onRead: () => void;
}

const IS_IOS = Platform.OS === 'ios';
const TEXT_ACCESSORY_ID = 'gearPasteTextAccessory';

const ERROR_MESSAGE_KEYS: Record<GearPasteReadError, string> = {
  [GearPasteReadError.Empty]: 'gearPaste.text.empty',
  [GearPasteReadError.Network]: 'gearPaste.text.network',
};

/** 1단계 — 목록 붙여넣기(GE-12). 입력칸이 남는 높이를 채워 주 버튼이 늘 키보드 위에 보인다. */
const GearPasteTextView: FC<Props> = ({
  gearPaste,
  keyboardOffset,
  onRead,
}) => {
  const [isPasting, setIsPasting] = useState(false);
  const l10n = app.getL10n();
  const isReading = gearPaste.isReading();
  const readError = gearPaste.getReadError();

  const handlePaste = async () => {
    if (isPasting) {
      return;
    }

    setIsPasting(true);

    try {
      if (!(await gearPaste.pasteClipboard())) {
        app.getToastManager()?.show({
          message: l10n.t('gearPaste.text.clipboardEmpty'),
        });
      }
    } catch {
      app.getToastManager()?.show({
        message: l10n.t('gearPaste.text.clipboardFailed'),
      });
    } finally {
      setIsPasting(false);
    }
  };

  const handleRead = () => {
    Keyboard.dismiss();
    onRead();
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.select({
        ios: 'padding',
        android: 'height',
        default: undefined,
      })}
      keyboardVerticalOffset={keyboardOffset}
    >
      <View style={styles.content}>
        <PretendardText style={styles.guide}>
          {l10n.t('gearPaste.text.guide')}
        </PretendardText>

        <TextInput
          style={styles.input}
          value={gearPaste.getText()}
          onChangeText={value => gearPaste.setText(value)}
          editable={!isReading}
          placeholder={l10n.t('gearPaste.text.placeholder')}
          placeholderTextColor={Acg.textMuted}
          accessibilityLabel={l10n.t('gearPaste.text.label')}
          multiline
          textAlignVertical='top'
          autoCapitalize='none'
          autoCorrect={false}
          {...(IS_IOS ? { inputAccessoryViewID: TEXT_ACCESSORY_ID } : {})}
        />

        {readError ? (
          <PretendardText
            style={styles.error}
            accessibilityRole='alert'
            accessibilityLiveRegion='polite'
          >
            {l10n.t(ERROR_MESSAGE_KEYS[readError])}
          </PretendardText>
        ) : null}

        <TouchableOpacity
          style={[styles.pasteButton, isReading && styles.disabled]}
          onPress={() => void handlePaste()}
          disabled={isReading || isPasting}
          activeOpacity={0.7}
          accessibilityRole='button'
          accessibilityState={{ disabled: isReading || isPasting }}
        >
          <View style={styles.pasteContent}>
            <Ionicons name='clipboard-outline' size={18} color={Acg.ink} />
            <PretendardText style={styles.pasteText} weight='medium'>
              {l10n.t('gearPaste.text.paste')}
            </PretendardText>
          </View>
        </TouchableOpacity>

        <GearImportPrimaryButtonView
          label={l10n.t(
            isReading ? 'gearPaste.text.reading' : 'gearPaste.text.read'
          )}
          onPress={handleRead}
          disabled={!gearPaste.canRead()}
          busy={isReading}
        />
      </View>

      <KeyboardDoneAccessoryView nativeID={TEXT_ACCESSORY_ID} />
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  // 키보드가 뜨면 아래 여백이 주 버튼과 키보드 사이를 띄운다.
  content: {
    flex: 1,
    paddingHorizontal: AcgLayout.screenPadding,
    paddingTop: 8,
    paddingBottom: 12,
    gap: 12,
  },
  guide: {
    ...AcgType.body,
    color: Acg.ink,
  },
  input: {
    flex: 1,
    minHeight: 96,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 14,
    borderRadius: AcgRadius.thumb,
    backgroundColor: Acg.controlFill,
    fontFamily: 'Pretendard-Regular',
    ...AcgType.body,
    color: Acg.ink,
  },
  error: {
    ...AcgType.meta,
    color: Acg.error,
  },
  pasteButton: {
    ...AcgPillButton,
    alignSelf: 'flex-start',
    justifyContent: 'center',
    backgroundColor: Acg.controlFill,
  },
  pasteContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pasteText: {
    ...AcgType.control,
    color: Acg.ink,
  },
  disabled: {
    opacity: 0.4,
  },
});

export default observer(GearPasteTextView);
