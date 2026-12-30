import { FC, useEffect, useRef, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { observer } from 'mobx-react-lite';
import PretendardText from '@/components/PretendardText';
import AcgSectionHeaderView from '@/components/acg/AcgSectionHeaderView';
import TripExchangeTripCardView from '@/components/trip-exchange/TripExchangeTripCardView';
import { Acg, AcgLayout, AcgType } from '@/constants/DesignTokens';
import useAutoTranslateTrips from '@/hooks/useAutoTranslateTrips';
import BagViewSegment from '@/model/bag/BagViewSegment';
import { setPendingBagViewSegment } from '@/model/bag/BagViewSegmentHandoff';
import PublicTrip from '@/model/trip-exchange/PublicTrip';
import TripExchangeConsentSource from '@/model/trip-exchange/TripExchangeConsentSource';
import TripExchangeDetailSource from '@/model/trip-exchange/TripExchangeDetailSource';
import TripExchangePreview from '@/model/trip-exchange/TripExchangePreview';
import { HOME_TRIP_EXCHANGE_SIZE } from '@/model/trip-exchange/TripExchangeConstants';
import app from '@/model/app/App';
import {
  getHomeCarouselCardWidth,
  getHomeCarouselPage,
  getHomeCarouselSnapInterval,
  HOME_CAROUSEL_CARD_GAP,
} from './HomeCarouselLayout';
import HomeCarouselPageDotsView from './HomeCarouselPageDotsView';

interface Props {
  preview: TripExchangePreview;
}

/**
 * HM-18 `다른 사람 배낭` — 둘러보기 미리 보기(TX-12) 중 최대 3개를 상세 미리 보기 카드(TX-4) 가로
 * 캐러셀로. 폭·간격·스냅·쪽 점은 `useless가 고른 박지`(HM-11) 캐러셀과 같다(`HomeCarouselLayout`).
 * 0건·조회 실패·로딩 중에는 아무것도 그리지 않는다(HM-14 — 자리를 잡지 않는다). 라임을 쓰지 않는다.
 * 카드를 누르면 동의한 사용자는 여행 상세, 동의 전이면 동의 화면(비로그인은 로그인)으로 간다.
 * `전체 보기`는 여행 탭 `둘러보기` 세그먼트로 간다(동의 전이면 미리 보기 + 잠금 카드).
 */
const HomeTripExchangeView: FC<Props> = ({ preview }) => {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const [activePage, setActivePage] = useState(0);
  const l10n = app.getL10n();
  const trips = preview.getTrips(HOME_TRIP_EXCHANGE_SIZE);
  const isVisible = trips.length > 0;
  // 섹션 노출은 화면 수명 동안 한 번만 남긴다 — 포커스·차단 변경으로 다시 그려질 때마다 세지 않는다.
  const viewLoggedRef = useRef(false);

  useAutoTranslateTrips(trips);

  useEffect(() => {
    if (!isVisible || viewLoggedRef.current) {
      return;
    }

    viewLoggedRef.current = true;
    app.getAnalyticsManager()?.logEvent('home_trip_exchange_view');
  }, [isVisible]);

  if (!isVisible) {
    return null;
  }

  // 동의 전이면 상세 대신 동의 화면을 띄운다(HM-18) — 비로그인이면 로그인부터. 동의 상태를 아직
  // 모르면(로딩 중·오프라인) 동의한 사용자를 잘못 막지 않게 상세를 연다.
  const handleOpenTrip = (trip: PublicTrip) => {
    const consentStore = app.getTripExchangeConsentStore();

    app.getAnalyticsManager()?.logEvent('home_trip_exchange_open');

    if (!app.getFirebase().isLoggedIn()) {
      app.getLogInAlertManager()?.show();

      return;
    }

    if (
      consentStore &&
      consentStore.isLoaded() &&
      !consentStore.isOfflineUnknown() &&
      !consentStore.isActive()
    ) {
      router.push({
        pathname: '/trip-exchange-consent',
        params: { source: TripExchangeConsentSource.Home },
      });

      return;
    }

    router.push({
      pathname: '/trip-exchange/[id]',
      params: { id: trip.getId(), source: TripExchangeDetailSource.Home },
    });
  };

  const cardWidth = getHomeCarouselCardWidth(width, trips.length);

  const handleScroll = (offsetX: number) => {
    setActivePage(getHomeCarouselPage(offsetX, cardWidth, trips.length));
  };

  const handleOpenAll = () => {
    app.getAnalyticsManager()?.logEvent('home_trip_exchange_more');
    setPendingBagViewSegment(BagViewSegment.Explore);
    router.push('/bag');
  };

  return (
    <View style={styles.section}>
      {/* `전체 보기`는 머리 우측 — 창고 미리보기(HM-4)와 같은 자리·모양. */}
      <View style={styles.headerRow}>
        <View style={styles.headerTitle}>
          <AcgSectionHeaderView title={l10n.t('home.tripExchangeTitle')} />
        </View>
        <TouchableOpacity
          style={styles.moreLink}
          onPress={handleOpenAll}
          activeOpacity={0.7}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          accessibilityRole='button'
          accessibilityLabel={l10n.t('home.tripExchangeViewAll')}
        >
          <PretendardText weight='semibold' style={styles.moreText}>
            {l10n.t('common.viewAll')}
          </PretendardText>
          <Ionicons name='chevron-forward' size={16} color={Acg.textMuted} />
        </TouchableOpacity>
      </View>
      {trips.length === 1 ? (
        <TripExchangeTripCardView trip={trips[0]} onPress={handleOpenTrip} />
      ) : (
        <>
          {/* 카드 높이를 가장 긴 카드에 맞춘다(contentContainer `alignItems: 'stretch'`). */}
          <ScrollView
            horizontal={true}
            showsHorizontalScrollIndicator={false}
            snapToInterval={getHomeCarouselSnapInterval(cardWidth)}
            snapToAlignment='start'
            decelerationRate='fast'
            style={styles.carousel}
            contentContainerStyle={styles.carouselContent}
            onScroll={event => handleScroll(event.nativeEvent.contentOffset.x)}
            scrollEventThrottle={16}
          >
            {trips.map(trip => (
              <TripExchangeTripCardView
                key={trip.getId()}
                trip={trip}
                onPress={handleOpenTrip}
                style={{ width: cardWidth }}
              />
            ))}
          </ScrollView>
          <HomeCarouselPageDotsView count={trips.length} activePage={activePage} />
        </>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  // 홈 섹션 사이 간격(HM-4·HM-11과 같은 값).
  section: {
    marginBottom: 26,
  },
  carousel: {
    marginHorizontal: -AcgLayout.screenPadding,
  },
  carouselContent: {
    alignItems: 'stretch',
    gap: HOME_CAROUSEL_CARD_GAP,
    paddingHorizontal: AcgLayout.screenPadding,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  headerTitle: {
    flex: 1,
  },
  moreLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    // 제목(18/24)의 첫 줄 세로 중앙에 링크(14/20)를 맞추는 광학 보정.
    paddingTop: 2,
  },
  moreText: {
    ...AcgType.control,
    color: Acg.textMuted,
  },
});

export default observer(HomeTripExchangeView);
