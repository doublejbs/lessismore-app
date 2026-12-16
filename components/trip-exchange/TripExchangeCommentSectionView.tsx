import { FC } from 'react';
import { ActivityIndicator, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { observer } from 'mobx-react-lite';
import PretendardText from '@/components/PretendardText';
import AcgSectionHeaderView from '@/components/acg/AcgSectionHeaderView';
import CommunityDetailCommentRowView from '@/components/community/detail/CommunityDetailCommentRowView';
import {
  Acg,
  AcgLayout,
  AcgPillButton,
  AcgRadius,
  AcgRow,
  AcgType,
  Spacing,
} from '@/constants/DesignTokens';
import BlockSurface from '@/model/block/BlockSurface';
import CommunityReportTargetType from '@/model/community/CommunityReportTargetType';
import { CommunityReportTarget } from '@/model/community/CommunityData';
import TripExchangeComments from '@/model/trip-exchange/TripExchangeComments';
import app from '@/model/app/App';

interface Props {
  comments: TripExchangeComments;
  onReport: (target: CommunityReportTarget) => void;
}

/**
 * 질문·댓글 섹션(TX-13) — 장비 목록 아래. 행은 커뮤니티 댓글 행(CM-7)을 그대로 쓰고 수정만 숨긴다.
 * 입력은 스크롤 안에 두지 않는다 — 입력 모양의 `질문 남기기` 행을 누르면 키보드와 함께 하단 입력부가
 * 열린다(상세가 그동안 복사 주 액션을 숨긴다).
 */
const TripExchangeCommentSectionView: FC<Props> = ({ comments, onReport }) => {
  const l10n = app.getL10n();
  const visibleComments = comments.getComments();
  const ownerMark = {
    authorId: comments.getOwnerId(),
    label: l10n.t('tripExchange.comment.ownerLabel'),
  };
  const placeholder = l10n.t('tripExchange.comment.placeholder');

  const handlePressPrompt = () => {
    comments.openComposer();
  };

  const handleLoadMore = () => {
    void comments.loadMore();
  };

  const handleRetry = () => {
    void comments.retry();
  };

  const renderList = () => {
    if (!comments.isInitialized() && comments.isLoadingComments()) {
      return (
        <View style={styles.loading}>
          <ActivityIndicator color={Acg.ink} />
        </View>
      );
    }

    if (comments.isLoadFailed() && visibleComments.length === 0) {
      return (
        <View style={styles.stateRow}>
          <PretendardText style={styles.stateText}>
            {l10n.t('tripExchange.comment.loadFailed')}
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

    if (visibleComments.length === 0) {
      return (
        <PretendardText style={[styles.stateText, styles.empty]}>
          {l10n.t('tripExchange.comment.empty')}
        </PretendardText>
      );
    }

    return visibleComments.map(comment => (
      <CommunityDetailCommentRowView
        key={comment.getId()}
        comment={comment}
        detail={comments}
        onReport={onReport}
        editable={false}
        reportTargetType={CommunityReportTargetType.TripComment}
        blockSurface={BlockSurface.TripExchange}
        ownerMark={ownerMark}
      />
    ));
  };

  return (
    <View style={styles.container}>
      <AcgSectionHeaderView
        title={l10n.t('tripExchange.comment.title', { count: comments.getCount() })}
      />
      {renderList()}
      {comments.hasMoreComments() && visibleComments.length > 0 ? (
        <TouchableOpacity
          style={styles.loadMore}
          onPress={handleLoadMore}
          disabled={comments.isLoadingComments()}
          accessibilityRole='button'
        >
          <PretendardText weight='semibold' style={styles.loadMoreLabel}>
            {l10n.t('community.comment.loadMore')}
          </PretendardText>
        </TouchableOpacity>
      ) : null}
      {/* 입력 모양의 누르는 행 — 실제 입력부는 하단에 키보드와 함께 열린다. */}
      <TouchableOpacity
        style={styles.prompt}
        onPress={handlePressPrompt}
        activeOpacity={0.7}
        accessibilityRole='button'
        accessibilityLabel={placeholder}
      >
        <PretendardText style={styles.promptText} numberOfLines={1}>
          {placeholder}
        </PretendardText>
        <Ionicons name='chatbubble-outline' size={18} color={Acg.textMuted} />
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginTop: AcgLayout.section,
  },
  loading: {
    minHeight: AcgRow.minHeight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stateRow: {
    alignItems: 'flex-start',
  },
  stateText: {
    ...AcgType.body,
    color: Acg.textMuted,
  },
  empty: {
    paddingBottom: Spacing.item,
  },
  textButton: {
    minHeight: 44,
    justifyContent: 'center',
  },
  textButtonLabel: {
    ...AcgType.control,
    color: Acg.ink,
    textDecorationLine: 'underline',
  },
  loadMore: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadMoreLabel: {
    ...AcgType.control,
    color: Acg.ink,
  },
  prompt: {
    marginTop: Spacing.item,
    minHeight: 44,
    paddingHorizontal: Spacing.item,
    paddingVertical: AcgPillButton.paddingVertical,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: AcgRadius.chip,
    backgroundColor: Acg.controlFill,
  },
  promptText: {
    ...AcgType.control,
    color: Acg.textMuted,
    flex: 1,
  },
});

export default observer(TripExchangeCommentSectionView);
