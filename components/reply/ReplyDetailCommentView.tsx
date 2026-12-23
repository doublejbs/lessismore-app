import { View, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import PretendardText from '@/components/PretendardText';
import { Acg, AcgRadius, AcgType } from '@/constants/DesignTokens';
import Comment from '@/model/reply/Comment';
import dayjs from 'dayjs';
import { FC, useRef, useState } from 'react';
import ReplyDetail from '@/model/reply/ReplyDetail';
import { observer } from 'mobx-react-lite';
import app from '@/model/app/App';
import BottomMenuModalView from '../ui/BottomMenuModalView';
import ReportReasonSheetView from '../report/ReportReasonSheetView';
import getModerationMenuItems from '../report/ModerationMenuItems';
import BlockSurface from '@/model/block/BlockSurface';
import { canBlockAuthor, confirmUserBlock } from '@/model/block/UserBlockFlow';
import CommunityReportReason from '@/model/community/CommunityReportReason';
import CommunityReportTargetType from '@/model/community/CommunityReportTargetType';
import { reportContent, requireReportLogin } from '@/model/report/ContentReportFlow';
import { useRouter } from 'expo-router';
import TranslationToggleView from '@/components/translation/TranslationToggleView';
import {
  createGearCommentContent,
  TRANSLATION_BODY_FIELD,
} from '@/model/translation/TranslatableContent';

interface Props {
  comment: Comment;
  replyDetail: ReplyDetail;
}

// 좋아요 빨강은 의미색이라 ACG 액센트(라임)로 바꾸지 않는다.
const LIKED_COLOR = '#FF6B6B';

const ReplyDetailCommentView: FC<Props> = ({ comment, replyDetail }) => {
  const ref = useRef<View>(null);
  const router = useRouter();
  const [showMenu, setShowMenu] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const isLiked = replyDetail.isCommentLiked(comment.id);
  const currentUserId = app.getFirebase().getUserId();
  const isMyComment = comment.authorId === currentUserId;
  // CM-10·CM-17: 남의 리뷰·답글에는 `⋯` → `신고` / `{닉네임} 차단`.
  const canModerate = !isMyComment && canBlockAuthor(comment.authorId);

  const handlePressReply = () => {
    replyDetail.setReplyTarget(comment);
  };

  const handleLikePress = () => {
    app.getAnalyticsManager()?.logClick('reply_like', { liked: !isLiked });
    replyDetail.toggleLike(comment.id);
  };

  const handlePressMore = () => {
    setShowMenu(true);
  };

  const handleCloseMenu = () => {
    setShowMenu(false);
  };

  const handlePressEdit = () => {
    setShowMenu(false);
    router.push(`/reply/${replyDetail.getGearId()}/${comment.id}/edit`);
  };

  const handlePressDelete = () => {
    setShowMenu(false);
    replyDetail.showDeleteConfirm(comment.id);
  };

  const ownerMenuItems = [
    {
      icon: 'pencil' as const,
      text: app.getL10n().t('reply.edit'),
      onPress: handlePressEdit,
    },
    {
      icon: 'trash-outline' as const,
      text: app.getL10n().t('reply.deleteAction'),
      onPress: handlePressDelete,
    },
  ];

  const handlePressReport = () => {
    if (!requireReportLogin()) {
      return;
    }

    setShowReport(true);
  };

  const handleCloseReport = () => {
    setShowReport(false);
  };

  const handleSelectReportReason = (reason: CommunityReportReason) => {
    void reportContent({
      targetType: CommunityReportTargetType.GearComment,
      postId: replyDetail.getGearId(),
      commentId: comment.id,
      targetAuthorId: comment.authorId,
      reason,
    });
  };

  const handlePressBlock = () => {
    confirmUserBlock({
      uid: comment.authorId,
      name: comment.authorName,
      surface: BlockSurface.GearComment,
      postId: replyDetail.getGearId(),
      commentId: comment.id,
    });
  };

  const menuItems = isMyComment
    ? ownerMenuItems
    : getModerationMenuItems({
        authorName: comment.authorName,
        onReport: handlePressReport,
        onBlock: handlePressBlock,
      });

  const translatable = createGearCommentContent(
    replyDetail.getGearId(),
    comment
  );

  return (
    <>
      <View style={styles.container} ref={ref}>
        <View style={styles.content}>
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <PretendardText weight='semibold' style={styles.name}>
                {comment.authorName}
              </PretendardText>
              {/* RP-7: 내 답글은 메타 줄의 조각으로 밝힌다(라임 글자를 쓰지 않는다). */}
              <PretendardText style={styles.date}>
                {dayjs(comment.createdAt).format('YYYY. M. D')}
                {isMyComment ? ` · ${app.getL10n().t('reply.myReply')}` : ''}
              </PretendardText>
            </View>
            {(isMyComment || canModerate) && (
              <TouchableOpacity
                onPress={handlePressMore}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                accessibilityRole='button'
                accessibilityLabel={app.getL10n().t(
                  isMyComment ? 'reply.replyManage' : 'moderation.more'
                )}
              >
                <Ionicons
                  name='ellipsis-horizontal'
                  size={16}
                  color={Acg.textMuted}
                />
              </TouchableOpacity>
            )}
          </View>
          <PretendardText style={styles.commentText}>
            {comment.mentionedUserName && (
              <PretendardText weight='semibold' style={styles.mention}>
                @{comment.mentionedUserName}{' '}
              </PretendardText>
            )}
            {app
              .getContentTranslationStore()
              .getText(translatable, TRANSLATION_BODY_FIELD)}
          </PretendardText>
          <TranslationToggleView
            content={translatable}
            style={styles.translation}
          />
          <View style={styles.footer}>
            <TouchableOpacity
              style={styles.iconWithText}
              onPress={handleLikePress}
              activeOpacity={0.7}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              accessibilityRole='button'
              accessibilityLabel={app.getL10n().t(isLiked ? 'reply.unlike' : 'reply.like')}
              accessibilityState={{ selected: isLiked }}
            >
              <Ionicons
                name={isLiked ? 'heart' : 'heart-outline'}
                size={18}
                color={isLiked ? LIKED_COLOR : Acg.textMuted}
              />
              <PretendardText
                style={[styles.likeCount, isLiked && styles.likeCountActive]}
              >
                {comment.likeCount}
              </PretendardText>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handlePressReply}
              activeOpacity={0.7}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              accessibilityRole='button'
            >
              <PretendardText style={styles.replyButton}>
                {app.getL10n().t('reply.reply')}
              </PretendardText>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      <BottomMenuModalView
        visible={showMenu}
        onClose={handleCloseMenu}
        menuItems={menuItems}
      />
      <ReportReasonSheetView
        visible={showReport}
        onClose={handleCloseReport}
        onSelect={handleSelectReportReason}
      />
    </>
  );
};

