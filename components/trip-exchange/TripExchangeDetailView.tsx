import { FC, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { observer } from 'mobx-react-lite';
import { useRouter } from 'expo-router';
import Layout from '@/components/Layout';
import PretendardText from '@/components/PretendardText';
import FloatingPillButton from '@/components/FloatingPillButton';
import AcgSectionHeaderView from '@/components/acg/AcgSectionHeaderView';
import BottomMenuModalView from '@/components/ui/BottomMenuModalView';
import ReportReasonSheetView from '@/components/report/ReportReasonSheetView';
import {
  Acg,
  AcgLayout,
  AcgPillButton,
  AcgType,
  Color,
} from '@/constants/DesignTokens';
import { FLOATING_ACTION_HEIGHT } from '@/constants/FloatingAction';
import { canBlockAuthor, getBlockMenuText } from '@/model/block/UserBlockFlow';
import CommunityReportReason from '@/model/community/CommunityReportReason';
import { requireReportLogin } from '@/model/report/ContentReportFlow';
import PublicTripGear from '@/model/trip-exchange/PublicTripGear';
import TripExchangeDetail from '@/model/trip-exchange/TripExchangeDetail';
import app from '@/model/app/App';
import TripExchangeGearRowView from './TripExchangeGearRowView';
import TripExchangeHeaderView, {
  IS_IOS,
  TRIP_EXCHANGE_IOS_EDGES,
} from './TripExchangeHeaderView';
import TripExchangeSummaryView from './TripExchangeSummaryView';

interface Props {
  detail: TripExchangeDetail;
}

// 하단 고정 주 액션의 바닥 여백. 세이프에어리어는 Layout이 이미 뺐다.
const BOTTOM_ACTION_GAP = 16;
// 스크롤 끝·토스트가 하단 고정 알약에 가리지 않게 둔다.
const BOTTOM_SCROLL_PADDING = FLOATING_ACTION_HEIGHT + BOTTOM_ACTION_GAP * 2;

/**
 * 여행 상세(TX-5) — 읽기 전용. 요약(총 무게·카테고리 분해) → 장비 목록, 하단 고정 `이 배낭 복사해서
 * 시작하기`(라임 알약, 화면당 하나). 편집·패킹·공유 액션은 없다.
 */
const TripExchangeDetailView: FC<Props> = ({ detail }) => {
  const router = useRouter();
  const l10n = app.getL10n();
  const [showMenu, setShowMenu] = useState(false);
  const [showReportSheet, setShowReportSheet] = useState(false);
  const trip = detail.getTrip();
  const isUnavailable = detail.isUnavailable();
  const separator = l10n.t('common.metaSeparator');

  const handlePressGear = (gear: PublicTripGear) => {
    router.push({
      pathname: '/trip-exchange/gear/[id]',
      params: { id: gear.getId() },
    });
  };

  const handleCopy = () => {
    void detail.copy(router);
  };

  const handleCopyLink = () => {
    void detail.copyWebLink();
  };

  const handleReport = () => {
    if (!requireReportLogin()) {
      return;
    }

    setShowReportSheet(true);
  };

  const handleSelectReason = (reason: CommunityReportReason) => {
    void detail.report(reason);
  };

  const handleBlock = () => {
    detail.block(() => {
      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace('/');
      }
    });
  };

  const handleExcludeMine = () => {
    void detail.excludeMine();
  };

  const handleRetry = () => {
    void detail.retry();
  };

  // `⋯` 메뉴(TX-5): 웹 링크 복사 + (남의 여행) 신고·차단 / (내 여행) 공유하지 않기.
  const getMenuItems = () => {
    const items = [
      {
        icon: 'link-outline' as const,
        text: l10n.t('tripExchange.detail.copyLink'),
        onPress: handleCopyLink,
      },
    ];

    if (!trip) {
      return items;
    }

    if (detail.isMine()) {
      return [
        ...items,
        {
          icon: 'eye-off-outline' as const,
          text: l10n.t('tripExchange.detail.stopSharing'),
          onPress: handleExcludeMine,
        },
      ];
    }

    return [
      ...items,
      {
        icon: 'flag-outline' as const,
        text: l10n.t('moderation.report'),
        onPress: handleReport,
      },
      ...(canBlockAuthor(trip.getOwnerId())
        ? [
            {
              icon: 'ban-outline' as const,
              text: getBlockMenuText(trip.getOwnerName()),
              onPress: handleBlock,
            },
          ]
        : []),
    ];
  };

  const menuButton =
    detail.isInitialized() && !isUnavailable && !detail.isLoadFailed() ? (
      <TouchableOpacity
        style={styles.iconBox}
        onPress={() => setShowMenu(true)}
        activeOpacity={0.7}
        accessibilityRole='button'
        accessibilityLabel={l10n.t('tripExchange.detail.menu')}
      >
        <Ionicons name='ellipsis-horizontal' size={24} color={Color.textPrimary} />
      </TouchableOpacity>
    ) : null;

  const renderBody = () => {
    if (!detail.isInitialized()) {
      return (
        <View style={styles.center}>
          <ActivityIndicator color={Acg.ink} />
        </View>
      );
    }

    if (detail.isLoadFailed()) {
      return (
        <View style={styles.center}>
          <PretendardText style={styles.unavailableText}>
            {l10n.t('tripExchange.detail.loadFailed')}
          </PretendardText>
          <TouchableOpacity
            style={styles.textButton}
            onPress={handleRetry}
            activeOpacity={0.7}
            accessibilityRole='button'
          >
            <PretendardText weight='semibold' style={styles.textButtonLabel}>
              {l10n.t('common.retry')}
            </PretendardText>
          </TouchableOpacity>
        </View>
      );
    }

    if (isUnavailable || !trip) {
      return (
        <View style={styles.center}>
          <PretendardText style={styles.unavailableText}>
            {l10n.t('tripExchange.detail.unavailable')}
          </PretendardText>
        </View>
      );
    }

    const campSpotName = trip.getCampSpotName();

    return (
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          {
            paddingBottom: BOTTOM_SCROLL_PADDING,
          },
        ]}
        contentInsetAdjustmentBehavior='automatic'
        showsVerticalScrollIndicator={false}
      >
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
        <TripExchangeSummaryView trip={trip} />
        <View style={styles.gearSection}>
          <AcgSectionHeaderView
            title={l10n.t('tripExchange.detail.gearCount', {
              count: trip.getGearCount(),
            })}
          />
          {trip.getGears().map((gear, index) => (
            <TripExchangeGearRowView
              key={`${gear.getId()}-${index}`}
              gear={gear}
              divided={index > 0}
              onPress={handlePressGear}
            />
          ))}
        </View>
      </ScrollView>
    );
  };

  return (
    <Layout
      paddingHorizontal={0}
      edges={IS_IOS ? TRIP_EXCHANGE_IOS_EDGES : undefined}
      toastBottom={BOTTOM_SCROLL_PADDING}
    >
      {/* 여행 이름은 본문 제목이 주인공이라 내비 타이틀은 비운다(배낭 상세와 같은 관례). */}
      <TripExchangeHeaderView title='' right={menuButton} />
      {renderBody()}
      {/* 내 여행에는 복사 액션을 두지 않는다(TX-5 — 내 여행 복사는 BD-8). */}
      {detail.canCopy() && (
        <View style={styles.bottomBar}>
          <FloatingPillButton
            label={
              detail.isCopying()
                ? l10n.t('tripExchange.copy.copying')
                : l10n.t('tripExchange.detail.copy')
            }
            onPress={handleCopy}
            disabled={detail.isCopying()}
          />
        </View>
      )}
      <BottomMenuModalView
        visible={showMenu}
        onClose={() => setShowMenu(false)}
        menuItems={getMenuItems()}
      />
      <ReportReasonSheetView
        visible={showReportSheet}
        onClose={() => setShowReportSheet(false)}
        onSelect={handleSelectReason}
      />
    </Layout>
  );
};

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: AcgLayout.screenPadding,
    paddingTop: 8,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: AcgLayout.titleDescriptionGap,
    paddingHorizontal: AcgLayout.screenPadding,
  },
  textButton: {
    minHeight: AcgPillButton.minHeight,
    paddingHorizontal: AcgPillButton.paddingHorizontal,
    justifyContent: 'center',
  },
  textButtonLabel: {
    ...AcgType.control,
    color: Acg.ink,
    textDecorationLine: 'underline',
  },
  unavailableText: {
    ...AcgType.body,
    color: Acg.textMuted,
    textAlign: 'center',
  },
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
  gearSection: {
    marginTop: AcgLayout.section,
  },
  iconBox: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomBar: {
    position: 'absolute',
    left: AcgLayout.screenPadding,
    right: AcgLayout.screenPadding,
    bottom: BOTTOM_ACTION_GAP,
  },
});

export default observer(TripExchangeDetailView);
