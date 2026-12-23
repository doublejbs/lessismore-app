import { FC } from 'react';
import { StyleSheet, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { observer } from 'mobx-react-lite';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import PretendardText from '@/components/PretendardText';
import { Acg, AcgLayout, AcgRadius, AcgType } from '@/constants/DesignTokens';
import app from '@/model/app/App';
import { BagLocation } from '@/model/bag-destination/BagLocation';
import OverseasDestinationResultsView from './OverseasDestinationResultsView';
import useOverseasDestinationSearchState from './useOverseasDestinationSearchState';

// ODbL이 요구하는 고정 표기라 번역하지 않는다.
const OSM_ATTRIBUTION = '© OpenStreetMap contributors';

interface Props {
  currentLocation: BagLocation | null;
  onConfirm: (location: BagLocation) => Promise<void>;
  onClear?: (() => Promise<void>) | undefined;
  onDone?: (() => void) | undefined;
}

// 해외판 여행지 검색(L10N-15) — 지도 없이 이름으로 찾아 고르면 바로 저장하고 닫는다.
// `/bag-destination-picker` 라우트 안에서 지도 선택기(DST-3) 대신 그린다.
const OverseasDestinationSearchView: FC<Props> = ({
  currentLocation,
  onConfirm,
  onClear,
  onDone,
}) => {
  const l10n = app.getL10n();
  // fullScreenModal 안 SafeAreaView는 첫 마운트에 인셋을 못 받아 훅 값을 쓴다(DST-3 선택기와 같다).
  const insets = useSafeAreaInsets();
  const {
    search,
    saving,
    savingPlace,
    handleSelectPlace,
    handleRemove,
    handleClose,
    handleOpenAttribution,
  } = useOverseasDestinationSearchState({ onConfirm, onClear, onDone });
  const query = search.getQuery();

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.headerSide}
          onPress={handleClose}
          disabled={saving}
          accessibilityRole='button'
          accessibilityLabel={l10n.t('bagDestination.close')}
          accessibilityState={{ disabled: saving }}
        >
          <Ionicons name='close' size={24} color={Acg.ink} />
        </TouchableOpacity>
        <PretendardText
          style={styles.title}
          weight='semibold'
          accessibilityRole='header'
        >
          {l10n.t('bagDestination.select')}
        </PretendardText>
        <View style={styles.headerSide} />
      </View>

      <View style={styles.top}>
        <View style={styles.searchBox}>
          <Ionicons name='search' size={18} color={Acg.textMuted} />
          <TextInput
            style={styles.input}
            value={query}
            onChangeText={value => search.changeQuery(value)}
            placeholder={l10n.t('bagDestination.overseas.searchPlaceholder')}
            placeholderTextColor={Acg.textMuted}
            autoFocus={!currentLocation}
            autoCorrect={false}
            editable={!saving}
            returnKeyType='search'
            accessibilityLabel={l10n.t('bagDestination.overseas.search')}
            accessibilityState={{ disabled: saving }}
          />
          {query.length > 0 && (
            <TouchableOpacity
              style={styles.clear}
              onPress={() => search.changeQuery('')}
              disabled={saving}
              accessibilityRole='button'
              accessibilityLabel={l10n.t('bagDestination.clearSearch')}
              accessibilityState={{ disabled: saving }}
            >
              <Ionicons name='close-circle' size={18} color={Acg.textMuted} />
            </TouchableOpacity>
          )}
        </View>

        {/* 출처는 키보드에 가리지 않게 검색창 바로 아래에 둔다. */}
        <TouchableOpacity
          style={styles.attribution}
          onPress={handleOpenAttribution}
          accessibilityRole='link'
          accessibilityLabel={l10n.t(
            'bagDestination.overseas.attributionLabel'
          )}
        >
          <PretendardText style={styles.metaText}>
            {OSM_ATTRIBUTION}
          </PretendardText>
        </TouchableOpacity>

        {currentLocation && (
          <View style={styles.current}>
            <View style={styles.currentText}>
              <PretendardText style={styles.metaText}>
                {l10n.t('bagDestination.overseas.current')}
              </PretendardText>
              <PretendardText
                style={styles.currentName}
                weight='medium'
                numberOfLines={2}
              >
                {currentLocation.name}
              </PretendardText>
            </View>
            {onClear && (
              <TouchableOpacity
                style={styles.remove}
                onPress={handleRemove}
                disabled={saving}
                accessibilityRole='button'
                accessibilityLabel={l10n.t('bagDestination.overseas.remove')}
                accessibilityState={{ disabled: saving }}
              >
                <PretendardText style={styles.removeText} weight='medium'>
                  {l10n.t('common.delete')}
                </PretendardText>
              </TouchableOpacity>
            )}
          </View>
        )}
      </View>

      <OverseasDestinationResultsView
        search={search}
        saving={saving}
        savingPlace={savingPlace}
        bottomInset={insets.bottom}
        onSelectPlace={handleSelectPlace}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Acg.paper,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    paddingHorizontal: AcgLayout.screenPadding,
  },
  headerSide: {
    width: 44,
    minHeight: 44,
    justifyContent: 'center',
  },
  title: {
    ...AcgType.rowTitle,
    flex: 1,
    color: Acg.ink,
    textAlign: 'center',
  },
  top: {
    paddingHorizontal: AcgLayout.screenPadding,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 48,
    paddingLeft: 14,
    borderRadius: AcgRadius.thumb,
    backgroundColor: Acg.controlFill,
  },
  input: {
    flex: 1,
    // 단일행 입력이라 lineHeight를 얹지 않는다(안드로이드에서 커서 높이가 어긋난다).
    fontSize: AcgType.control.fontSize,
    letterSpacing: AcgType.control.letterSpacing,
    fontFamily: 'Pretendard-Regular',
    color: Acg.ink,
    paddingVertical: 12,
    paddingRight: 14,
  },
  clear: {
    width: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  attribution: {
    alignSelf: 'flex-start',
    minHeight: 44,
    justifyContent: 'center',
  },
  metaText: {
    ...AcgType.meta,
    color: Acg.textMuted,
  },
  current: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
    paddingLeft: 16,
    paddingVertical: 10,
    borderRadius: AcgRadius.thumb,
    backgroundColor: Acg.controlFill,
  },
  currentText: {
    flex: 1,
    gap: 2,
  },
  currentName: {
    ...AcgType.rowTitle,
    color: Acg.ink,
  },
  remove: {
    minWidth: 44,
    minHeight: 44,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeText: {
    ...AcgType.control,
    color: Acg.error,
  },
});

export default observer(OverseasDestinationSearchView);