const styles = StyleSheet.create({
  // RP-7: 원 리뷰와 같은 연회색 면 + 모서리 12이되, 좌측을 들여 답글임을 드러낸다.
  container: {
    flexDirection: 'column',
    backgroundColor: Acg.controlFill,
    borderRadius: AcgRadius.thumb,
    marginLeft: 20,
  },
  content: {
    paddingVertical: 16,
    paddingHorizontal: 14,
    gap: 10,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  headerLeft: {
    flex: 1,
    gap: 4,
  },
  name: {
    ...AcgType.rowSubtitle,
    color: Acg.ink,
  },
  date: {
    ...AcgType.meta,
    color: Acg.textMuted,
  },
  // 여러 줄 문단이라 `body`(14/21)다 — 옛 `sectionSubtitle`(15)은 한 줄 부제 단이었다.
  commentText: {
    ...AcgType.body,
    color: Acg.ink,
  },
  // RP-7: @멘션은 색이 아니라 굵기로 가른다(라임을 글자색으로 쓰지 않는다).
  mention: {
    ...AcgType.body,
    color: Acg.ink,
  },
  replyButton: {
    ...AcgType.control,
    color: Acg.textMuted,
  },
  // 44pt 버튼의 여유만큼 당긴다 — 아래 버튼들의 터치 여유(hitSlop 12)와는 겹치지 않는다.
  translation: {
    marginTop: -16,
    marginBottom: -6,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginTop: 8,
  },
  iconWithText: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  likeCount: {
    ...AcgType.rowSubtitle,
    color: Acg.textMuted,
  },
  likeCountActive: {
    color: LIKED_COLOR,
  },
});

export default observer(ReplyDetailCommentView);
