import { FC } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { observer } from 'mobx-react-lite';
import PretendardText from '@/components/PretendardText';
import FloatingPillButton from '@/components/FloatingPillButton';
import AcgDisplayText from '@/components/acg/AcgDisplayText';
import { Acg, AcgLayout, AcgType } from '@/constants/DesignTokens';
import TripExchangeConsentStore from '@/model/store/TripExchangeConsentStore';
import { TRIP_EXCHANGE_MIN_GEAR_COUNT } from '@/model/trip-exchange/TripExchangeConstants';
import app from '@/model/app/App';

interface Props {
  consentStore: TripExchangeConsentStore;
  onCreateTrip: () => void;
}

/**
 * 자격 미달 안내(TX-3) — 동의했지만 공유 중인 여행(장비 5개 이상)이 없을 때.
 * 자격은 서버가 계산한다(DM-39 `eligible`). 동의 직후 계산 전(null)이면 확인 중으로 둔다.
 */
const TripExchangeEligibilityView: FC<Props> = ({ consentStore, onCreateTrip }) => {
  const l10n = app.getL10n();

  if (consentStore.getEligible() === null) {
    return (
      <View style={styles.container}>
        <ActivityIndicator color={Acg.ink} />
        <PretendardText style={styles.body}>
          {l10n.t('tripExchange.eligibility.pending')}
        </PretendardText>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <PretendardText weight='semibold' style={styles.title}>
        {l10n.t('tripExchange.eligibility.title', {
          count: TRIP_EXCHANGE_MIN_GEAR_COUNT,
        })}
      </PretendardText>
      <View style={styles.current}>
        <PretendardText style={styles.currentLabel}>
          {l10n.t('tripExchange.eligibility.currentLabel')}
        </PretendardText>
        <AcgDisplayText style={styles.currentValue}>
          {`${consentStore.getMaxTripGearCount()} / ${TRIP_EXCHANGE_MIN_GEAR_COUNT}`}
        </AcgDisplayText>
      </View>
      <FloatingPillButton
        label={l10n.t('tripExchange.eligibility.createTrip')}
        onPress={onCreateTrip}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginTop: AcgLayout.emptyStateTop,
    alignItems: 'center',
    gap: 16,
  },
  title: {
    ...AcgType.rowTitle,
    color: Acg.ink,
    textAlign: 'center',
  },
  body: {
    ...AcgType.body,
    color: Acg.textMuted,
    textAlign: 'center',
  },
  current: {
    alignItems: 'center',
    gap: 2,
  },
  currentLabel: {
    ...AcgType.meta,
    color: Acg.textMuted,
  },
  currentValue: {
    ...AcgType.displaySmall,
    color: Acg.ink,
  },
});

export default observer(TripExchangeEligibilityView);
