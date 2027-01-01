import { FC, useRef } from 'react';
import { Platform, StyleSheet, TouchableOpacity, View } from 'react-native';
import { observer } from 'mobx-react-lite';
import { useNavigation, useRouter } from 'expo-router';
import { usePreventRemove } from 'expo-router/build/react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import PretendardText from '@/components/PretendardText';
import LogInView from '@/components/login/LogInView';
import SheetGrabberView from '@/components/ui/SheetGrabberView';
import { Acg, AcgLayout, AcgType } from '@/constants/DesignTokens';
import app from '@/model/app/App';
import GearImport from '@/model/gear-import/GearImport';
import { GearImportSaveResult } from '@/model/gear-import/GearImportReview';
import GearImportStep from '@/model/gear-import/GearImportStep';
import GearImportLinkView from './GearImportLinkView';
import GearImportReviewView from './GearImportReviewView';

interface Props {
  gearImport: GearImport;
}

/** LighterPack 목록 불러오기 화면(GE-10) — 링크 입력과 확인 두 단계를 한 시트에서 이어 보여 준다. */
const GearImportScreen: FC<Props> = ({ gearImport }) => {
  const router = useRouter();
  const navigation = useNavigation();
  // 저장이 끝난 틱에 바로 이동하므로 `usePreventRemove`가 아직 막고 있을 수 있다 — ref로 통과시킨다.
  const completedRef = useRef(false);
  const l10n = app.getL10n();
  const isSaving = gearImport.getReview().isSaving();

  // 저장 중에는 닫지 못한다(GE-10).
  usePreventRemove(isSaving, ({ data }) => {
    if (completedRef.current) {
      navigation.dispatch(data.action);
    }
  });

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
    const result = await gearImport.save();

    if (!result) {
      return;
    }

    completedRef.current = true;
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
        edges={
          Platform.OS === 'android'
            ? ['top', 'bottom', 'left', 'right']
            : ['bottom', 'left', 'right']
        }
      >
        <SheetGrabberView />
        <View style={styles.header}>
          <PretendardText
            style={styles.title}
            weight='semibold'
            accessibilityRole='header'
          >
            {l10n.t('gearImport.title')}
          </PretendardText>
          <TouchableOpacity
            style={[styles.closeButton, isSaving && styles.disabled]}
            onPress={() => router.back()}
            disabled={isSaving}
            accessibilityRole='button'
            accessibilityLabel={l10n.t('common.close')}
            accessibilityState={{ disabled: isSaving }}
          >
            <Ionicons name='close' size={24} color={Acg.ink} />
          </TouchableOpacity>
        </View>

        {gearImport.getStep() === GearImportStep.Link ? (
          <GearImportLinkView gearImport={gearImport} />
        ) : (
          <GearImportReviewView
            review={gearImport.getReview()}
            onSave={() => void handleSave()}
          />
        )}
      </SafeAreaView>
      <LogInView logInAlertManager={app.getLogInAlertManager()!} />
    </>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Acg.paper,
  },
  header: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: AcgLayout.screenPadding,
    // 아이콘의 오른쪽 끝을 본문 정렬선에 맞춘다(44pt 터치 영역 안쪽 여백 10).
    paddingRight: AcgLayout.screenPadding - 10,
  },
  title: {
    ...AcgType.sectionTitle,
    flex: 1,
    color: Acg.ink,
  },
  closeButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: {
    opacity: 0.4,
  },
});

export default observer(GearImportScreen);
