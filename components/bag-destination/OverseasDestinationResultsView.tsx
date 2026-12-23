import { FC } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { observer } from 'mobx-react-lite';
import PretendardText from '@/components/PretendardText';
import {
  Acg,
  AcgLayout,
  AcgPillButton,
  AcgRow,
  AcgType,
} from '@/constants/DesignTokens';
import app from '@/model/app/App';
import DestinationSearch from '@/model/bag-destination/DestinationSearch';
import DestinationSearchStatus from '@/model/bag-destination/DestinationSearchStatus';
import { GeocodeResult } from '@/model/bag-destination/GeocodeResult';

interface Props {
  search: DestinationSearch;
  saving: boolean;
  savingPlace: GeocodeResult | null;
  bottomInset: number;
  onSelectPlace: (place: GeocodeResult) => void;
}

// 해외판 여행지 검색 결과(L10N-15) — 입력 전·검색 중·없음·실패 안내와 결과 행(이름 + 주·나라).
const OverseasDestinationResultsView: FC<Props> = ({
  search,
  saving,
  savingPlace,
  bottomInset,
  onSelectPlace,
}) => {
  const l10n = app.getL10n();
  const status = search.getStatus();
  const places = search.getPlaces();

  const renderNotice = (titleKey: string, hintKey: string) => (
    <View style={styles.notice} accessibilityLiveRegion='polite'>
      <PretendardText style={styles.noticeTitle} weight='medium'>
        {l10n.t(titleKey)}
      </PretendardText>
      <PretendardText style={styles.noticeHint}>
        {l10n.t(hintKey)}
      </PretendardText>
      {status === DestinationSearchStatus.Failed && (
        <TouchableOpacity
          style={styles.retry}
          onPress={() => search.retry()}
          disabled={saving}
          activeOpacity={0.7}
          accessibilityRole='button'
          accessibilityLabel={l10n.t('common.retry')}
        >
          <PretendardText style={styles.retryText} weight='semibold'>
            {l10n.t('common.retry')}
          </PretendardText>
        </TouchableOpacity>
      )}
    </View>
  );

  const renderBody = () => {
    if (status === DestinationSearchStatus.Idle) {
      return renderNotice(
        'bagDestination.overseas.idle',
        'bagDestination.overseas.idleHint'
      );
    }

    if (status === DestinationSearchStatus.Searching) {
      return (
        <View style={styles.notice} accessibilityLiveRegion='polite'>
          <ActivityIndicator color={Acg.textMuted} />
          <PretendardText style={styles.noticeHint}>
            {l10n.t('bagDestination.searching')}
          </PretendardText>
        </View>
      );
    }

    if (status === DestinationSearchStatus.Failed) {
      return renderNotice(
        'bagDestination.overseas.failed',
        'bagDestination.overseas.failedHint'
      );
    }

    if (places.length === 0) {
      return renderNotice(
        'bagDestination.overseas.empty',
        'bagDestination.overseas.emptyHint'
      );
    }

    return places.map((place, index) => (
      <TouchableOpacity
        key={`${place.latitude},${place.longitude},${place.name}`}
        style={[styles.row, index > 0 && styles.rowDivider]}
        onPress={() => onSelectPlace(place)}
        disabled={saving}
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
        accessibilityState={{ disabled: saving, busy: savingPlace === place }}
      >
        <View style={styles.rowText}>
          <PretendardText
            style={styles.name}
            weight='medium'
            numberOfLines={2}
          >
            {place.name}
          </PretendardText>
          {place.subtitle ? (
            <PretendardText style={styles.meta} numberOfLines={2}>
              {place.subtitle}
            </PretendardText>
          ) : null}
        </View>
        {savingPlace === place && <ActivityIndicator color={Acg.ink} />}
      </TouchableOpacity>
    ));
  };

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={[
        styles.content,
        { paddingBottom: bottomInset + AcgLayout.screenPadding },
      ]}
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps='handled'
      keyboardDismissMode='on-drag'
    >
      {renderBody()}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: AcgLayout.screenPadding,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: AcgRow.minHeight,
    paddingVertical: AcgRow.paddingVertical,
  },
  rowDivider: {
    borderTopWidth: 1,
    borderTopColor: Acg.hairline,
  },
  rowText: {
    flex: 1,
    gap: 2,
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
    alignItems: 'center',
    gap: 8,
    paddingTop: AcgLayout.emptyStateTop,
  },
  noticeTitle: {
    ...AcgType.rowTitle,
    color: Acg.ink,
    textAlign: 'center',
  },
  noticeHint: {
    ...AcgType.body,
    color: Acg.textMuted,
    textAlign: 'center',
  },
  retry: {
    ...AcgPillButton,
    marginTop: 8,
    justifyContent: 'center',
    backgroundColor: Acg.controlFill,
  },
  retryText: {
    ...AcgType.control,
    color: Acg.ink,
  },
});

export default observer(OverseasDestinationResultsView);
