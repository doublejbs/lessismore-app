import { FC } from 'react';
import { StyleSheet, View } from 'react-native';
import { observer } from 'mobx-react-lite';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Layout from '@/components/Layout';
import { AcgLayout, Spacing } from '@/constants/DesignTokens';
import TripExchangeConsentSource from '@/model/trip-exchange/TripExchangeConsentSource';
import app from '@/model/app/App';
import TripExchangeConsentView from './TripExchangeConsentView';
import TripExchangeHeaderView, {
  IS_IOS,
  TRIP_EXCHANGE_IOS_EDGES,
} from './TripExchangeHeaderView';

// iOS 네이티브 내비게이션 바 높이 — 투명 헤더 아래에서 본문을 시작시키는 보정값.
const NATIVE_HEADER_HEIGHT = 44;

// 라우트 파라미터 → 연 자리(TX-7 `source`). 없으면 정보 탭 공유 설정에서 연 것이다(TX-6).
const toConsentSource = (value: string | undefined) => {
  if (value === TripExchangeConsentSource.Segment) {
    return TripExchangeConsentSource.Segment;
  }

  if (value === TripExchangeConsentSource.Home) {
    return TripExchangeConsentSource.Home;
  }

  return TripExchangeConsentSource.Settings;
};

/**
 * 동의 단독 화면(TX-2·TX-6). `둘러보기` 미리 보기의 잠금 카드(TX-12)·홈 카드(HM-18)·공유 설정에서 연다 —
 * 동의하든 `나중에`든 연 자리로 돌아간다(미리 보기는 동의 문서 구독으로 목록·안내로 바뀐다).
 */
const TripExchangeConsentScreenView: FC = () => {
  const router = useRouter();
  const { source } = useLocalSearchParams<{ source?: string }>();
  const insets = useSafeAreaInsets();

  const handleDone = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  };

  return (
    <Layout
      paddingHorizontal={0}
      edges={IS_IOS ? TRIP_EXCHANGE_IOS_EDGES : undefined}
    >
      <TripExchangeHeaderView title={app.getL10n().t('tripExchange.settings.title')} />
      <View
        style={[
          styles.body,
          IS_IOS && { paddingTop: insets.top + NATIVE_HEADER_HEIGHT + Spacing.item },
        ]}
      >
        <TripExchangeConsentView
          source={toConsentSource(source)}
          onAgreed={handleDone}
          onLater={handleDone}
          bottomInset={AcgLayout.titleDescriptionGap}
        />
      </View>
    </Layout>
  );
};

const styles = StyleSheet.create({
  // 헤더(Android 커스텀)가 자체 좌우 패딩을 가지므로 화면 패딩은 본문에만 둔다.
  body: {
    flex: 1,
    paddingHorizontal: AcgLayout.screenPadding,
  },
});

export default observer(TripExchangeConsentScreenView);
