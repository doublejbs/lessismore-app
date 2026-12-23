import { FC, useCallback, useState } from 'react';
import {
  LayoutChangeEvent,
  Platform,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { observer } from 'mobx-react-lite';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type AppMapViewType from '@/components/map/AppMapView';
import { OVERLAY_GAP } from '@/components/map/MapConstants';
import MapControlButtonView from '@/components/map/MapControlButtonView';
import { createMapLibreViewLoader } from '@/components/map/MapLibreViewLoader';
import { Acg, AcgRadius, AcgShadow } from '@/constants/DesignTokens';
import useKeyboard from '@/hooks/useKeyboard';
import app from '@/model/app/App';
import { BagLocation } from '@/model/bag-destination/BagLocation';
import { GeocodeResult } from '@/model/bag-destination/GeocodeResult';
import OverseasDestinationCanvasView from './OverseasDestinationCanvasView';
import { getPanelSubtitle } from './OverseasDestinationPanelSubtitle';
import OverseasDestinationPanelView from './OverseasDestinationPanelView';
import OverseasDestinationResultsView from './OverseasDestinationResultsView';
import OverseasDestinationSearchBarView from './OverseasDestinationSearchBarView';
import useMapLoadFailure from './useMapLoadFailure';
import useOverseasDestinationMapState from './useOverseasDestinationMapState';
import useOverseasDestinationSave from './useOverseasDestinationSave';
import useOverseasDestinationSearchState from './useOverseasDestinationSearchState';

// 지도 위 요소의 바깥 여백.
const OVERLAY_MARGIN = 16;
// 결과 목록이 지도를 다 덮지 않게 하는 상한(화면 높이 비율).
const RESULTS_MAX_RATIO = 0.55;
// 키보드가 떠 있는 작은 화면에서도 결과 한 행은 보이게.
const RESULTS_MIN_HEIGHT = 170;

// SDK를 최상위에서 import하지 않도록 처음 쓸 때 싣는다(MAP-1). 옛 바이너리와 웹에서는 null이다.
const loadMapView = createMapLibreViewLoader<typeof AppMapViewType>(
  'AppMapView',
  () =>
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    (require('@/components/map/AppMapView') as {
      default: typeof AppMapViewType;
    }).default
);

interface Props {
  currentLocation: BagLocation | null;
  onConfirm: (location: BagLocation) => Promise<void>;
  onClear?: (() => Promise<void>) | undefined;
  onDone?: (() => void) | undefined;
}

// 해외판 여행지 선택(L10N-15) — 지도 위에서 이름으로 검색하거나 지도를 움직여 고르고, 하단 버튼으로 저장한다.
// `/bag-destination-picker` 라우트 안에서 한국어판 선택기(DST-3) 대신 그린다. 지도를 띄울 수 없으면 검색만으로 고른다.
const OverseasDestinationSearchView: FC<Props> = ({
  currentLocation,
  onConfirm,
  onClear,
  onDone,
}) => {
  const l10n = app.getL10n();
  // fullScreenModal 안 SafeAreaView는 첫 마운트에 인셋을 못 받아 훅 값을 쓴다(DST-3 선택기와 같다).
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const { isKeyboardVisible, keyboardHeight } = useKeyboard();
  // 안드로이드(edge-to-edge)는 키보드가 떠도 창이 줄지 않고, 키보드 높이에 내비게이션 바가 빠져 있다.
  const keyboardInset =
    isKeyboardVisible && Platform.OS === 'android'
      ? keyboardHeight + insets.bottom
      : keyboardHeight;
  const [MapView] = useState(loadMapView);
  const mapLoadFailure = useMapLoadFailure('overseas_destination_picker');
  const [headerHeight, setHeaderHeight] = useState(0);
  const [panelHeight, setPanelHeight] = useState(0);
  const isMapSupported = MapView !== null;

  const { saving, isSaving, save, handleRemove, handleClose } =
    useOverseasDestinationSave({ onConfirm, onClear, onDone });
  const {
    search,
    isListVisible,
    closeList,
    handleFocus,
    handleChangeQuery,
    handleSubmitEditing,
    handleSearch,
    handleOpenAttribution,
  } = useOverseasDestinationSearchState();
  const {
    mapRef,
    origin,
    camera,
    place,
    saved,
    locating,
    description,
    selectPlace,
    readLocation,
    handleCameraChanged,
    handleLocate,
  } = useOverseasDestinationMapState({
    currentLocation,
    isMapSupported,
    isSaving,
    onGestureStart: closeList,
  });

  const handleSelectPlace = useCallback(
    (next: GeocodeResult) => {
      if (isSaving()) {
        return;
      }

      closeList();
      selectPlace(next);
    },
    [closeList, isSaving, selectPlace]
  );

  const handleHeaderLayout = useCallback((event: LayoutChangeEvent) => {
    setHeaderHeight(Math.round(event.nativeEvent.layout.height));
  }, []);

  const handlePanelLayout = useCallback((event: LayoutChangeEvent) => {
    setPanelHeight(Math.round(event.nativeEvent.layout.height));
  }, []);

  const getNoticeLabel = (): string | null => {
    if (!isMapSupported) {
      return Platform.OS === 'web' ? null : l10n.t('map.unsupportedBinary');
    }

    return mapLoadFailure.hasFailed ? l10n.t('map.loadFailed') : null;
  };

  // 결과를 보거나 입력하는 동안에는 패널을 감춘다 — 목록·키보드와 겹치지 않게.
  const isPanelVisible =
    description !== null &&
    !isKeyboardVisible &&
    !(isMapSupported && isListVisible);

  const panel =
    isPanelVisible && description && camera ? (
      <OverseasDestinationPanelView
        title={
          description.isTooWide
            ? l10n.t('bagDestination.overseas.zoomHint')
            : description.name
        }
        subtitle={getPanelSubtitle({
          description,
          target: camera,
          place,
          saved,
        })}
        canSave={!description.isTooWide}
        saving={saving}
        onSave={() => void save(readLocation)}
        onRemove={saved && onClear ? handleRemove : undefined}
        onLayout={handlePanelLayout}
      />
    ) : null;

  const header = (
    <OverseasDestinationSearchBarView
      query={search.getQuery()}
      disabled={saving}
      topInset={insets.top}
      isOverMap={isMapSupported}
      noticeLabel={getNoticeLabel()}
      onLayout={handleHeaderLayout}
      onClose={handleClose}
      onFocus={handleFocus}
      onChangeQuery={handleChangeQuery}
      onSubmitEditing={handleSubmitEditing}
    />
  );

  if (!MapView) {
    return (
      <View style={styles.container}>
        {header}
        <OverseasDestinationResultsView
          search={search}
          disabled={saving}
          style={styles.inlineResults}
          bottomInset={
            isPanelVisible ? 0 : Math.max(insets.bottom, keyboardInset)
          }
          onSearch={handleSearch}
          onSelectPlace={handleSelectPlace}
          onOpenAttribution={handleOpenAttribution}
        />
        {panel && (
          <View
            style={[
              styles.inlinePanel,
              { paddingBottom: insets.bottom + OVERLAY_MARGIN },
            ]}
          >
            {panel}
          </View>
        )}
      </View>
    );
  }

  const resultsTop = headerHeight + OVERLAY_GAP;
  const resultsMaxHeight = Math.max(
    RESULTS_MIN_HEIGHT,
    Math.min(
      windowHeight * RESULTS_MAX_RATIO,
      windowHeight - keyboardInset - resultsTop - OVERLAY_GAP
    )
  );

  return (
    <View style={styles.container}>
      <OverseasDestinationCanvasView
        MapView={MapView}
        mapRef={mapRef}
        origin={origin}
        interactive={!saving}
        ornamentTopOffset={resultsTop}
        attributionBottomOffset={
          insets.bottom + (isPanelVisible ? OVERLAY_MARGIN + panelHeight : 0)
        }
        onInitialized={mapLoadFailure.handleInitialized}
        onLoadFailed={mapLoadFailure.handleLoadFailed}
        onCameraChanged={handleCameraChanged}
        onPress={closeList}
      />

      {header}

      {isListVisible && (
        <OverseasDestinationResultsView
          search={search}
          disabled={saving}
          style={[
            styles.overlayResults,
            { top: resultsTop, maxHeight: resultsMaxHeight },
          ]}
          onClose={closeList}
          onSearch={handleSearch}
          onSelectPlace={handleSelectPlace}
          onOpenAttribution={handleOpenAttribution}
        />
      )}

      {panel && (
        <View
          style={[
            styles.bottom,
            { paddingBottom: insets.bottom + OVERLAY_MARGIN },
          ]}
          pointerEvents='box-none'
        >
          <View style={styles.locate}>
            <MapControlButtonView
              icon='locate'
              accessibilityLabel={l10n.t('bagDestination.currentLocation')}
              onPress={() => void handleLocate()}
              disabled={locating || saving}
            />
          </View>
          {panel}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Acg.paper,
  },
  overlayResults: {
    position: 'absolute',
    left: OVERLAY_MARGIN,
    right: OVERLAY_MARGIN,
    borderRadius: AcgRadius.thumb,
    backgroundColor: Acg.paper,
    boxShadow: AcgShadow.card,
  },
  inlineResults: {
    flex: 1,
    marginTop: OVERLAY_GAP,
  },
  inlinePanel: {
    paddingHorizontal: OVERLAY_MARGIN,
  },
  bottom: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    gap: 12,
    paddingHorizontal: OVERLAY_MARGIN,
  },
  locate: {
    alignSelf: 'flex-end',
  },
});

export default observer(OverseasDestinationSearchView);
