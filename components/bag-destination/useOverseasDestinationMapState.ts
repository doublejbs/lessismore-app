import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AppMapCameraChange,
  AppMapViewRef,
} from '@/components/map/AppMapView';
import { useMapCurrentLocation } from '@/hooks/useMapCurrentLocation';
import useReduceMotion from '@/hooks/useReduceMotion';
import app from '@/model/app/App';
import { BagLocation } from '@/model/bag-destination/BagLocation';
import {
  describeDestination,
  DestinationDescription,
  normalizeCoordinate,
} from '@/model/bag-destination/DestinationName';
import {
  Coordinate,
  getDistanceInMeters,
} from '@/model/bag-destination/GeoDistance';
import { GeocodeResult } from '@/model/bag-destination/GeocodeResult';
import { NEAR_NAME_TEMPLATES } from '@/model/bag-destination/NearNameTemplates';
import AppLanguage from '@/model/l10n/AppLanguage';
import { getAppLanguage } from '@/model/l10n/L10nRegistry';
import { getGrantedLastKnownPosition } from '@/model/location/CurrentLocation';
import MapCameraChangeReason from '@/model/map/MapCameraChangeReason';
import { announceDestinationMove } from './AnnounceDestinationMove';

interface DestinationCamera extends Coordinate {
  zoom: number;
}

// 여행지도 위치도 모를 때의 넓은 지도(L10N-15).
const JAPAN_CAMERA: DestinationCamera = {
  latitude: 37.5,
  longitude: 137.5,
  zoom: 3.9,
};
const NORTH_AMERICA_CAMERA: DestinationCamera = {
  latitude: 44,
  longitude: -98,
  zoom: 2.2,
};

// 고른 장소·현재 위치로 갈 때의 줌. 산줄기와 주변 마을이 한 화면에 들어온다.
const PICKED_ZOOM = 11.5;
const CAMERA_ANIMATION_MS = 400;
// 지도가 이만큼 멈춰 있으면 하단 이름을 다시 정한다. 움직이는 동안에는 다시 그리지 않는다.
const CAMERA_SETTLE_MS = 120;
// 네이티브 지도가 리렌더 때 되쏘는 미세한 카메라 변화는 무시한다(DST-3 선택기와 같은 이유).
const CENTER_SETTLE_METERS = 1;
const ZOOM_SETTLE = 0.01;
// 손 조작 이벤트가 이만큼 끊겼다가 오면 새 조작으로 본다.
const GESTURE_GAP_MS = 300;

const getWideCamera = (): DestinationCamera =>
  getAppLanguage() === AppLanguage.Japanese
    ? JAPAN_CAMERA
    : NORTH_AMERICA_CAMERA;

const isSameCamera = (a: DestinationCamera, b: DestinationCamera): boolean =>
  getDistanceInMeters(a, b) < CENTER_SETTLE_METERS &&
  Math.abs(a.zoom - b.zoom) < ZOOM_SETTLE;

interface Params {
  currentLocation: BagLocation | null;
  isMapSupported: boolean;
  isSaving: () => boolean;
  // 손으로 지도를 움직이기 시작했을 때 한 번.
  onGestureStart: () => void;
}

