import { FC } from 'react';
import { StyleSheet, View } from 'react-native';
import { observer } from 'mobx-react-lite';
import PretendardText from '@/components/PretendardText';
import TranslationToggleView from '@/components/translation/TranslationToggleView';
import { Acg, AcgType } from '@/constants/DesignTokens';
import PublicTrip from '@/model/trip-exchange/PublicTrip';
import {
  createTripContent,
  TRANSLATION_NAME_FIELD,
} from '@/model/translation/TranslatableContent';
import app from '@/model/app/App';

interface Props {
  trip: PublicTrip;
}

/**
 * 여행 머리(TX-5) — 제목 + 메타(`2026년 1월 · 1박 2일 · 닉네임`).
 * 여행지·날씨는 아래 조건 줄(TripExchangeTripConditionsView)이 맡는다.
 */
const TripExchangeTripHeadView: FC<Props> = ({ trip }) => {
  const l10n = app.getL10n();
  const translatable = createTripContent(trip);
  const separator = l10n.t('common.metaSeparator');

  return (
    <View>
      <PretendardText weight='semibold' style={styles.title}>
        {app
          .getContentTranslationStore()
          .getText(translatable, TRANSLATION_NAME_FIELD)}
      </PretendardText>
      <PretendardText style={styles.meta}>
        {trip.getDetailMetaParts().join(separator)}
      </PretendardText>
      <TranslationToggleView content={translatable} style={styles.translation} />
    </View>
  );
};

const styles = StyleSheet.create({
  title: {
    ...AcgType.screenTitle,
    color: Acg.ink,
  },
  meta: {
    ...AcgType.rowSubtitle,
    color: Acg.textMuted,
    marginTop: 4,
  },
  // 44pt 버튼의 위아래 여유만큼 당겨 메타 줄·아래 조건 줄과의 글자 간격을 유지한다.
  translation: {
    marginVertical: -8,
  },
});

export default observer(TripExchangeTripHeadView);
