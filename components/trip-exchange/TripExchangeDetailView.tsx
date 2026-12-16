import { FC, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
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
import CommunityDetailCommentComposerView from '@/components/community/detail/CommunityDetailCommentComposerView';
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

// 하단 고정 주 액션의 바닥 여백. 세이프에어리어는 Layout이 이미 뺐다.
const BOTTOM_ACTION_GAP = 16;
// 스크롤 끝·토스트가 하단 고정 알약에 가리지 않게 둔다.
const BOTTOM_SCROLL_PADDING = FLOATING_ACTION_HEIGHT + BOTTOM_ACTION_GAP * 2;
// 질문 입력부(TX-13)가 열린 동안의 스크롤 끝 여백 — 답글 배너 + 입력 줄 + 위아래 여백(커뮤니티 상세와 같은 값).
const COMPOSER_REPLY_BANNER_HEIGHT = 50;
const COMPOSER_INPUT_HEIGHT = 44;
const COMPOSER_VERTICAL_PADDING = 8 * 3;
const COMPOSER_SCROLL_PADDING =
  COMPOSER_REPLY_BANNER_HEIGHT + COMPOSER_INPUT_HEIGHT + COMPOSER_VERTICAL_PADDING + BOTTOM_ACTION_GAP;

/**
 * 여행 상세(TX-5) — 읽기 전용. 요약(총 무게·카테고리 분해) → 장비 목록, 하단 고정 `이 배낭 복사해서
 * 시작하기`(라임 알약, 화면당 하나). 편집·패킹·공유 액션은 없다.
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
  const isComposerOpen = comments.isComposerOpen();
  const { keyboardHeight } = useKeyboard();
  const scrollBottomPadding = isComposerOpen
    ? Math.max(BOTTOM_SCROLL_PADDING, COMPOSER_SCROLL_PADDING)
    : BOTTOM_SCROLL_PADDING;
  // 입력부가 열린 동안 토스트(작성 실패 등)는 키보드·입력부 위에 띄운다.
  const toastBottom = isComposerOpen
    ? keyboardHeight + COMPOSER_SCROLL_PADDING
    : BOTTOM_SCROLL_PADDING;

  // Android 뒤로 키로 키보드를 내리면 입력란 onBlur가 오지 않을 수 있다 — 키보드가 내려가면 빈 입력부를 닫는다.
  useEffect(() => {
    const subscription = Keyboard.addListener('keyboardDidHide', () => {
      comments.closeComposerIfEmpty();
    });

    return () => {
      subscription.remove();
    };
  }, [comments]);

  // 입력부를 닫으면(작성 완료·빈 채로 내림) 키보드도 내린다.
  useEffect(() => {
    if (!isComposerOpen) {
      Keyboard.dismiss();
    }
  }, [isComposerOpen]);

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

  const handleComposerBlur = () => {
    comments.closeComposerIfEmpty();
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
            paddingBottom: scrollBottomPadding,
          },
        ]}
        contentInsetAdjustmentBehavior='automatic'
        // iOS: 키보드가 올라오면 그만큼 스크롤 인셋을 늘려 댓글 끝까지 올려 볼 수 있게 한다.
        automaticallyAdjustKeyboardInsets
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
        <TripExchangeCommentSectionView
          comments={comments}
          onReport={handleReportComment}
        />
      </ScrollView>
    );
  };

  const canShowComposer =
    isComposerOpen &&
    detail.isInitialized() &&
    !detail.isLoadFailed() &&
    !isUnavailable &&
    !!trip;

  return (
    <Layout
      paddingHorizontal={0}
      edges={IS_IOS ? TRIP_EXCHANGE_IOS_EDGES : undefined}
      toastBottom={toastBottom}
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
        {/* 질문 입력부(TX-13) — 열린 동안 복사 주 액션을 숨긴다(화면당 주 액션 하나). 세이프에어리어는 Layout이 뺐다. */}
        {canShowComposer && (
          <CommunityDetailCommentComposerView
            detail={comments}
            bottomInset={0}
            placeholder={l10n.t('tripExchange.comment.placeholder')}
            autoFocus
            focusToken={comments.getFocusToken()}
            onBlur={handleComposerBlur}
          />
        )}
      </KeyboardAvoidingView>
      {/* 내 여행에는 복사 액션을 두지 않는다(TX-5 — 내 여행 복사는 BD-8). */}
      {detail.canCopy() && !isComposerOpen && (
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
  bottomBar: {
    position: 'absolute',
    left: AcgLayout.screenPadding,
    right: AcgLayout.screenPadding,
    bottom: BOTTOM_ACTION_GAP,
  },
});

export default observer(TripExchangeDetailView);
