import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Keyboard } from 'react-native';
import { useRouter } from 'expo-router';
import app from '@/model/app/App';
import { BagLocation } from '@/model/bag-destination/BagLocation';
import { confirmDestinationRemoval } from './ConfirmDestinationRemoval';

interface Params {
  onConfirm: (location: BagLocation) => Promise<void>;
  onClear: (() => Promise<void>) | undefined;
  onDone: (() => void) | undefined;
}

// 해외판 여행지 저장·삭제(L10N-15) — 끝나야 닫고, 실패하면 열린 채 둔다(DST-6).
const useOverseasDestinationSave = ({ onConfirm, onClear, onDone }: Params) => {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const mountedRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
    };
  }, []);

  const isSaving = useCallback(() => savingRef.current, []);

  // 저장 중 추가 탭은 무시한다. 안드로이드 뒤로 가기로 먼저 닫혔으면 back()을 또 부르지 않는다.
  // `task`가 false를 돌려주면 아무것도 저장하지 않은 것이라 닫지 않는다.
  const runTask = useCallback(
    async (task: () => Promise<boolean>, errorKey: string) => {
      if (savingRef.current) {
        return;
      }

      savingRef.current = true;
      setSaving(true);
      Keyboard.dismiss();

      try {
        const isDone = await task();

        if (isDone && mountedRef.current) {
          router.back();
        }
      } catch (error) {
        console.error('해외판 여행지 저장·삭제 실패:', error); // l10n-ignore: 개발자 로그

        if (mountedRef.current) {
          Alert.alert(
            app.getL10n().t('common.error'),
            app.getL10n().t(errorKey)
          );
        }
      } finally {
        savingRef.current = false;

        if (mountedRef.current) {
          setSaving(false);
        }
      }
    },
    [router]
  );

  // `readLocation`이 null이면 저장할 수 없는 자리다.
  const save = useCallback(
    async (readLocation: () => Promise<BagLocation | null>) => {
      await runTask(async () => {
        const location = await readLocation();

        // 좌표를 읽는 사이에 화면이 닫혔으면 저장하지 않는다.
        if (!location || !mountedRef.current) {
          return false;
        }

        await onConfirm(location);
        onDone?.();

        return true;
      }, 'bagDestination.saveFailed');
    },
    [onConfirm, onDone, runTask]
  );

  const handleRemove = useCallback(() => {
    if (!onClear || savingRef.current) {
      return;
    }

    // 풀스크린 모달이라 토스트가 가려지므로 시스템 Alert로 알린다.
    if (app.getNetworkStatus().isOffline()) {
      Alert.alert(
        app.getL10n().t('common.alert'),
        app.getL10n().t('offline.toast.onlineOnly')
      );

      return;
    }

    confirmDestinationRemoval(() =>
      runTask(async () => {
        await onClear();

        return true;
      }, 'bagDestination.overseas.removeFailed')
    );
  }, [onClear, runTask]);

  const handleClose = useCallback(() => {
    if (!savingRef.current) {
      router.back();
    }
  }, [router]);

  return { saving, isSaving, save, handleRemove, handleClose };
};

export default useOverseasDestinationSave;