// 해외판 여행지 지도의 카메라와 고른 자리(L10N-15). 지도가 없어도 검색으로 고른 자리를 들고 있는다.
const useOverseasDestinationMapState = ({
  currentLocation,
  isMapSupported,
  isSaving,
  onGestureStart,
}: Params) => {
  const l10n = app.getL10n();
  const reduceMotion = useReduceMotion();
  const mapRef = useRef<AppMapViewRef>(null);
  // 열 때 저장돼 있던 여행지. 저장 뒤 화면이 닫히는 동안 바뀌지 않게 고정한다.
  const [saved] = useState(currentLocation);
  const [camera, setCamera] = useState<DestinationCamera | null>(() =>
    saved
      ? {
          latitude: saved.latitude,
          longitude: saved.longitude,
          zoom: PICKED_ZOOM,
        }
      : null
  );
  // 지도를 붙일 때의 카메라. 한 번 정하면 바꾸지 않는다.
  const [origin, setOrigin] = useState(camera);
  const [place, setPlace] = useState<GeocodeResult | null>(null);
  const [locating, setLocating] = useState(false);
  // 화면이 정한 목표. 이동 중에 저장하면 중간 좌표가 아니라 이 좌표를 쓴다. 손으로 움직이면 지운다.
  const targetRef = useRef<Coordinate | null>(saved);
  const liveCameraRef = useRef<DestinationCamera | null>(camera);
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastGestureAtRef = useRef(0);
  // 사용자가 자리를 바꾼 횟수. 늦게 온 현재 위치가 새로 고른 자리를 덮지 않게 한다.
  const interactionRef = useRef(0);
  const locateInteractionRef = useRef(0);
  const locatingRef = useRef(false);
  const mountedRef = useRef(false);

  const anchors = useMemo(
    () => [place, saved].filter(anchor => anchor !== null),
    [place, saved]
  );

  const describe = useCallback(
    (target: DestinationCamera): DestinationDescription =>
      describeDestination({
        target,
        zoom: target.zoom,
        anchors,
        formatNear: name =>
          l10n.t('bagDestination.overseas.near', { place: name }),
        nearTemplates: NEAR_NAME_TEMPLATES,
      }),
    [anchors, l10n]
  );

  const clearSettleTimer = useCallback(() => {
    if (settleTimerRef.current !== null) {
      clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
      clearSettleTimer();
    };
  }, [clearSettleTimer]);

  // 저장된 여행지가 없을 때의 처음 위치. 권한은 묻지 않고, 그 사이 장소를 골랐으면 그대로 둔다.
  useEffect(() => {
    if (saved || !isMapSupported) {
      return;
    }

    let cancelled = false;

    const prepare = async () => {
      const position = await getGrantedLastKnownPosition();

      if (cancelled || liveCameraRef.current) {
        return;
      }

      const start = position
        ? { ...position, zoom: PICKED_ZOOM }
        : getWideCamera();

      // 지도를 불러오지 못하면 실제 중심을 믿을 수 없다 — 손으로 움직이기 전에는 이 좌표를 쓴다.
      targetRef.current = { latitude: start.latitude, longitude: start.longitude };
      liveCameraRef.current = start;
      setCamera(start);
      setOrigin(start);
    };

    void prepare();

    return () => {
      cancelled = true;
    };
  }, [isMapSupported, saved]);

  const moveTo = useCallback(
    ({ latitude, longitude }: Coordinate) => {
      const next = { latitude, longitude, zoom: PICKED_ZOOM };
      // 밀던 지도가 아직 미끄러지는 중이면 바로 옮긴다 — 안드로이드가 우리 이동까지 손 조작으로 알려
      // 목표 좌표를 지우지 않게.
      const isFlinging = Date.now() - lastGestureAtRef.current <= GESTURE_GAP_MS;

      clearSettleTimer();
      interactionRef.current += 1;
      targetRef.current = { latitude, longitude };
      liveCameraRef.current = next;
      setCamera(next);
      setOrigin(prev => prev ?? next);
      mapRef.current?.animateTo({
        ...next,
        duration: reduceMotion || isFlinging ? 0 : CAMERA_ANIMATION_MS,
      });
    },
    [clearSettleTimer, reduceMotion]
  );

  const selectPlace = useCallback(
    (next: GeocodeResult) => {
      setPlace(next);
      moveTo(next);
      announceDestinationMove(next.name);
    },
    [moveTo]
  );

  const commitCamera = useCallback(() => {
    const live = liveCameraRef.current;

    if (live) {
      setCamera(prev => (prev && isSameCamera(prev, live) ? prev : live));
    }
  }, []);

  const handleCameraChanged = useCallback(
    (change: AppMapCameraChange) => {
      if (isSaving()) {
        return;
      }

      const isGesture = change.reason === MapCameraChangeReason.Gesture;

      // 화면이 시킨 이동의 중간 카메라는 보지 않는다.
      if (!isGesture && targetRef.current) {
        return;
      }

      if (isGesture) {
        const now = Date.now();

        if (now - lastGestureAtRef.current > GESTURE_GAP_MS) {
          interactionRef.current += 1;
          onGestureStart();
        }

        lastGestureAtRef.current = now;
        targetRef.current = null;
      }

      liveCameraRef.current = {
        ...normalizeCoordinate(change),
        zoom: change.zoom,
      };
      clearSettleTimer();
      settleTimerRef.current = setTimeout(commitCamera, CAMERA_SETTLE_MS);
    },
    [clearSettleTimer, commitCamera, isSaving, onGestureStart]
  );

  const moveToLocated = useCallback(
    (coordinate: Coordinate) => {
      if (
        !isSaving() &&
        interactionRef.current === locateInteractionRef.current
      ) {
        moveTo(coordinate);
        announceDestinationMove(
          describe({ ...coordinate, zoom: PICKED_ZOOM }).name
        );
      }
    },
    [describe, isSaving, moveTo]
  );

  const { moveToCurrentLocation } = useMapCurrentLocation({
    moveCamera: moveToLocated,
    logTag: 'OverseasDestination',
    useSystemAlert: true,
  });

  // 현재 위치 버튼에서만 권한을 묻는다. 찾는 동안의 연타는 무시한다.
  const handleLocate = useCallback(async () => {
    if (locatingRef.current || isSaving()) {
      return;
    }

    locatingRef.current = true;
    locateInteractionRef.current = interactionRef.current;
    setLocating(true);

    try {
      await moveToCurrentLocation();
    } finally {
      locatingRef.current = false;

      if (mountedRef.current) {
        setLocating(false);
      }
    }
  }, [isSaving, moveToCurrentLocation]);

  /**
   * 저장할 여행지. 화면이 정한 목표가 있으면 그 좌표, 손으로 움직였으면 지도의 실제 중심이다.
   * 너무 넓게 보고 있어 저장할 수 없으면 null.
   */
  const readLocation = async (): Promise<BagLocation | null> => {
    const live = liveCameraRef.current;

    if (!live) {
      return null;
    }

    clearSettleTimer();

    const target = targetRef.current;
    const center = target ?? (await mapRef.current?.getCenter()) ?? live;
    const next = { ...normalizeCoordinate(center), zoom: live.zoom };

    liveCameraRef.current = next;
    commitCamera();

    // 지도를 저장할 자리에 멈춘다 — 저장이 실패해도 핀과 하단 이름이 같은 곳을 가리킨다.
    mapRef.current?.animateTo({ ...next, duration: 0 });

    // 열어 둔 채 옮기지 않았으면 저장된 값 그대로 — 박지 연결과 날씨를 잃지 않는다.
    if (saved && target === saved) {
      return saved;
    }

    const { name, isTooWide } = describe(next);

    return isTooWide
      ? null
      : { name, latitude: next.latitude, longitude: next.longitude };
  };

  return {
    mapRef,
    origin,
    camera,
    place,
    saved,
    locating,
    description: camera ? describe(camera) : null,
    selectPlace,
    readLocation,
    handleCameraChanged,
    handleLocate,
  };
};

export default useOverseasDestinationMapState;
