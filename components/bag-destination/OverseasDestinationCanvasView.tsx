import { FC, Ref } from 'react';
import { StyleSheet, View } from 'react-native';
import SpotPinView from '@/components/camp-site/SpotPinView';
import type AppMapViewType from '@/components/map/AppMapView';
import type {
  AppMapCameraChange,
  AppMapViewRef,
} from '@/components/map/AppMapView';

const PIN_WIDTH = 30;
// 핀 끝이 지도 중심에 오도록 핀 높이(폭의 4/3)만큼 들어올린다.
const PIN_LIFT = (PIN_WIDTH * 4) / 3;

interface Props {
  // SDK를 최상위에서 import하지 않도록 화면이 처음 쓸 때 실어 넘긴다(MAP-1).
  MapView: typeof AppMapViewType;
  mapRef: Ref<AppMapViewRef>;
  // 지도를 붙일 때의 카메라. 정해지기 전에는 지도를 올리지 않는다.
  origin: { latitude: number; longitude: number; zoom: number } | null;
  interactive: boolean;
  ornamentTopOffset: number;
  attributionBottomOffset: number;
  onInitialized: () => void;
  onLoadFailed: () => void;
  onCameraChanged: (change: AppMapCameraChange) => void;
  onPress: () => void;
}

/**
 * 해외판 여행지 화면의 지도와 중앙 고정 핀(L10N-15).
 * 지도는 화면을 보며 옮기는 것이라 스크린 리더 순서에서 뺀다 — 검색과 하단 패널로 같은 일을 할 수 있다.
 */
const OverseasDestinationCanvasView: FC<Props> = ({
  MapView,
  mapRef,
  origin,
  ...mapProps
}) => {
  return (
    <View
      style={StyleSheet.absoluteFill}
      accessibilityElementsHidden
      importantForAccessibility='no-hide-descendants'
    >
      {origin && (
        <>
          <MapView
            ref={mapRef}
            style={StyleSheet.absoluteFill}
            initialCamera={origin}
            {...mapProps}
          />
          <View style={styles.pin} pointerEvents='none'>
            <View style={styles.pinLift}>
              <SpotPinView width={PIN_WIDTH} />
            </View>
          </View>
        </>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  pin: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinLift: {
    marginBottom: PIN_LIFT,
  },
});

export default OverseasDestinationCanvasView;
