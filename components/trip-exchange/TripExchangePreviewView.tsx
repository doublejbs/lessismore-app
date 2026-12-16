import { FC, ReactNode, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  LayoutChangeEvent,
  Platform,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { BlurTargetView, BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { observer } from 'mobx-react-lite';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import PretendardText from '@/components/PretendardText';
import {
  Acg,
  AcgLayout,
  AcgPillButton,
  AcgType,
  Spacing,
} from '@/constants/DesignTokens';
import { getFloatingActionBottom } from '@/constants/FloatingAction';
import PublicTrip from '@/model/trip-exchange/PublicTrip';
import { TRIP_EXCHANGE_PREVIEW_BLURRED_SIZE } from '@/model/trip-exchange/TripExchangeConstants';
import TripExchangeDetailSource from '@/model/trip-exchange/TripExchangeDetailSource';
import TripExchangePreview from '@/model/trip-exchange/TripExchangePreview';
import app from '@/model/app/App';
import TripExchangeTripCardView from './TripExchangeTripCardView';

interface Props {
  preview: TripExchangePreview;
  // 잠금 카드(TX-12) — 동의 상태에 따라 내용이 다르다. 화면 하단에 고정해 띄운다.
  renderLockCard: () => ReactNode;
  // 목록 끝 여백(탭바 몫).
  bottomInset: number;
}

// 카드 모양·색 막대는 남고 글자는 읽히지 않을 만큼의 블러 세기(TX-12).
const BLUR_INTENSITY = 20;
// 안드로이드는 세기를 이 값으로 나눈다(기본 4는 너무 약해 글자가 읽힌다).
const ANDROID_BLUR_REDUCTION_FACTOR = 1.5;
// 흐린 자리 아래쪽이 흰 지면으로 녹아드는 페이드 — 자리 높이 중 이 비율부터 시작한다(TX-12).
const BOTTOM_FADE_START = 0.45;

/**
 * `둘러보기` 미리 보기(TX-12) — 동의 + 자격이 없을 때. 첫 여행은 목록 카드(TX-4)로 또렷하게,
 * 그 아래 카드 최대 2장을 화면 폭 전체로 흐리게 깐다(아래로 흰색 페이드). 흐린 카드는 누를 수 없고
 * 스크린 리더에서도 숨긴다. 잠금 카드는 스크롤과 무관하게 화면 하단(탭바 위)에 고정한다 —
 * 여행이 몇 개든(0개·로딩·실패 포함) 같은 자리다.
 * 조건 칩은 두지 않는다(누를 수 없는 칩을 두지 않는다).
 */
const TripExchangePreviewView: FC<Props> = ({
  preview,
  renderLockCard,
  bottomInset,
}) => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  // 여행 만들기 플로팅 버튼(BagAddView)과 같은 기준 — 탭바 바로 위.
  const dockBottom = getFloatingActionBottom(insets.bottom);
  const l10n = app.getL10n();
  const trips = preview.getTrips();
  // 안드로이드 블러는 대상 뷰를 ref로 지정해야 한다(expo-blur BlurTargetView).
  const blurTargetRef = useRef<View>(null);
  // 하단 고정 잠금 카드가 마지막 내용을 가리지 않게 스크롤 끝에 카드 높이만큼 여백을 둔다.
  const [lockCardHeight, setLockCardHeight] = useState(0);

  useEffect(() => {
    void preview.load();
    // 잠금 카드 문구의 실제 개수(TX-12 원칙 4) — 세션 동안 한 번만 센다.
    void preview.loadTotalCount();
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

  const handleLockCardLayout = (event: LayoutChangeEvent) => {
    setLockCardHeight(event.nativeEvent.layout.height);
  };

  const renderVeil = () => {
    if (Platform.OS === 'web') {
      return <View style={[StyleSheet.absoluteFill, styles.webVeil]} />;
    }

    return (
      <BlurView
        intensity={BLUR_INTENSITY}
        tint='light'
        blurTarget={blurTargetRef}
        blurMethod='dimezisBlurView'
        // 안드로이드는 세기를 기본 4로 나눠 iOS보다 약하다 — 카드 모양만 남고 글자는 읽히지 않게 맞춘다.
        blurReductionFactor={ANDROID_BLUR_REDUCTION_FACTOR}
        style={StyleSheet.absoluteFill}
      />
    );
  };

  // 흐린 자리는 화면 폭 전체다 — 좌우 패딩에서 블러가 칼같이 잘리지 않게 패딩 밖까지 넓힌다(TX-12).
  const renderLockedTrips = (lockedTrips: PublicTrip[]) => {
    return (
      <View style={styles.lockedArea}>
        <BlurTargetView
          ref={blurTargetRef}
          style={styles.lockedCards}
          pointerEvents='none'
          accessibilityElementsHidden
          importantForAccessibility='no-hide-descendants'
        >
          {lockedTrips.map(trip => (
            <TripExchangeTripCardView
              key={trip.getId()}
              trip={trip}
              onPress={handlePressTrip}
              disabled
            />
          ))}
        </BlurTargetView>
        {renderVeil()}
        {/* 아래가 갑자기 끝나지 않게 흰 지면으로 녹인다 — 목록이 계속되는 느낌. */}
        <LinearGradient
          colors={[Acg.paperClear, Acg.paper]}
          locations={[BOTTOM_FADE_START, 1]}
          style={StyleSheet.absoluteFill}
          pointerEvents='none'
        />
      </View>
    );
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

    return <TripExchangeTripCardView trip={trips[0]} onPress={handlePressTrip} />;
  };

  // 첫 카드 아래 흐리게 깔 카드(로딩·실패·0~1개면 없다).
  const lockedTrips =
    preview.isFailed() || (!preview.isLoaded() && preview.isLoading())
      ? []
      : trips.slice(1, 1 + TRIP_EXCHANGE_PREVIEW_BLURRED_SIZE);

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {renderTrips()}
        {lockedTrips.length > 0 ? renderLockedTrips(lockedTrips) : null}
        <View
          style={{
            minHeight: Math.max(
              bottomInset,
              dockBottom + lockCardHeight + Spacing.item
            ),
          }}
        />
      </ScrollView>
      <View
        style={[styles.lockDock, { bottom: dockBottom }]}
        pointerEvents='box-none'
      >
        <View onLayout={handleLockCardLayout}>{renderLockCard()}</View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  // 흐린 자리를 화면 폭 전체로 넓히려고 스크롤 뷰 자체를 바깥 패딩 밖까지 편다(내용은 안쪽 패딩).
  scroll: {
    flex: 1,
    marginHorizontal: -AcgLayout.screenPadding,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: AcgLayout.screenPadding,
  },
  lockedArea: {
    marginHorizontal: -AcgLayout.screenPadding,
    overflow: 'hidden',
  },
  // 카드는 다른 화면 요소와 같은 좌우선에 둔다. 위 여백도 흐린 자리 안에 둬 카드 위 가장자리가 잘리지 않는다.
  lockedCards: {
    paddingHorizontal: AcgLayout.screenPadding,
    paddingTop: Spacing.item,
    gap: Spacing.item,
  },
  // 잠금 카드를 화면 하단(탭바 위)에 고정한다 — 스크롤해도 주 액션이 늘 같은 자리에 있다.
  lockDock: {
    position: 'absolute',
    left: 0,
    right: 0,
  },
  webVeil: {
    backgroundColor: Acg.veilFill,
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
