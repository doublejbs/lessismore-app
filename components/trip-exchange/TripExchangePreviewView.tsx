import { FC, ReactElement, useEffect } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { observer } from 'mobx-react-lite';
import { useRouter } from 'expo-router';
import PretendardText from '@/components/PretendardText';
import {
  Acg,
  AcgLayout,
  AcgPillButton,
  AcgType,
  Spacing,
} from '@/constants/DesignTokens';
import PublicTrip from '@/model/trip-exchange/PublicTrip';
import TripExchangeDetailSource from '@/model/trip-exchange/TripExchangeDetailSource';
import TripExchangePreview from '@/model/trip-exchange/TripExchangePreview';
import app from '@/model/app/App';
import TripExchangeTripRowView from './TripExchangeTripRowView';

interface Props {
  preview: TripExchangePreview;
  // 미리 보기 아래 잠금 카드(TX-12) — 동의 상태에 따라 내용이 다르다.
  lockCard: ReactElement;
  // 목록 끝 여백(탭바 몫).
  bottomInset: number;
}

/**
 * `둘러보기` 미리 보기(TX-12) — 최근 공유 여행 5개 + 잠금 카드. 조건 칩은 두지 않는다
 * (누를 수 없는 칩을 두지 않는다). 공유된 여행이 없어도 잠금 카드는 남긴다(먼저 공유할 이유).
 */
const TripExchangePreviewView: FC<Props> = ({ preview, lockCard, bottomInset }) => {
  const router = useRouter();
  const l10n = app.getL10n();
  const trips = preview.getTrips();

  useEffect(() => {
    void preview.load();
  }, [preview]);

  const handlePressTrip = (trip: PublicTrip) => {
    router.push({
      pathname: '/trip-exchange/[id]',
      params: { id: trip.getId(), source: TripExchangeDetailSource.Preview },
    });
  };

  const handleRetry = () => {
    void preview.load(true);
  };

  const renderTrips = () => {
    if (!preview.isLoaded() && preview.isLoading()) {
      return <ActivityIndicator style={styles.loading} color={Acg.ink} />;
    }

    if (preview.isFailed()) {
      return (
        <View style={styles.emptyContainer}>
          <PretendardText style={styles.emptyText}>
            {l10n.t('tripExchange.list.loadFailed')}
          </PretendardText>
          <TouchableOpacity
            style={styles.textButton}
            onPress={handleRetry}
            accessibilityRole='button'
          >
            <PretendardText weight='semibold' style={styles.textButtonLabel}>
              {l10n.t('common.retry')}
            </PretendardText>
          </TouchableOpacity>
        </View>
      );
    }

    if (trips.length === 0) {
      return (
        <View style={styles.emptyContainer}>
          <PretendardText style={styles.emptyText}>
            {l10n.t('tripExchange.list.emptyTitle')}
          </PretendardText>
        </View>
      );
    }

    return trips.map((trip, index) => (
      <TripExchangeTripRowView
        key={trip.getId()}
        trip={trip}
        divided={index > 0}
        onPress={handlePressTrip}
      />
    ));
  };

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {renderTrips()}
      {lockCard}
      <View style={{ minHeight: bottomInset }} />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
  },
  loading: {
    marginVertical: AcgLayout.emptyStateTop,
  },
  emptyContainer: {
    marginVertical: AcgLayout.emptyStateTop,
    alignItems: 'center',
    gap: AcgLayout.titleDescriptionGap,
  },
  emptyText: {
    ...AcgType.body,
    color: Acg.textMuted,
    textAlign: 'center',
  },
  textButton: {
    minHeight: AcgPillButton.minHeight,
    paddingHorizontal: Spacing.item,
    justifyContent: 'center',
  },
  textButtonLabel: {
    ...AcgType.control,
    color: Acg.ink,
    textDecorationLine: 'underline',
  },
});

export default observer(TripExchangePreviewView);
