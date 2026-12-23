/* eslint-disable react-hooks/set-state-in-effect */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Linking, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { confirmDestinationRemoval } from './ConfirmDestinationRemoval';
import app from '@/model/app/App';
import BagWeather from '@/model/bag/BagWeather';
import { BagLocation } from '@/model/bag-destination/BagLocation';
import { setBagDestinationPicker } from '@/model/bag-destination/BagDestinationPickerHandoff';
import { CampSpot } from '@/model/camp-site/CampSpotTypes';
import { isOverseasEdition } from '@/model/l10n/AppEdition';
import OfflineTripAccess from '@/model/offline/OfflineTripAccess';

interface Params {
  bagWeather: BagWeather;
}

// 오프라인 저장본의 여행지 박지(OF-1 — 주의사항 CS-4 포함). 열 수 없는 저장본이면 null.
const loadOfflineSpot = async (bagId: string): Promise<CampSpot | null> => {
  const store = app.getOfflineTripStore();

  if (!store || store.getAccess(bagId) !== OfflineTripAccess.Available) {
    return null;
  }

  const snapshot = await store.load(bagId);

  return snapshot?.campSpot ?? null;
};

// 여행지 허브(DST-8) 화면 상태. 공용 선택기 열기·연결 박지 지연 조회·길찾기·상세 이동을 담당한다.
// 박지 조회는 날씨와 독립적으로(비차단) 돌리고, 실패·삭제·비활성은 삼켜 상세 이동만 숨긴다(DST-7).
const useBagDestinationHubState = ({ bagWeather }: Params) => {
  const location = bagWeather.getLocation();
  // 해외판은 박지·지도로 가는 연결을 숨긴다(L10N-15) — 저장값은 그대로 두고 자유 위치처럼 보여준다.
  const isOverseas = isOverseasEdition();
  const campSpotId = isOverseas ? null : (location?.campSpotId ?? null);

  const router = useRouter();
  const removingRef = useRef(false);
  // OF-5: 오프라인이면 박지는 저장본에서, 지도 미리보기·선택기·박지 상세(서버)는 쓰지 않는다.
  const isOffline = app.getNetworkStatus().isOffline();
  const bagId = bagWeather.getBagId();
  // 연결 박지 스냅샷(유형색·유형·지역·상세 이동 가능 여부). null이면 자유 위치이거나 조회 불가 상태다.
  const [linkedSpot, setLinkedSpot] = useState<CampSpot | null>(null);

  useEffect(() => {
    if (!campSpotId) {
      setLinkedSpot(null);

      return;
    }

    let cancelled = false;

    const fetchSpot = async () => {
      try {
        const spot = isOffline
          ? await loadOfflineSpot(bagId)
          : await app.getCampSpotStore()?.getSpot(campSpotId);

        if (cancelled) {
          return;
        }

        // 삭제(null)·비활성(status !== active)이면 저장된 이름·좌표는 유지하되 박지로 취급하지 않는다(DST-7).
        setLinkedSpot(spot && spot.status === 'active' ? spot : null);
      } catch (e) {
      console.error('여행지 박지 조회 실패:', e); // l10n-ignore: 개발자 로그

        if (!cancelled) {
          setLinkedSpot(null);
        }
      }
    };

    void fetchSpot();

    return () => {
      cancelled = true;
    };
  }, [bagId, campSpotId, isOffline]);

  // 확정한 여행지 저장. 실패는 던져 선택기가 열린 채 재시도할 수 있게 한다(DST-6).
  const handleConfirmLocation = useCallback(
    async (next: BagLocation) => {
      await bagWeather.updateLocation(next);
    },
    [bagWeather]
  );

  const handleClearLocation = useCallback(async () => {
    await bagWeather.clearLocation();
  }, [bagWeather]);

  // 공용 선택기(DST-3)는 RN Modal이 아니라 라우트다 — 현재 여행지와 저장 콜백을 모듈 레벨
  // 핸드오프에 실어 두고 풀스크린 모달 라우트를 push한다. 닫기는 선택기가 router.back()으로 한다.
  const handleOpenPicker = useCallback(() => {
    if (app.getNetworkStatus().isOffline()) {
      app.getToastManager()?.showSimple(app.getL10n().t('offline.toast.onlineOnly'));

      return;
    }

    setBagDestinationPicker({
      currentLocation: location,
      onConfirm: handleConfirmLocation,
      onClear: handleClearLocation,
    });

    router.push('/bag-destination-picker');
  }, [handleClearLocation, handleConfirmLocation, location, router]);

  // 해외판 허브의 `삭제`(L10N-15). 지워지면 허브가 여행지 미설정 상태로 바뀐다.
  const handleRemove = useCallback(() => {
    if (app.getNetworkStatus().isOffline()) {
      app.getToastManager()?.showSimple(app.getL10n().t('offline.toast.onlineOnly'));

      return;
    }

    confirmDestinationRemoval(async () => {
      if (removingRef.current) {
        return;
      }

      removingRef.current = true;

      try {
        await handleClearLocation();
      } catch (error) {
        console.error('여행지 삭제 실패:', error); // l10n-ignore: 개발자 로그
        Alert.alert(
          app.getL10n().t('common.error'),
          app.getL10n().t('bagDestination.overseas.removeFailed')
        );
      } finally {
        removingRef.current = false;
      }
    });
  }, [handleClearLocation]);

  // 박지 상세(CS-3)를 **페이지로 푸시**한다(DST-8, 2026-08-13 사용자 결정) — 허브 뒤에는
  // 되돌릴 지도가 없어 시트/오버레이로 덮을 이유가 없다. 지도 탭·선택기는 시트 진입을 유지하므로
  // 시트 라우트(/camp-site/{id})가 아니라 페이지 전용 라우트를 쓴다.
  const handleOpenSpotDetail = useCallback(() => {
    if (!campSpotId) {
      return;
    }

    // 박지 상세는 서버에서 읽는다 — 오프라인이면 허브가 저장본의 주의사항·접근 정보를 대신 보여 준다(OF-5).
    if (app.getNetworkStatus().isOffline()) {
      app.getToastManager()?.showSimple(app.getL10n().t('offline.toast.onlineOnly'));

      return;
    }

    router.push(`/camp-site-page/${campSpotId}`);
  }, [campSpotId, router]);

  // 길찾기(DST-8): 네이버 지도 앱(nmap://place) → 실패 시 웹 검색 폴백. 좌표만 있으면 박지·자유 위치 모두 동작.
  // CampSiteDetail.openNaverMap과 동일한 패턴(임포트하지 않고 복제).
  const handleOpenDirections = useCallback(async () => {
    if (!location) {
      return;
    }

    app.getAnalyticsManager()?.logClick('bag_destination_directions');

    const { latitude, longitude, name } = location;
    const appUrl = `nmap://place?lat=${latitude}&lng=${longitude}&name=${encodeURIComponent(name)}&appname=com.doublejbs.useless`;
    const webUrl = `https://map.naver.com/p/search/${encodeURIComponent(name)}`;

    try {
      await Linking.openURL(appUrl);
    } catch {
      try {
        await Linking.openURL(webUrl);
      } catch {
        // 웹 폴백까지 실패하면 조용히 무시
      }
    }
  }, [location]);

  return {
    location,
    campSpotId,
    linkedSpot,
    // 지도 미리보기는 타일을 받아야 한다 — 오프라인이면 그리지 않는다(OF-5).
    isMapSupported: Platform.OS !== 'web' && !isOffline && !isOverseas,
    isOffline,
    isOverseas,
    handleOpenPicker,
    handleOpenSpotDetail,
    handleOpenDirections,
    handleRemove,
  };
};

export default useBagDestinationHubState;
