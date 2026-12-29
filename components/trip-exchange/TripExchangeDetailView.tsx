import { FC, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { observer } from 'mobx-react-lite';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Layout from '@/components/Layout';
import PretendardText from '@/components/PretendardText';
import FloatingPillButton from '@/components/FloatingPillButton';
import AcgSectionHeaderView from '@/components/acg/AcgSectionHeaderView';
import BottomMenuModalView from '@/components/ui/BottomMenuModalView';
import ReportReasonSheetView from '@/components/report/ReportReasonSheetView';
import CommunityDetailCommentComposerView from '@/components/community/detail/CommunityDetailCommentComposerView';
import {
  Acg,
  AcgLayout,
  AcgPillButton,
  AcgType,
  Color,
} from '@/constants/DesignTokens';
import { canBlockAuthor, getBlockMenuText } from '@/model/block/UserBlockFlow';
import CommunityReportReason from '@/model/community/CommunityReportReason';
import { CommunityReportTarget } from '@/model/community/CommunityData';
import { requireReportLogin } from '@/model/report/ContentReportFlow';
import PublicTripGear from '@/model/trip-exchange/PublicTripGear';
import TripExchangeDetail from '@/model/trip-exchange/TripExchangeDetail';
import app from '@/model/app/App';
import useKeyboard from '@/hooks/useKeyboard';
import TripExchangeCommentSectionView from './TripExchangeCommentSectionView';
import TripExchangeGearRowView from './TripExchangeGearRowView';
import TripExchangeHeaderView, {
  IS_IOS,
  TRIP_EXCHANGE_IOS_EDGES,
} from './TripExchangeHeaderView';
import TripExchangeSummaryView from './TripExchangeSummaryView';
import TripExchangeTripConditionsView from './TripExchangeTripConditionsView';
import TripExchangeTripHeadView from './TripExchangeTripHeadView';

interface Props {
  detail: TripExchangeDetail;
}

// 하단 고정 질문 입력부(TX-13)의 한 줄 높이(그려지기 전 어림값) — 입력 줄 + 위(8)·아래(8+8) 여백. 세이프에어리어는 Layout이 이미 뺐다.
const COMPOSER_INPUT_HEIGHT = 44;
const COMPOSER_VERTICAL_PADDING = 8 * 3;
const COMPOSER_HEIGHT = COMPOSER_INPUT_HEIGHT + COMPOSER_VERTICAL_PADDING;
// 스크롤 끝이 입력부에 가리지 않게 더 비우는 여유.
const CONTENT_BOTTOM_EXTRA = 24;
// 토스트를 입력부 위로 띄우는 간격.
const TOAST_GAP = 16;

/**
 * 여행 상세(TX-5) — 읽기 전용. 요약(총 무게·카테고리 분해) → 장비 목록 → `이 배낭 복사해서 시작하기`
 * (라임 알약, 화면당 하나, 인라인) → 질문·댓글(TX-13). 하단 고정 자리는 질문 입력부가 쓴다.
 */
const TripExchangeDetailView: FC<Props> = ({ detail }) => {
  const router = useRouter();
  const l10n = app.getL10n();
  const [showMenu, setShowMenu] = useState(false);
  const [showReportSheet, setShowReportSheet] = useState(false);
  // 댓글 신고(TX-13)면 대상 댓글, 여행 신고(TX-5)면 null.
  const [commentReportTarget, setCommentReportTarget] =
    useState<CommunityReportTarget | null>(null);
  const trip = detail.getTrip();
  const isUnavailable = detail.isUnavailable();
  const comments = detail.getComments();
  const { keyboardHeight } = useKeyboard();
  const insets = useSafeAreaInsets();
  // 여러 줄·답글 배너로 커지는 입력부의 실제 높이(CM-7).
  const [composerHeight, setComposerHeight] = useState(COMPOSER_HEIGHT);
  // 사본이 있을 때만 입력부를 둔다 — 로딩·오류·`더 이상 공유되지 않는 여행`에서는 없다.
  const canShowComposer =
    detail.isInitialized() && !detail.isLoadFailed() && !isUnavailable && !!trip;
  // 토스트(작성 실패 등)는 입력부 위로, 키보드가 열리면 키보드 + 입력부 위로 띄운다.
  // 토스트는 화면 바닥 기준인데 입력부는 Layout의 하단 인셋 위에 있어 그만큼 더한다. iOS의 키보드 높이에는
  // 인셋이 이미 들어 있어 키보드가 열렸을 때만 뺀다(Android 키보드 높이는 시스템 바를 뺀 값이다).
  const toastBottomInset = IS_IOS && keyboardHeight > 0 ? 0 : insets.bottom;
  const toastBottom = canShowComposer
    ? keyboardHeight + toastBottomInset + composerHeight + TOAST_GAP
    : undefined;

  // 장비 행은 장비 상세로 간다(TX-5). 커스텀 장비 행은 누를 수 없어 여기 오지 않는다.
  const handlePressGear = (gear: PublicTripGear) => {
    router.push(`/gear-detail/${gear.getId()}`);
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

    setCommentReportTarget(null);
    setShowReportSheet(true);
  };

  // 댓글 행의 `신고`(TX-13) — 같은 사유 시트를 댓글 대상으로 연다.
  const handleReportComment = (target: CommunityReportTarget) => {
    if (!requireReportLogin()) {
      return;
    }

    setCommentReportTarget(target);
    setShowReportSheet(true);
  };

  const handleSelectReason = (reason: CommunityReportReason) => {
    if (commentReportTarget?.commentId) {
      void comments.report(
        commentReportTarget.commentId,
        commentReportTarget.targetAuthorId,
        reason
      );

      return;
    }

    void detail.report(reason);
  };

  const handleCloseReportSheet = () => {
    setShowReportSheet(false);
    setCommentReportTarget(null);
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

    return (
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          {
            // iOS는 키보드가 떠도 목록이 줄지 않으므로 그만큼 더 비워 댓글 끝까지 올려 볼 수 있게 한다.
            // `automaticallyAdjustKeyboardInsets`는 쓰지 않는다 — 입력에 `완료` 바가 붙으면 RN이 목록을
            // 키보드 높이만큼 함께 밀어 올리고, 닫을 때 헤더 인셋을 빼먹은 자리로 되돌린다.
            paddingBottom:
              composerHeight + CONTENT_BOTTOM_EXTRA + (IS_IOS ? keyboardHeight : 0),
          },
        ]}
        contentInsetAdjustmentBehavior='automatic'
        keyboardShouldPersistTaps='handled'
        showsVerticalScrollIndicator={false}
      >
        <TripExchangeTripHeadView trip={trip} />
        <TripExchangeTripConditionsView trip={trip} />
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
        {/* 주 액션(TX-9) — 장비 목록 바로 아래 인라인. 내 여행에는 없다(내 여행 복사는 BD-8). */}
        {detail.canCopy() && (
          <FloatingPillButton
            label={
              detail.isCopying()
                ? l10n.t('tripExchange.copy.copying')
                : l10n.t('tripExchange.detail.copy')
            }
            onPress={handleCopy}
            disabled={detail.isCopying()}
            style={styles.copyButton}
          />
        )}
        <TripExchangeCommentSectionView
          comments={comments}
          onReport={handleReportComment}
        />
      </ScrollView>
    );
  };

  return (
    <Layout
      paddingHorizontal={0}
      edges={IS_IOS ? TRIP_EXCHANGE_IOS_EDGES : undefined}
      {...(toastBottom !== undefined ? { toastBottom } : {})}
    >
      {/* 여행 이름은 본문 제목이 주인공이라 내비 타이틀은 비운다(배낭 상세와 같은 관례). */}
      <TripExchangeHeaderView title='' right={menuButton} />
      {/* 키보드 회피는 커뮤니티 상세(CM-7)와 같다 — Android는 화면 단위 height, iOS는 입력부 자체의 padding. */}
      <KeyboardAvoidingView
        style={styles.body}
        behavior='height'
        enabled={!IS_IOS}
        keyboardVerticalOffset={0}
      >
        <View style={styles.body}>{renderBody()}</View>
        {/* 하단 고정 질문 입력부(TX-13) — 커뮤니티 상세와 같다. 비로그인이 누르면 로그인 모달.
            세이프에어리어는 Layout이 이미 뺐다. */}
        {canShowComposer && (
          <CommunityDetailCommentComposerView
            detail={comments}
            bottomInset={0}
            onHeightChange={setComposerHeight}
            placeholder={l10n.t('tripExchange.comment.placeholder')}
            focusToken={comments.getFocusToken()}
          />
        )}
      </KeyboardAvoidingView>
      <BottomMenuModalView
        visible={showMenu}
        onClose={() => setShowMenu(false)}
        menuItems={getMenuItems()}
      />
      <ReportReasonSheetView
        visible={showReportSheet}
        onClose={handleCloseReportSheet}
        onSelect={handleSelectReason}
      />
    </Layout>
  );
};

const styles = StyleSheet.create({
  body: {
    flex: 1,
  },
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
  gearSection: {
    marginTop: AcgLayout.section,
  },
  iconBox: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // 스크롤 안에 놓인 알약이라 떠 있는 요소의 그림자는 뺀다(그림자는 플로팅에만).
  copyButton: {
    marginTop: AcgLayout.section,
    boxShadow: [],
  },
});

export default observer(TripExchangeDetailView);
