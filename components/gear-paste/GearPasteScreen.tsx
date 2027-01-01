import { FC, useRef, useState } from 'react';
import {
  Platform,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { observer } from 'mobx-react-lite';
import { useNavigation, useRouter } from 'expo-router';
import { usePreventRemove } from 'expo-router/build/react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import PretendardText from '@/components/PretendardText';
import AlertView from '@/components/alert/AlertView';
import LogInView from '@/components/login/LogInView';
import ToastView from '@/components/toast/ToastView';
import SheetGrabberView from '@/components/ui/SheetGrabberView';
import { Acg, AcgLayout, AcgType } from '@/constants/DesignTokens';
import app from '@/model/app/App';
import { GearImportSaveResult } from '@/model/gear-import/GearImportReview';
import GearPaste from '@/model/gear-paste/GearPaste';
import GearPasteStep from '@/model/gear-paste/GearPasteStep';
import GearPasteReviewView from './GearPasteReviewView';
import GearPasteTextView from './GearPasteTextView';

interface Props {
  gearPaste: GearPaste;
}

const IS_IOS = Platform.OS === 'ios';
// 하단 주 버튼 위에 띄운다.
const TOAST_BOTTOM = 100;

/** 목록 붙여넣기 화면(GE-12) — 글 입력과 확인 두 단계를 한 시트에서 이어 보여 준다. */
const GearPasteScreen: FC<Props> = ({ gearPaste }) => {
  const router = useRouter();
  const navigation = useNavigation();
  const { height: windowHeight } = useWindowDimensions();
  const [sheetHeight, setSheetHeight] = useState(0);
  // 이동을 정한 뒤에는 `usePreventRemove`가 아직 막고 있어도 ref로 통과시킨다.
  const leavingRef = useRef(false);
  const l10n = app.getL10n();
  const review = gearPaste.getReview();
  const isSaving = review.isSaving();
  const isReview = gearPaste.getStep() === GearPasteStep.Review;
  // iOS 시트는 화면 위쪽을 비우고 뜬다. 그만큼 더해야 키보드가 가리는 높이가 맞는다.
  const sheetTop =
    IS_IOS && sheetHeight > 0 ? Math.max(windowHeight - sheetHeight, 0) : 0;

  usePreventRemove(isSaving || gearPaste.hasUnsavedList(), ({ data }) => {
    if (leavingRef.current) {
      navigation.dispatch(data.action);

      return;
    }

    if (isSaving) {
      return;
    }

    app.getAlertManager()?.show({
      message: l10n.t('gearPaste.discard.message'),
      confirmText: l10n.t('gearPaste.discard.confirm'),
      cancelText: l10n.t('gearPaste.discard.cancel'),
      onConfirm: async () => {
        navigation.dispatch(data.action);
      },
    });
  });

  const handleRead = async () => {
    const link = await gearPaste.read();

    if (link === null) {
      return;
    }

    // 웹은 LighterPack 목록을 받을 수 없다(GE-10).
    if (Platform.OS === 'web') {
      app.getToastManager()?.show({
        message: l10n.t('gearPaste.text.lighterPackAppOnly'),
      });

      return;
    }

    leavingRef.current = true;
    router.replace({ pathname: '/gear-import', params: { link } });
  };

  const getDoneMessage = (result: GearImportSaveResult) => {
    if (result.bagId) {
      return l10n.t('gearImport.doneWithTrip', { count: result.selectedCount });
    }

    if (result.createdCount === 0) {
      return l10n.t('gearImport.doneAllExisting');
    }

    return l10n.t('gearImport.done', { count: result.createdCount });
  };

  const handleSave = async () => {
    const result = await gearPaste.save();

    if (!result) {
      return;
    }

    leavingRef.current = true;
    app.getToastManager()?.show({ message: getDoneMessage(result) });

    if (result.bagId) {
      router.replace(`/bag/${result.bagId}`);
    } else {
      // 창고에서 들어왔으면 그 창고로 돌아가고, 홈에서 들어왔으면 이 화면을 창고로 바꾼다.
      router.dismissTo('/warehouse');
    }
  };

  return (
    <>
      <SafeAreaView
        style={styles.container}
        onLayout={({ nativeEvent }) =>
          setSheetHeight(nativeEvent.layout.height)
        }
        edges={
          Platform.OS === 'android'
            ? ['top', 'bottom', 'left', 'right']
            : ['bottom', 'left', 'right']
        }
      >
        <SheetGrabberView />
        <View style={[styles.header, isReview && styles.headerWithBack]}>
          {isReview ? (
            <TouchableOpacity
              style={[styles.iconButton, review.isLocked() && styles.disabled]}
              onPress={() => gearPaste.backToText()}
              disabled={review.isLocked()}
              accessibilityRole='button'
              accessibilityLabel={l10n.t('gearPaste.editText')}
              accessibilityState={{ disabled: review.isLocked() }}
            >
              <Ionicons name='chevron-back' size={24} color={Acg.ink} />
            </TouchableOpacity>
          ) : null}
          <PretendardText
            style={styles.title}
            weight='semibold'
            accessibilityRole='header'
          >
            {l10n.t(isReview ? 'gearPaste.reviewTitle' : 'gearPaste.title')}
          </PretendardText>
          <TouchableOpacity
            style={[styles.iconButton, isSaving && styles.disabled]}
            onPress={() => router.back()}
            disabled={isSaving}
            accessibilityRole='button'
            accessibilityLabel={l10n.t('common.close')}
            accessibilityState={{ disabled: isSaving }}
          >
            <Ionicons name='close' size={24} color={Acg.ink} />
          </TouchableOpacity>
        </View>

        {isReview ? (
          <GearPasteReviewView
            gearPaste={gearPaste}
            onSave={() => void handleSave()}
          />
        ) : (
          <GearPasteTextView
            gearPaste={gearPaste}
            keyboardOffset={sheetTop}
            onRead={() => void handleRead()}
          />
        )}
      </SafeAreaView>
      <LogInView logInAlertManager={app.getLogInAlertManager()!} />
      <AlertView alertManager={app.getAlertManager()!} />
      <ToastView toastManager={app.getToastManager()!} bottom={TOAST_BOTTOM} />
    </>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Acg.paper,
  },
  // 아이콘의 바깥쪽 끝을 본문 정렬선에 맞춘다(44pt 터치 영역 안쪽 여백 10).
  header: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: AcgLayout.screenPadding,
    paddingRight: AcgLayout.screenPadding - 10,
  },
  headerWithBack: {
    paddingLeft: AcgLayout.screenPadding - 10,
  },
  title: {
    ...AcgType.sectionTitle,
    flex: 1,
    color: Acg.ink,
  },
  iconButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: {
    opacity: 0.4,
  },
});

export default observer(GearPasteScreen);
