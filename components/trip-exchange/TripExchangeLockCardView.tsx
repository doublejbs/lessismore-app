import { FC } from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { observer } from 'mobx-react-lite';
import { useRouter } from 'expo-router';
import PretendardText from '@/components/PretendardText';
import FloatingPillButton from '@/components/FloatingPillButton';
import { Acg, AcgLayout, AcgRadius, AcgType } from '@/constants/DesignTokens';
import TripExchangeConsentStore from '@/model/store/TripExchangeConsentStore';
import TripExchangeConsentSource from '@/model/trip-exchange/TripExchangeConsentSource';
import { TRIP_EXCHANGE_LOCK_COUNT_MIN } from '@/model/trip-exchange/TripExchangeConstants';
import app from '@/model/app/App';
import TripExchangeEligibilityView from './TripExchangeEligibilityView';

interface Props {
  consentStore: TripExchangeConsentStore;
  // 자격 미달 안내의 `여행 만들기`(TX-3).
  onCreateTrip: () => void;
  /**
   * 전체 공유 여행 수(서버 집계 근사치, TX-12). 모르거나 `TRIP_EXCHANGE_LOCK_COUNT_MIN` 미만이면
   * 개수 없는 문구를 쓴다 — 실제 값만 말한다(원칙 4).
   */
  totalCount: number | null;
  // 흐린 카드 위에 겹칠 때(TX-12) 기본 위 여백을 지우는 등 자리 조정용.
  style?: StyleProp<ViewStyle>;
}

/**
 * 미리 보기 아래 잠금 카드(TX-12). 동의 전 → 안내 + `공유하고 전체 보기`(라임 — 이 화면의 주 액션),
 * 동의했지만 자격 미달 → TX-3 안내. 면은 연회색 채움 + 모서리 12, 그림자 없음(HM-8). 흐린 카드 위에
 * 겹칠 때는 감싸는 쪽이 `style`로 흰 면 + 그림자를 준다.
 */
const TripExchangeLockCardView: FC<Props> = ({
  consentStore,
  onCreateTrip,
  totalCount,
  style,
}) => {
  const router = useRouter();
  const l10n = app.getL10n();

  // 동의 화면(TX-2)을 연다 — 비로그인이면 로그인부터(AU).
  const handleUnlock = () => {
    if (!app.getFirebase().isLoggedIn()) {
      app.getLogInAlertManager()?.show();

      return;
    }

    router.push({
      pathname: '/trip-exchange-consent',
      params: { source: TripExchangeConsentSource.Segment },
    });
  };

  const title =
    totalCount !== null && totalCount >= TRIP_EXCHANGE_LOCK_COUNT_MIN
      ? l10n.t('tripExchange.preview.lockTitleCount', { count: totalCount })
      : l10n.t('tripExchange.preview.lockTitle');

  if (consentStore.isActive()) {
    return (
      <View style={[styles.card, style]}>
        <TripExchangeEligibilityView
          consentStore={consentStore}
          onCreateTrip={onCreateTrip}
        />
      </View>
    );
  }

  return (
    <View style={[styles.card, style]}>
      <PretendardText weight='medium' style={styles.title}>
        {title}
      </PretendardText>
      <FloatingPillButton
        label={l10n.t('tripExchange.preview.unlock')}
        onPress={handleUnlock}
        style={styles.inlinePill}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    marginTop: AcgLayout.section,
    padding: AcgLayout.communityCardPadding,
    gap: AcgLayout.communityCardGap,
    alignItems: 'stretch',
    backgroundColor: Acg.controlFill,
    borderRadius: AcgRadius.thumb,
  },
  // 카드 안에 놓인 버튼이라 떠 있는 알약 그림자를 끈다(HM-8 — 그림자는 지도 위·플로팅 요소만).
  inlinePill: {
    boxShadow: 'none',
  },
  title: {
    ...AcgType.rowTitle,
    color: Acg.ink,
    textAlign: 'center',
  },
});

export default observer(TripExchangeLockCardView);
