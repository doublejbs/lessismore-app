import { FC, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { observer } from 'mobx-react-lite';
import PretendardText from '@/components/PretendardText';
import FloatingPillButton from '@/components/FloatingPillButton';
import { Acg, AcgLayout, AcgType } from '@/constants/DesignTokens';
import TripExchangeConsentSource from '@/model/trip-exchange/TripExchangeConsentSource';
import { TRIP_EXCHANGE_MIN_GEAR_COUNT } from '@/model/trip-exchange/TripExchangeConstants';
import app from '@/model/app/App';

interface Props {
  source: TripExchangeConsentSource;
  // 동의 뒤 할 일. 세그먼트는 동의 문서 구독으로 화면이 바뀌므로 넘기지 않는다.
  onAgreed?: () => void;
  onLater: () => void;
  bottomInset: number;
}

interface ConsentPoint {
  readonly icon: 'list-outline' | 'globe-outline' | 'search-outline' | 'toggle-outline';
  readonly title: string;
  readonly body: string;
}

/**
 * 공유 동의(TX-2). 한 화면에 네 가지 — 무엇이 공유되나 · 누구나 본다(웹·검색) · 조건으로 찾아본다 ·
 * 언제든 끈다. 동의를 미리 체크해 두지 않는다. 주 액션은 라임 알약 하나, 보조는 `나중에`.
 */
const TripExchangeConsentView: FC<Props> = ({
  source,
  onAgreed,
  onLater,
  bottomInset,
}) => {
  const l10n = app.getL10n();
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    app.getAnalyticsManager()?.logEvent('trip_exchange_consent_view', { source });
  }, [source]);

  const points: ConsentPoint[] = [
    {
      icon: 'list-outline',
      title: l10n.t('tripExchange.consent.sharedTitle'),
      body: `${l10n.t('tripExchange.consent.sharedBody')}\n${l10n.t('tripExchange.consent.notSharedBody')}\n${l10n.t('tripExchange.consent.scopeBody', { count: TRIP_EXCHANGE_MIN_GEAR_COUNT })}`,
    },
    {
      icon: 'globe-outline',
      title: l10n.t('tripExchange.consent.publicTitle'),
      // 공유 범위 버전 2(TX-2) — 공개된 여행에는 누구나 질문을 남길 수 있다(TX-13).
      body: `${l10n.t('tripExchange.consent.publicBody')}\n${l10n.t('tripExchange.consent.commentBody')}`,
    },
    {
      icon: 'search-outline',
      title: l10n.t('tripExchange.consent.exploreTitle'),
      body: l10n.t('tripExchange.consent.exploreBody'),
    },
    {
      icon: 'toggle-outline',
      title: l10n.t('tripExchange.consent.revokeTitle'),
      body: l10n.t('tripExchange.consent.revokeBody'),
    },
  ];

  const handleAgree = async () => {
    const consentStore = app.getTripExchangeConsentStore();

    if (isSubmitting || !consentStore) {
      return;
    }

    if (!app.getFirebase().isLoggedIn()) {
      app.getLogInAlertManager()?.show();

      return;
    }

    setIsSubmitting(true);

    try {
      await consentStore.agree();
      app.getAnalyticsManager()?.logEvent('trip_exchange_consent_agree', { source });
      onAgreed?.();
    } catch (error) {
      console.warn('여행 공유 동의 저장 실패:', error); // l10n-ignore: 개발자 로그
      app.getToastManager()?.showSimple(l10n.t('tripExchange.consent.failed'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLater = () => {
    app.getAnalyticsManager()?.logEvent('trip_exchange_consent_later', { source });
    onLater();
  };

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <PretendardText weight='semibold' style={styles.title}>
          {l10n.t('tripExchange.consent.title')}
        </PretendardText>
        {points.map((point, index) => (
          <View key={point.icon} style={[styles.point, index > 0 && styles.divided]}>
            <Ionicons name={point.icon} size={20} color={Acg.ink} />
            <View style={styles.pointText}>
              <PretendardText weight='medium' style={styles.pointTitle}>
                {point.title}
              </PretendardText>
              <PretendardText style={styles.pointBody}>{point.body}</PretendardText>
            </View>
          </View>
        ))}
      </ScrollView>
      <View style={[styles.actions, { paddingBottom: bottomInset }]}>
        <FloatingPillButton
          label={l10n.t('tripExchange.consent.agree')}
          onPress={handleAgree}
          disabled={isSubmitting}
          style={styles.agreeButton}
        />
        <TouchableOpacity
          style={styles.laterButton}
          onPress={handleLater}
          accessibilityRole='button'
          disabled={isSubmitting}
        >
          <PretendardText weight='medium' style={styles.laterLabel}>
            {l10n.t('tripExchange.consent.later')}
          </PretendardText>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingBottom: AcgLayout.section,
  },
  title: {
    ...AcgType.sectionTitle,
    color: Acg.ink,
    marginBottom: 12,
  },
  point: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingVertical: 14,
  },
  divided: {
    borderTopWidth: 1,
    borderTopColor: Acg.hairline,
  },
  pointText: {
    flex: 1,
    gap: 4,
  },
  pointTitle: {
    ...AcgType.rowTitle,
    color: Acg.ink,
  },
  pointBody: {
    ...AcgType.body,
    color: Acg.textMuted,
  },
  actions: {
    paddingTop: 12,
    alignItems: 'stretch',
    gap: 4,
  },
  agreeButton: {
    justifyContent: 'center',
  },
  laterButton: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  laterLabel: {
    ...AcgType.control,
    color: Acg.textMuted,
  },
});

export default observer(TripExchangeConsentView);
