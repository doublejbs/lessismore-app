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
import PretendardText from '@/components/PretendardText';
import AcgSectionHeaderView from '@/components/acg/AcgSectionHeaderView';
import {
  Acg,
  AcgLayout,
  AcgPillButton,
  AcgType,
  Spacing,
} from '@/constants/DesignTokens';
import PublicTrip from '@/model/trip-exchange/PublicTrip';
import { TRIP_EXCHANGE_PREVIEW_BLURRED_SIZE } from '@/model/trip-exchange/TripExchangeConstants';
import TripExchangeDetailSource from '@/model/trip-exchange/TripExchangeDetailSource';
import TripExchangePreview from '@/model/trip-exchange/TripExchangePreview';
import app from '@/model/app/App';
import TripExchangePreviewTeaserView from './TripExchangePreviewTeaserView';
import TripExchangeTripRowView from './TripExchangeTripRowView';

interface Props {
  preview: TripExchangePreview;
  /**
   * 잠금 카드(TX-12) — 동의 상태에 따라 내용이 다르다. 흐린 행 위에 겹칠 때는 `overlaid`가 참이다
   * (카드 바깥 여백을 지운다).
   */
  renderLockCard: (overlaid: boolean) => ReactNode;
  // 목록 끝 여백(탭바 몫).
  bottomInset: number;
}

// 흐린 행의 글자가 읽히지 않을 만큼의 블러 세기(TX-12).
const BLUR_INTENSITY = 22;
const ANDROID_BLUR_REDUCTION_FACTOR = 1.5;
// 흐린 목록 위쪽 가장자리 페이드 높이 — 흰 지면에서 블러로 경계선 없이 넘어간다(TX-12 원칙 2).
const TOP_FADE_HEIGHT = 48;

/**
 * `둘러보기` 미리 보기(TX-12) — 동의 + 자격이 없을 때. 첫 여행은 상세 맛보기 카드로 또렷하게,
 * 나머지(최대 4)는 `다른 여행` 아래 블러로 흐리게 깔고(위 가장자리는 흰색에서 페이드) 그 위에 잠금
 * 카드를 또렷하게 겹친다. 흐린 행은 누를 수 없고 스크린 리더에서도 숨긴다.
 * 여행이 1개면 맛보기 카드 + 잠금 카드, 0개면 빈 문구 + 잠금 카드(먼저 공유할 이유).
 * 조건 칩은 두지 않는다(누를 수 없는 칩을 두지 않는다).
 */
const TripExchangePreviewView: FC<Props> = ({
  preview,
  renderLockCard,
  bottomInset,
}) => {
  const router = useRouter();
  const l10n = app.getL10n();
  const trips = preview.getTrips();
  // 안드로이드 블러는 대상 뷰를 ref로 지정해야 한다(expo-blur BlurTargetView).
  const blurTargetRef = useRef<View>(null);
  // 잠금 카드가 흐린 행보다 키가 크면 흐린 자리를 카드 높이만큼 늘린다.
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
        // 안드로이드는 세기를 기본 4로 나눠 iOS보다 약하다 — 행 모양만 남고 글자는 읽히지 않게 맞춘다.
        blurReductionFactor={ANDROID_BLUR_REDUCTION_FACTOR}
        style={StyleSheet.absoluteFill}
      />
    );
  };

  const renderLockedTrips = (lockedTrips: PublicTrip[]) => {
    return (
      <View style={styles.lockedSection}>
        <AcgSectionHeaderView
          title={l10n.t('tripExchange.preview.otherTrips')}
        />
        <View
          style={[
            styles.lockedArea,
            { minHeight: lockCardHeight + AcgLayout.section * 2 },
          ]}
        >
          <BlurTargetView
            ref={blurTargetRef}
            pointerEvents='none'
            accessibilityElementsHidden
            importantForAccessibility='no-hide-descendants'
          >
            {lockedTrips.map((trip, index) => (
              <TripExchangeTripRowView
                key={trip.getId()}
                trip={trip}
                divided={index > 0}
                onPress={handlePressTrip}
                disabled
              />
            ))}
          </BlurTargetView>
          {renderVeil()}
          <LinearGradient
            colors={[Acg.paper, Acg.paperClear]}
            style={styles.topFade}
            pointerEvents='none'
          />
          <View style={styles.lockOverlay} pointerEvents='box-none'>
            <View onLayout={handleLockCardLayout}>{renderLockCard(true)}</View>
          </View>
        </View>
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

    return (
      <TripExchangePreviewTeaserView trip={trips[0]} onPress={handlePressTrip} />
    );
  };

  // 맛보기 카드 아래 흐리게 깔 행. 없으면(로딩·실패·0~1개) 잠금 카드를 그냥 아래에 둔다.
  const lockedTrips =
    preview.isFailed() || (!preview.isLoaded() && preview.isLoading())
      ? []
      : trips.slice(1, 1 + TRIP_EXCHANGE_PREVIEW_BLURRED_SIZE);

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {renderTrips()}
      {lockedTrips.length > 0
        ? renderLockedTrips(lockedTrips)
        : renderLockCard(false)}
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
  lockedSection: {
    marginTop: AcgLayout.section,
  },
  lockedArea: {
    overflow: 'hidden',
  },
  topFade: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: TOP_FADE_HEIGHT,
  },
  // 잠금 카드를 흐린 자리 가운데에 겹친다.
  lockOverlay: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'center',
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
