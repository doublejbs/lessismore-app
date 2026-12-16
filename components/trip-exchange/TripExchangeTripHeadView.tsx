import { FC } from 'react';
import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { observer } from 'mobx-react-lite';
import PretendardText from '@/components/PretendardText';
import { Acg, AcgType } from '@/constants/DesignTokens';
import PublicTrip from '@/model/trip-exchange/PublicTrip';
import app from '@/model/app/App';

interface Props {
  trip: PublicTrip;
}

/**
 * 여행 머리(TX-5) — 제목 + 메타(`2026년 1월 · 1박 2일 · 닉네임`) + 등록 박지.
 * 여행 상세와 미리 보기 맛보기 카드(TX-12)가 함께 쓴다.
 */
const TripExchangeTripHeadView: FC<Props> = ({ trip }) => {
  const l10n = app.getL10n();
  const separator = l10n.t('common.metaSeparator');
  const campSpotName = trip.getCampSpotName();

  return (
    <View>
      <PretendardText weight='semibold' style={styles.title}>
        {trip.getName()}
      </PretendardText>
      <PretendardText style={styles.meta}>
        {trip.getDetailMetaParts().join(separator)}
      </PretendardText>
      {campSpotName ? (
        <View
          style={styles.campSpot}
          accessible
          accessibilityLabel={`${l10n.t('tripExchange.detail.campSpotLabel')}, ${campSpotName}`}
        >
          <Ionicons name='location-outline' size={16} color={Acg.textMuted} />
          <PretendardText style={styles.meta} numberOfLines={1}>
            {campSpotName}
          </PretendardText>
        </View>
      ) : null}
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
  campSpot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
});

export default observer(TripExchangeTripHeadView);
