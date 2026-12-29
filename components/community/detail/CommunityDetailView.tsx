import { Ionicons } from '@expo/vector-icons';
import { observer } from 'mobx-react-lite';
import { FC, useCallback, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { Stack, useFocusEffect, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import app from '@/model/app/App';
import PretendardText from '@/components/PretendardText';
import BottomMenuModalView from '@/components/ui/BottomMenuModalView';
import AlertView from '@/components/alert/AlertView';
import ToastView from '@/components/toast/ToastView';
import LogInView from '@/components/login/LogInView';
import {
  Acg,
  AcgLayout,
  AcgType,
} from '@/constants/DesignTokens';
import CommunityReportTargetType from '@/model/community/CommunityReportTargetType';
import BlockSurface from '@/model/block/BlockSurface';
import {
  canBlockAuthor,
  confirmUserBlock,
  getBlockMenuText,
} from '@/model/block/UserBlockFlow';
import CommunityDetail from '@/model/community-detail/CommunityDetail';
import { CommunityReportTarget } from '@/model/community/CommunityData';
import CommunityDetailEmptyView from './CommunityDetailEmptyView';
import CommunityDetailErrorView from './CommunityDetailErrorView';
import CommunityDetailSkeletonView from './CommunityDetailSkeletonView';
import CommunityDetailCommentRowView from './CommunityDetailCommentRowView';
import CommunityDetailPostHeaderView from './CommunityDetailPostHeaderView';
import CommunityDetailCommentComposerView from './CommunityDetailCommentComposerView';
import useCloseWhenAuthorBlocked from '@/hooks/useCloseWhenAuthorBlocked';
import useKeyboard from '@/hooks/useKeyboard';
import getCommunityReportMenuItems, { CommunityReportSheetTarget } from './CommunityDetailReportMenu';

interface Props {
  detail: CommunityDetail;
}

const COMMENT_COMPOSER_HEIGHT = 44;
const COMMENT_COMPOSER_TOP_PADDING = 8;
const CONTENT_BOTTOM_EXTRA = 24;
const NATIVE_HEADER_HEIGHT = 44;
const COMMENT_COMPOSER_BOTTOM_GAP = 8;
// 토스트를 입력부 위로 띄우는 간격과 최소 높이.
const TOAST_GAP = 16;
const TOAST_MIN_BOTTOM = 100;
const IS_IOS = Platform.OS === 'ios';

const CommunityDetailView: FC<Props> = ({ detail }) => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [showMenu, setShowMenu] = useState(false);
  const [reportTarget, setReportTarget] = useState<CommunityReportSheetTarget | null>(
    null
  );
  const composerBottomInset = Math.max(insets.bottom, 8);
  const composerBottomPadding = composerBottomInset + COMMENT_COMPOSER_BOTTOM_GAP;
  // 입력부는 여러 줄·답글 배너로 커진다(CM-7) — 처음 그려지기 전에만 한 줄 높이로 어림한다.
  const [composerHeight, setComposerHeight] = useState(
    COMMENT_COMPOSER_TOP_PADDING + COMMENT_COMPOSER_HEIGHT + composerBottomPadding
  );
  const { keyboardHeight } = useKeyboard();
  // iOS는 키보드가 떠도 목록이 줄지 않으므로(입력부만 올라간다) 그만큼 더 비운다. Android는 화면 단위로 줄어든다.
  const contentBottomPadding =
    composerHeight + CONTENT_BOTTOM_EXTRA + (IS_IOS ? keyboardHeight : 0);
  // Android의 키보드 높이는 시스템 바를 뺀 값이라 화면 바닥 기준으로 맞추려면 더한다. 키보드가 닫혀 있으면
  // 입력부 높이에 하단 인셋이 이미 들어 있다.
  const keyboardBottomInset = keyboardHeight > 0 && !IS_IOS ? insets.bottom : 0;
  const toastBottom = Math.max(
    TOAST_MIN_BOTTOM,
    keyboardHeight + keyboardBottomInset + composerHeight + TOAST_GAP
  );

  useFocusEffect(
    useCallback(() => {
      void detail.refresh();
    }, [detail])
  );

  const post = detail.getPost();

  // CM-17: 글 작성자가 차단되면(이 메뉴든 댓글 행이든) 상세를 닫는다.
  useCloseWhenAuthorBlocked(post?.getAuthorId(), '/(tabs)/community');
  const isOwner = Boolean(
    post && post.getAuthorId() === app.getFirebase().getUserId()
  );

  const openReport = (target: CommunityReportTarget) => {
    setShowMenu(false);

    if (!app.getFirebase().isLoggedIn()) {
      app.getLogInAlertManager()?.show();

      return;
    }

    setTimeout(() => setReportTarget({ target }), 0);
  };

  const closeReport = () => {
    setReportTarget(null);
  };

  const renderHeaderActions = () => {
    if (!post) {
      return null;
    }

    return (
      <TouchableOpacity
        style={styles.headerButton}
        onPress={() => setShowMenu(true)}
        accessibilityRole='button'
        accessibilityLabel={app.getL10n().t('community.detail.menu')}
      >
        <Ionicons name='ellipsis-horizontal' size={24} color={Acg.ink} />
      </TouchableOpacity>
    );
  };

  const content = detail.isLoading() ? (
    <CommunityDetailSkeletonView />
  ) : detail.isNotFound() ? (
    <CommunityDetailEmptyView onBack={() => router.back()} />
  ) : detail.hasError() && !post ? (
    <CommunityDetailErrorView onRetry={() => detail.refresh()} />
  ) : post ? (
    <FlatList
      data={detail.getComments()}
      keyExtractor={comment => comment.getId()}
      renderItem={({ item }) => (
        <CommunityDetailCommentRowView
          comment={item}
          detail={detail}
          onReport={openReport}
        />
      )}
      ListHeaderComponent={
        <CommunityDetailPostHeaderView post={post} detail={detail} width={width} />
      }
      ListEmptyComponent={
        <PretendardText style={styles.emptyComments}>
          {app.getL10n().t('community.detail.emptyComments')}
        </PretendardText>
      }
      ListFooterComponent={
        detail.hasMoreCommentsPage() ? (
          <TouchableOpacity
            style={styles.loadMoreButton}
            onPress={() => detail.loadMoreComments()}
            disabled={detail.isLoadingComments()}
            accessibilityRole='button'
          >
            <PretendardText weight='semibold' style={styles.loadMoreText}>
              {app.getL10n().t('community.comment.loadMore')}
            </PretendardText>
          </TouchableOpacity>
        ) : null
      }
      contentContainerStyle={[
        styles.listContent,
        IS_IOS && {
          paddingTop: insets.top + NATIVE_HEADER_HEIGHT,
        },
        { paddingBottom: contentBottomPadding },
      ]}
      contentInsetAdjustmentBehavior='never'
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps='handled'
    />
  ) : null;

  return (
    <View style={styles.root}>
      <Stack.Screen
        options={{
          headerShown: IS_IOS,
          headerTransparent: true,
          headerTitle: '',
          headerBackButtonDisplayMode: 'minimal',
          ...(post ? { headerRight: renderHeaderActions } : {}),
        }}
      />
      {!IS_IOS && (
        <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
          <TouchableOpacity
            style={styles.headerButton}
            onPress={() => router.back()}
            accessibilityRole='button'
            accessibilityLabel={app.getL10n().t('community.detail.back')}
          >
            <Ionicons name='chevron-back' size={24} color={Acg.ink} />
          </TouchableOpacity>
          {renderHeaderActions()}
        </View>
      )}
      {/* 키보드 회피는 화면 단위로 한다 — 컴포저만 감싼 KeyboardAvoidingView는 Android(edge-to-edge)에서
          컨테이너를 줄일 대상이 없어 입력란이 키보드 뒤에 남았다(2026-09-05). */}
      <KeyboardAvoidingView
        style={styles.content}
        behavior='height'
        // iOS는 컴포저 자체의 padding 회피를 쓴다 — 화면 단위 padding은 iOS에서 입력란이 키보드 뒤로 밀렸다(2026-09-05).
        enabled={!IS_IOS}
        keyboardVerticalOffset={0}
      >
        <View style={styles.content}>{content}</View>
        {post && !detail.isNotFound() && (
          <CommunityDetailCommentComposerView
            detail={detail}
            bottomInset={composerBottomInset}
            onHeightChange={setComposerHeight}
          />
        )}
      </KeyboardAvoidingView>
      <BottomMenuModalView
        visible={showMenu}
        onClose={() => setShowMenu(false)}
        menuItems={
          isOwner
            ? [
                {
                  icon: 'create-outline',
                  text: app.getL10n().t('community.detail.edit'),
                  onPress: () => {
                    router.push(`/community/${post?.getId()}/edit`);
                  },
                },
                {
                  icon: 'trash-outline',
                  text: app.getL10n().t('community.detail.delete'),
                  onPress: () => detail.deletePost(),
                },
              ]
            : [
                {
                  icon: 'flag-outline',
                  text: app.getL10n().t('moderation.report'),
                  onPress: () =>
                    post &&
                    openReport({
                      targetType: CommunityReportTargetType.Post,
                      targetAuthorId: post.getAuthorId(),
                    }),
                },
                // CM-17: 남의 글이면 `신고` 다음 `{닉네임} 차단`. 닫기는 `useCloseWhenAuthorBlocked`가 맡는다.
                ...(post && canBlockAuthor(post.getAuthorId())
                  ? [
                      {
                        icon: 'ban-outline' as const,
                        text: getBlockMenuText(post.getAuthorName()),
                        onPress: () =>
                          confirmUserBlock({
                            uid: post.getAuthorId(),
                            name: post.getAuthorName(),
                            surface: BlockSurface.CommunityPost,
                            postId: post.getId(),
                          }),
                      },
                    ]
                  : []),
              ]
        }
      />
      <BottomMenuModalView
        visible={reportTarget !== null}
        onClose={closeReport}
        menuItems={getCommunityReportMenuItems(reportTarget, detail, closeReport)}
      />
      <ToastView toastManager={app.getToastManager()!} bottom={toastBottom} />
      <AlertView alertManager={app.getAlertManager()!} />
      <LogInView logInAlertManager={app.getLogInAlertManager()!} />
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Acg.paper },
  header: {
    minHeight: 52,
    paddingHorizontal: AcgLayout.screenPadding,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: Acg.paper,
  },
  headerButton: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: { flex: 1 },
  listContent: { paddingHorizontal: AcgLayout.screenPadding },
  emptyComments: { ...AcgType.body, color: Acg.textMuted, paddingVertical: 24 },
  loadMoreButton: { minHeight: 44, justifyContent: 'center', alignItems: 'center' },
  loadMoreText: { ...AcgType.control, color: Acg.ink },
});

export default observer(CommunityDetailView);
