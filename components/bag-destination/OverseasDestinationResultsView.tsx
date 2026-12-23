import { FC } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleProp,
  StyleSheet,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { observer } from 'mobx-react-lite';
import PretendardText from '@/components/PretendardText';
import { Acg, AcgPillButton, AcgRow, AcgType } from '@/constants/DesignTokens';
import app from '@/model/app/App';
import DestinationSearch from '@/model/bag-destination/DestinationSearch';
import DestinationSearchStatus from '@/model/bag-destination/DestinationSearchStatus';
import { GeocodeResult } from '@/model/bag-destination/GeocodeResult';

interface Props {
  search: DestinationSearch;
  disabled: boolean;
  // 지도 위에 띄우면 카드 모양과 최대 높이, 지도가 없으면 남은 자리를 채우는 모양을 넘긴다.
  style: StyleProp<ViewStyle>;
  bottomInset?: number;
  // 목록을 닫을 수 있을 때만 넘긴다.
  onClose?: (() => void) | undefined;
  onSearch: () => void;
  onSelectPlace: (place: GeocodeResult) => void;
  onOpenAttribution: () => void;
}

interface Notice {
  titleKey: string;
  hintKey?: string;
  action?: { labelKey: string; onPress: () => void };
}

// 해외판 여행지 검색 결과(L10N-15) — 상태 제목, 안내나 결과 행(이름 + 주·나라), 출처.
const OverseasDestinationResultsView: FC<Props> = ({
  search,
  disabled,
  style,
  bottomInset = 0,
  onClose,
  onSearch,
  onSelectPlace,
  onOpenAttribution,
}) => {
  const l10n = app.getL10n();
  const status = search.getStatus();
  const places = search.getPlaces();
  const attribution = search.getAttribution().text;

  const getNotice = (): Notice | null => {
    if (status === DestinationSearchStatus.Idle) {
      return {
        titleKey: 'bagDestination.overseas.idle',
        hintKey: 'bagDestination.overseas.idleHint',
      };
    }

    if (status === DestinationSearchStatus.NotSearched) {
      return {
        titleKey: 'bagDestination.overseas.notSearched',
        hintKey: 'bagDestination.overseas.notSearchedHint',
        action: {
          labelKey: 'bagDestination.overseas.submit',
          onPress: onSearch,
        },
      };
    }

    if (status === DestinationSearchStatus.Searching) {
      return { titleKey: 'bagDestination.searching' };
    }

    if (status === DestinationSearchStatus.Failed) {
      return {
        titleKey: 'bagDestination.overseas.failed',
        hintKey: 'bagDestination.overseas.failedHint',
        action: { labelKey: 'common.retry', onPress: () => search.retry() },
      };
    }

    if (places.length === 0) {
      return {
        titleKey: 'bagDestination.overseas.empty',
        hintKey: 'bagDestination.overseas.emptyHint',
      };
    }

    return null;
  };

  const notice = getNotice();

  const renderNotice = ({ hintKey, action }: Notice) => (
    <View style={styles.notice}>
      {hintKey ? (
        <PretendardText style={styles.noticeHint}>
          {l10n.t(hintKey)}
        </PretendardText>
      ) : (
        <ActivityIndicator color={Acg.textMuted} />
      )}
      {action && (
        <TouchableOpacity
          style={styles.action}
          onPress={action.onPress}
          disabled={disabled}
          activeOpacity={0.7}
          accessibilityRole='button'
          accessibilityLabel={l10n.t(action.labelKey)}
          accessibilityState={{ disabled }}
        >
          <PretendardText style={styles.actionText} weight='semibold'>
            {l10n.t(action.labelKey)}
          </PretendardText>
        </TouchableOpacity>
      )}
    </View>
  );

  const renderPlace = (place: GeocodeResult, index: number) => (
    <TouchableOpacity
      key={`${place.latitude},${place.longitude},${place.name}`}
      style={[styles.row, index > 0 && styles.rowDivider]}
      onPress={() => onSelectPlace(place)}
      disabled={disabled}
      activeOpacity={0.7}
      accessibilityRole='button'
      accessibilityLabel={
        place.subtitle
          ? l10n.t('bagDestination.overseas.resultLabel', {
              name: place.name,
              region: place.subtitle,
            })
          : place.name
      }
      accessibilityState={{ disabled }}
    >
      <PretendardText style={styles.name} weight='medium' numberOfLines={2}>
        {place.name}
      </PretendardText>
      {place.subtitle ? (
        <PretendardText style={styles.meta} numberOfLines={2}>
          {place.subtitle}
        </PretendardText>
      ) : null}
    </TouchableOpacity>
  );

  return (
    <View style={style}>
      {/* 결과 수는 화면이 직접 알리므로 안내일 때만 라이브 영역이다. */}
      <View
        style={styles.header}
        accessibilityLiveRegion={notice ? 'polite' : 'none'}
      >
        <PretendardText
          style={styles.title}
          weight='semibold'
          accessibilityRole='header'
        >
          {notice
            ? l10n.t(notice.titleKey)
            : l10n.t('bagDestination.overseas.resultCount', {
                count: places.length,
              })}
        </PretendardText>
        {onClose && (
          <TouchableOpacity
            style={styles.close}
            onPress={onClose}
            accessibilityRole='button'
            accessibilityLabel={l10n.t('bagDestination.overseas.closeResults')}
          >
            <Ionicons name='close' size={20} color={Acg.ink} />
          </TouchableOpacity>
        )}
      </View>

      <ScrollView
        style={styles.scroll}
        keyboardShouldPersistTaps='handled'
        keyboardDismissMode='on-drag'
      >
        {notice ? renderNotice(notice) : places.map(renderPlace)}
      </ScrollView>

      <TouchableOpacity
        style={[styles.attribution, { marginBottom: bottomInset }]}
        onPress={onOpenAttribution}
        accessibilityRole='link'
        accessibilityLabel={l10n.t('bagDestination.overseas.attributionLabel', {
          attribution,
        })}
      >
        <PretendardText style={styles.attributionText}>
          {attribution}
        </PretendardText>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    paddingLeft: 16,
  },
  title: {
    ...AcgType.rowSubtitle,
    flex: 1,
    paddingVertical: 12,
    paddingRight: 8,
    color: Acg.ink,
  },
  close: {
    width: 48,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // 결과가 적으면 내용만큼만, 많으면 카드의 최대 높이까지 줄어들어 스크롤한다.
  scroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
  row: {
    justifyContent: 'center',
    gap: 2,
    minHeight: AcgRow.minHeight,
    marginHorizontal: 16,
    paddingVertical: AcgRow.paddingVertical,
  },
  rowDivider: {
    borderTopWidth: 1,
    borderTopColor: Acg.hairline,
  },
  name: {
    ...AcgType.rowTitle,
    color: Acg.ink,
  },
  meta: {
    ...AcgType.rowSubtitle,
    color: Acg.ink,
  },
  notice: {
    alignItems: 'flex-start',
    gap: 12,
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  noticeHint: {
    ...AcgType.body,
    color: Acg.textMuted,
  },
  action: {
    ...AcgPillButton,
    justifyContent: 'center',
    backgroundColor: Acg.controlFill,
  },
  actionText: {
    ...AcgType.control,
    color: Acg.ink,
  },
  attribution: {
    alignSelf: 'flex-start',
    minHeight: 44,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  attributionText: {
    ...AcgType.meta,
    color: Acg.textMuted,
  },
});

export default observer(OverseasDestinationResultsView);
