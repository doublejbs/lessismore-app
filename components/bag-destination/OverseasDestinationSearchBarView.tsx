import { FC } from 'react';
import {
  LayoutChangeEvent,
  NativeSyntheticEvent,
  StyleSheet,
  TextInput,
  TextInputSubmitEditingEventData,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { OVERLAY_GAP } from '@/components/map/MapConstants';
import MapControlButtonView from '@/components/map/MapControlButtonView';
import MapNoticeLineView from '@/components/map/MapNoticeLineView';
import { Acg, AcgRadius, AcgShadow, AcgType } from '@/constants/DesignTokens';
import app from '@/model/app/App';
import { PLACE_QUERY_MAX_LENGTH } from '@/model/bag-destination/PlaceSearchService';

interface Props {
  query: string;
  disabled: boolean;
  topInset: number;
  // 지도 위에 띄우는지. 지도가 없으면 화면 위쪽 자리를 차지한다.
  isOverMap: boolean;
  // 지도 상태 안내 한 줄(MAP-2). 없으면 null.
  noticeLabel: string | null;
  onLayout: (event: LayoutChangeEvent) => void;
  onClose: () => void;
  onFocus: () => void;
  onChangeQuery: (value: string) => void;
  onSubmitEditing: (
    event: NativeSyntheticEvent<TextInputSubmitEditingEventData>
  ) => void;
}

// 해외판 여행지 화면 상단의 닫기 버튼과 검색창, 지도 상태 안내(L10N-15).
const OverseasDestinationSearchBarView: FC<Props> = ({
  query,
  disabled,
  topInset,
  isOverMap,
  noticeLabel,
  onLayout,
  onClose,
  onFocus,
  onChangeQuery,
  onSubmitEditing,
}) => {
  const l10n = app.getL10n();

  return (
    <View
      style={[
        styles.container,
        isOverMap && styles.overMap,
        { paddingTop: topInset + OVERLAY_GAP },
      ]}
      onLayout={onLayout}
      pointerEvents='box-none'
    >
      <View style={styles.row}>
        <MapControlButtonView
          icon='close'
          accessibilityLabel={l10n.t('bagDestination.close')}
          onPress={onClose}
          disabled={disabled}
        />
        <View style={styles.searchBox}>
          <Ionicons name='search' size={18} color={Acg.textMuted} />
          <TextInput
            style={styles.input}
            value={query}
            onChangeText={onChangeQuery}
            onFocus={onFocus}
            // 안드로이드에서 키보드만 내리면 초점이 남아 onFocus가 다시 오지 않는다.
            onPressIn={onFocus}
            onSubmitEditing={onSubmitEditing}
            placeholder={l10n.t('bagDestination.overseas.searchPlaceholder')}
            placeholderTextColor={Acg.textMuted}
            autoCorrect={false}
            editable={!disabled}
            maxLength={PLACE_QUERY_MAX_LENGTH}
            returnKeyType='search'
            accessibilityLabel={l10n.t('bagDestination.overseas.search')}
            accessibilityState={{ disabled }}
          />
          {query.length > 0 && (
            <TouchableOpacity
              style={styles.clear}
              onPress={() => onChangeQuery('')}
              disabled={disabled}
              accessibilityRole='button'
              accessibilityLabel={l10n.t('bagDestination.clearSearch')}
              accessibilityState={{ disabled }}
            >
              <Ionicons name='close-circle' size={18} color={Acg.textMuted} />
            </TouchableOpacity>
          )}
        </View>
      </View>
      {noticeLabel ? (
        <View style={styles.mapNotice} pointerEvents='none'>
          <MapNoticeLineView label={noticeLabel} />
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
  },
  overMap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  mapNotice: {
    marginTop: OVERLAY_GAP,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 48,
    paddingLeft: 14,
    borderRadius: AcgRadius.thumb,
    backgroundColor: Acg.paper,
    boxShadow: AcgShadow.card,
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
});

export default OverseasDestinationSearchBarView;
