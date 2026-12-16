import { FC } from 'react';
import { ActivityIndicator, StyleSheet, TouchableOpacity, View } from 'react-native';
import { observer } from 'mobx-react-lite';
import PretendardText from '@/components/PretendardText';
import AcgSectionHeaderView from '@/components/acg/AcgSectionHeaderView';
import CommunityDetailCommentRowView from '@/components/community/detail/CommunityDetailCommentRowView';
import {
  Acg,
  AcgLayout,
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
 * 입력부는 섹션 안이 아니라 상세 하단에 고정된다(커뮤니티 상세와 같다).
 */
const TripExchangeCommentSectionView: FC<Props> = ({ comments, onReport }) => {
  const l10n = app.getL10n();
  const visibleComments = comments.getComments();
  const ownerMark = {
    authorId: comments.getOwnerId(),
    label: l10n.t('tripExchange.comment.ownerLabel'),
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
});

export default observer(TripExchangeCommentSectionView);
