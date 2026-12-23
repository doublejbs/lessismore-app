import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Keyboard, Linking } from 'react-native';
import { useRouter } from 'expo-router';
import app from '@/model/app/App';
import { BagLocation } from '@/model/bag-destination/BagLocation';
import DestinationSearch from '@/model/bag-destination/DestinationSearch';
import { GeocodeResult } from '@/model/bag-destination/GeocodeResult';
import { confirmDestinationRemoval } from './ConfirmDestinationRemoval';

const OSM_COPYRIGHT_URL = 'https://www.openstreetmap.org/copyright';

interface Params {
  onConfirm: (location: BagLocation) => Promise<void>;
  onClear: (() => Promise<void>) | undefined;
  onDone: (() => void) | undefined;
}

// 해외판 여행지 검색(L10N-15) 화면 상태 — 저장·삭제가 끝나야 닫고, 실패하면 열린 채 둔다(DST-6).
const useOverseasDestinationSearchState = ({
  onConfirm,
  onClear,
  onDone,
}: Params) => {
  const router = useRouter();
  const [search] = useState(() => DestinationSearch.new());
  const [saving, setSaving] = useState(false);
  const [savingPlace, setSavingPlace] = useState<GeocodeResult | null>(null);
  const savingRef = useRef(false);
  const mountedRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
      search.cancel();
    };
  }, [search]);

  // 저장 중 추가 탭은 무시한다. 안드로이드 뒤로 가기로 먼저 닫혔으면 back()을 또 부르지 않는다.
  const runSave = useCallback(
    async (task: () => Promise<void>, errorKey: string) => {
      if (savingRef.current) {
        return;
      }

      savingRef.current = true;
      setSaving(true);
      Keyboard.dismiss();

      try {
        await task();

        if (mountedRef.current) {
          router.back();
        }
      } catch (error) {
        console.error('해외판 여행지 저장·삭제 실패:', error); // l10n-ignore: 개발자 로그

        if (mountedRef.current) {
          Alert.alert(app.getL10n().t('common.error'), app.getL10n().t(errorKey));
        }
      } finally {
        savingRef.current = false;

        if (mountedRef.current) {
          setSaving(false);
          setSavingPlace(null);
        }
      }
    },
    [router]
  );

  const handleSelectPlace = useCallback(
    async (place: GeocodeResult) => {
      if (savingRef.current) {
        return;
      }

      setSavingPlace(place);
      await runSave(async () => {
        await onConfirm({
          name: place.name,
          latitude: place.latitude,
          longitude: place.longitude,
        });
        onDone?.();
      }, 'bagDestination.saveFailed');
    },
    [onConfirm, onDone, runSave]
  );

  const handleRemove = useCallback(() => {
    if (!onClear) {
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
      runSave(onClear, 'bagDestination.overseas.removeFailed')
    );
  }, [onClear, runSave]);

  const handleClose = useCallback(() => {
    if (!savingRef.current) {
      router.back();
    }
  }, [router]);

  const handleOpenAttribution = useCallback(async () => {
    try {
      await Linking.openURL(OSM_COPYRIGHT_URL);
    } catch (error) {
      console.warn('OpenStreetMap 저작권 페이지 열기 실패:', error); // l10n-ignore: 개발자 로그
    }
  }, []);

  return {
    search,
    saving,
    savingPlace,
    handleSelectPlace,
    handleRemove,
    handleClose,
    handleOpenAttribution,
  };
};

export default useOverseasDestinationSearchState;
