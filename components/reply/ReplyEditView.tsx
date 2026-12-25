import { FC, useState } from 'react';
import { observer } from 'mobx-react-lite';
import {
  View,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import PretendardText from '@/components/PretendardText';
import StarRatingView from '@/components/camp-site/StarRatingView';
import { CommentUpdateRequest } from '@/model/reply/Comment';
import {
  Acg,
  AcgLayout,
  AcgRadius,
  AcgType,
  Spacing,
} from '@/constants/DesignTokens';
import useKeyboard from '@/hooks/useKeyboard';
import app from '@/model/app/App';
import SheetHeaderBackButtonView from '@/components/navigation/SheetHeaderBackButtonView';
import useIsInSheet from '@/hooks/useIsInSheet';

// LG-1: iOS만 네이티브 스택 헤더(리퀴드 글래스)를 쓰고, Android/Web은 기존 커스텀 JS 헤더를 유지한다.
const IS_IOS = Platform.OS === 'ios';
// 고정(비스크롤) 화면 — 자동 인셋을 줄 스크롤 뷰가 없어 네이티브 헤더 높이(44pt)만큼 직접 내린다.
const NATIVE_HEADER_HEIGHT = 44;
// RP-7: 액션은 알약이라 모서리가 높이의 절반이다.
const ACTION_HEIGHT = 52;

interface Props {
  readonly gearId: string;
  readonly commentId: string;
  readonly initialContent: string;
  // 최상위 댓글(=리뷰)일 때만 별점을 편집한다. 답글은 글만 수정한다.
  readonly isTopLevel: boolean;
  readonly initialRating: number;
}

const ReplyEditView: FC<Props> = ({
  gearId,
  commentId,
  initialContent,
  isTopLevel,
  initialRating,
}) => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [content, setContent] = useState(initialContent);
  const [rating, setRating] = useState(initialRating);
  const [isLoading, setIsLoading] = useState(false);

  const { isKeyboardVisible, keyboardHeight } = useKeyboard();

  // 최상위 댓글은 별점(1~5)이 있어야 저장할 수 있다. 답글은 별점 조건이 없다.
  const isInSheet = useIsInSheet();
  const isRatingValid = !isTopLevel || rating >= 1;
  const canSubmit = Boolean(content.trim()) && isRatingValid && !isLoading;

  const handlePressBack = () => {
    if (isLoading) {
      return;
    }

    router.back();
  };

  const handlePressComplete = async () => {
    if (!canSubmit) {
      return;
    }

    setIsLoading(true);

    try {
      // 별점은 최상위 댓글일 때만 실어 보낸다(답글엔 별점 개념 없음).
      const request: CommentUpdateRequest = {
        content: content.trim(),
        ...(isTopLevel ? { rating } : {}),
      };

      await app
        .getReplyStore()
        ?.updateComment(
          gearId,
          commentId,
          app.getFirebase().getUserId(),
          request
        );
      router.back();
    } catch (error) {
      app.getAlertManager()?.show({
        message:
          error instanceof Error
            ? error.message
            : app.getL10n().t('reply.replyEditError'),
        confirmText: app.getL10n().t('reply.confirm'),
        onConfirm: async () => {},
      });
    } finally {
      setIsLoading(false);
    }
  };

  // LG-2: 완료 액션 — iOS는 네이티브 headerRight로, Android/Web은 기존 하단 버튼으로 렌더.
  const renderHeaderComplete = () => (
    <TouchableOpacity
      onPress={handlePressComplete}
      disabled={!canSubmit}
      style={styles.headerCompleteButton}
      accessibilityLabel={app.getL10n().t('reply.complete')}
      accessibilityRole='button'
    >
      {isLoading ? (
        <ActivityIndicator size='small' color={Acg.ink} />
      ) : (
        <PretendardText
          weight='semibold'
          style={[
            styles.headerCompleteText,
            !canSubmit && styles.headerCompleteTextDisabled,
          ]}
        >
          {app.getL10n().t('reply.complete')}
        </PretendardText>
      )}
    </TouchableOpacity>
  );

  return (
    <KeyboardAvoidingView
      style={[
        styles.container,
        // 고정 레이아웃이라 자동 인셋이 없어 상태바 + 네이티브 헤더 높이만큼 직접 내린다.
        IS_IOS && {
          paddingTop: insets.top + NATIVE_HEADER_HEIGHT + Spacing.item,
        },
      ]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      {/* LG-1: iOS만 네이티브 투명 헤더 — 글래스 back(원형 chevron)은 시스템에 위임하고
          완료는 headerRight 바 버튼으로 이관한다(기존 핸들러 재사용). */}
      <Stack.Screen
        options={{
          headerShown: IS_IOS,
          headerTransparent: true,
          headerTitle: '',
          headerBackButtonDisplayMode: 'minimal',
          headerRight: renderHeaderComplete,
          // 저장 중 이탈 방지 — 커스텀 back의 isLoading 가드를 시스템 back에도 동등 이관.
          headerBackVisible: !isLoading,
          // 시트 안의 뒤로가기는 직접 둔 버튼이라 headerBackVisible이 막지 못한다 — 가드가 있는 핸들러를 쓴다(GD-15).
          ...(isInSheet
            ? {
                headerLeft: () => (
                  <SheetHeaderBackButtonView onPress={handlePressBack} />
                ),
              }
            : {}),
          gestureEnabled: !isLoading,
        }}
      />
      {!IS_IOS && (
        <View style={styles.header}>
          <View style={styles.headerContent}>
            <TouchableOpacity
              onPress={handlePressBack}
              activeOpacity={0.7}
              style={styles.backButton}
              accessibilityLabel={app.getL10n().t('reply.back')}
              accessibilityRole='button'
            >
              <Ionicons name='chevron-back' size={24} color={Acg.ink} />
            </TouchableOpacity>
          </View>
        </View>
      )}
      <View style={styles.content}>
        {/* RP-7: 이전에는 제목이 없어 무엇을 고치는 화면인지 단서가 없었다. */}
        <PretendardText weight='semibold' style={styles.title}>
          {app.getL10n().t(isTopLevel ? 'reply.editReview' : 'reply.editReply')}
        </PretendardText>
        {isTopLevel && (
          <View style={styles.ratingSection}>
            <PretendardText weight='semibold' style={styles.ratingLabel}>
              {app.getL10n().t('reply.rating')}
            </PretendardText>
            <StarRatingView editable rating={rating} onChange={setRating} />
          </View>
        )}
        <TextInput
          style={styles.textInput}
          placeholder={app.getL10n().t('reply.placeholder')}
          placeholderTextColor={Acg.textMuted}
          multiline
          textAlignVertical='top'
          value={content}
          onChangeText={setContent}
          editable={!isLoading}
        />
      </View>
      {/* Android/Web 전용 하단 완료 버튼 — iOS는 headerRight 바 버튼으로 대체(주 액션 1개 유지). */}
      {!IS_IOS && (
        <View
          style={[
            styles.buttonContainer,
            {
              paddingBottom: isKeyboardVisible ? keyboardHeight - 260 : 16,
            },
          ]}
        >
          <TouchableOpacity
            style={[
              styles.completeButton,
              canSubmit
                ? styles.completeButtonActive
                : styles.completeButtonDisabled,
            ]}
            onPress={handlePressComplete}
            disabled={!canSubmit}
          >
            {isLoading ? (
              // 라임 면 위라 인디케이터도 잉크다(흰색은 라임 위에서 보이지 않는다).
              <ActivityIndicator size='small' color={Acg.ink} />
            ) : (
              <PretendardText
                weight='semibold'
                style={[
                  styles.completeButtonText,
                  canSubmit
                    ? styles.completeButtonTextActive
                    : styles.completeButtonTextDisabled,
                ]}
              >
                {app.getL10n().t('reply.complete')}
              </PretendardText>
            )}
          </TouchableOpacity>
        </View>
      )}
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Acg.bg,
    paddingHorizontal: 0,
  },
  header: {
    backgroundColor: 'transparent',
    paddingVertical: 4,
    paddingTop: 8,
    paddingBottom: 8,
    paddingHorizontal: 20,
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
  },
  // 아이콘 전용 컨트롤 — HIG 최소 터치 타깃 44×44pt.
  backButton: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: -10,
  },
  content: {
    flex: 1,
    padding: AcgLayout.screenPadding,
  },
  title: {
    ...AcgType.screenTitle,
    color: Acg.ink,
    marginBottom: 24,
  },
  ratingSection: {
    gap: 10,
    marginBottom: 16,
  },
  ratingLabel: {
    ...AcgType.sectionSubtitle,
    color: Acg.textMuted,
  },
  // RP-7: 순백 지면 위 연회색 면 + 모서리 12. 여러 줄 입력이라 `body` 단이고, TextInput은
  // `PretendardText`를 못 쓰므로 서체를 직접 지정한다(쓰기 시트와 같은 값).
  textInput: {
    flex: 1,
    backgroundColor: Acg.controlFill,
    borderRadius: AcgRadius.thumb,
    padding: 14,
    ...AcgType.body,
    fontFamily: 'Pretendard-Regular',
    color: Acg.ink,
    minHeight: 200,
  },
  buttonContainer: {
    paddingHorizontal: AcgLayout.screenPadding,
    backgroundColor: 'transparent',
  },
  // Android/Web의 주 액션 — 라임 알약 하나(iOS는 네이티브 바 버튼이라 시스템 문법을 따른다).
  completeButton: {
    minHeight: ACTION_HEIGHT,
    borderRadius: ACTION_HEIGHT / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  completeButtonActive: {
    backgroundColor: Acg.lime,
  },
  // 비활성은 연회색 면이다 — 라임에 opacity를 얹으면 채도가 빠져 다른 색으로 읽힌다.
  completeButtonDisabled: {
    backgroundColor: Acg.controlFill,
  },
  completeButtonText: {
    ...AcgType.control,
  },
  // 라임 면 위 글자는 잉크다.
  completeButtonTextActive: {
    color: Acg.ink,
  },
  completeButtonTextDisabled: {
    color: Acg.textMuted,
  },
  // iOS 네이티브 headerRight 완료 버튼 — HIG 최소 터치 타깃 44pt.
  headerCompleteButton: {
    minHeight: 44,
    minWidth: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCompleteText: {
    ...AcgType.control,
    color: Acg.ink,
  },
  headerCompleteTextDisabled: {
    color: Acg.textMuted,
  },
});

export default observer(ReplyEditView);
