import { FC } from 'react';
import { StyleSheet, View } from 'react-native';
import { observer } from 'mobx-react-lite';
import { useRouter } from 'expo-router';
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

/**
 * 동의 단독 화면(TX-2·TX-6). 공유를 다시 켤 때 연다 — 동의하면 공유 설정으로, `나중에`도 그대로 돌아간다.
 */
const TripExchangeConsentScreenView: FC = () => {
  const router = useRouter();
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
          source={TripExchangeConsentSource.Settings}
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
