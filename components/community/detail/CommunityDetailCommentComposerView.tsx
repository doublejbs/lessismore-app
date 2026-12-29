import { useEffect, useId, useRef } from 'react';
import { observer } from 'mobx-react-lite';
import {
  KeyboardAvoidingView,
  LayoutChangeEvent,
  Platform,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import PretendardText from '@/components/PretendardText';
import KeyboardDoneAccessoryView from '@/components/ui/KeyboardDoneAccessoryView';
import { Acg, AcgLayout, AcgRadius, AcgType, Radius } from '@/constants/DesignTokens';
import { CommentThread } from '@/model/community-detail/CommentThread';
import { COMMUNITY_COMMENT_MAX_LENGTH } from '@/model/community/CommunityLimits';
import app from '@/model/app/App';
import useKeyboard from '@/hooks/useKeyboard';
import useWebAutoGrowInput from '@/hooks/useWebAutoGrowInput';

interface Props {
  detail: CommentThread;
  bottomInset: number;
  // 입력부 높이(줄 수·답글 배너 포함, 키보드 회피 여백 제외)가 바뀔 때 — 목록 하단 여백을 맞춘다.
  onHeightChange: (height: number) => void;
  // 아래는 여행 질문·댓글(TX-13)이 쓰는 선택 값 — 기본값은 커뮤니티 동작 그대로다.
  placeholder?: string;
  // 값이 바뀔 때마다 입력란에 포커스를 준다(`답글 달기`를 누른 경우).
  focusToken?: number;
}

const COMPOSER_TOP_PADDING = 8;
const COMPOSER_BOTTOM_GAP = 8;
const INPUT_MIN_HEIGHT = 44;
// 한 줄(줄간 20)일 때 정확히 44가 된다.
const INPUT_PADDING_VERTICAL = 12;
const INPUT_MAX_LINES = 5;
// 큰 글자에서 5줄이 키보드 위 공간을 다 차지하지 않게 하는 상한(창 높이 비율).
const INPUT_MAX_WINDOW_RATIO = 0.25;
const IS_IOS = Platform.OS === 'ios';
// 웹 textarea의 기본 줄 수는 2라 한 줄 높이가 튄다. 네이티브에 넘기면 줄 수가 묶여 웹에서만 준다.
const WEB_INPUT_PROPS = Platform.OS === 'web' ? { rows: 1 } : {};

const CommunityDetailCommentComposerView = observer(({
  detail,
  bottomInset,
  onHeightChange,
  placeholder,
  focusToken,
}: Props) => {
  const { isKeyboardVisible } = useKeyboard();
  const { fontScale, height: windowHeight, width: windowWidth } = useWindowDimensions();
  const inputRef = useRef<TextInput>(null);
  // 바는 같은 ID의 첫 입력에만 붙는다 — 상세가 겹쳐 떠도 섞이지 않게 컴포저마다 다른 ID를 쓴다(CM-7).
  const accessoryId = `communityCommentAccessory-${useId()}`;
  const placeholderText = placeholder ?? app.getL10n().t('community.comment.placeholder');

  useWebAutoGrowInput(inputRef, detail.getDraft(), windowWidth);

  useEffect(() => {
    if (focusToken === undefined || focusToken === 0) {
      return;
    }

    inputRef.current?.focus();
  }, [focusToken]);

  const target = detail.getReplyTarget();
  const editing = detail.isEditingComment();
  const loggedIn = app.getFirebase().isLoggedIn();

  // 줄간도 글자 크기 설정만큼 커지므로 같은 배율로 줄 수를 센다. 상한이 한 줄보다 작아지지는 않는다.
  const scaledLineHeight = AcgType.control.lineHeight * fontScale;
  const getInputHeight = (lines: number) => scaledLineHeight * lines + INPUT_PADDING_VERTICAL * 2;
  const inputMaxHeight = Math.max(
    INPUT_MIN_HEIGHT,
    getInputHeight(1),
    Math.min(getInputHeight(INPUT_MAX_LINES), windowHeight * INPUT_MAX_WINDOW_RATIO)
  );

  const handleLayout = (event: LayoutChangeEvent) => {
    onHeightChange(event.nativeEvent.layout.height);
  };

  const hasDraft = Boolean(detail.getDraft().trim());
  const isSubmitting = detail.isSubmittingComment();
  const innerBottomPadding = isKeyboardVisible
    ? COMPOSER_BOTTOM_GAP
    : Math.max(bottomInset, COMPOSER_BOTTOM_GAP) + COMPOSER_BOTTOM_GAP;

  return (
    <KeyboardAvoidingView
      style={styles.composer}
      // iOS는 컴포저 단위 padding 회피가 검증된 방식이다(상세의 화면 단위 KAV는 Android 전용).
      behavior='padding'
      enabled={IS_IOS}
      keyboardVerticalOffset={0}
    >
      <View style={[styles.inner, { paddingBottom: innerBottomPadding }]} onLayout={handleLayout}>
        {target && !editing && (
          <View style={styles.replyBanner}>
            <PretendardText style={styles.replyText}>{app.getL10n().t('community.comment.replyTo', { name: target.mentionedUserName })}</PretendardText>
            <TouchableOpacity style={styles.cancelReply} onPress={() => detail.cancelReply()} accessibilityRole='button' accessibilityLabel={app.getL10n().t('community.comment.cancelReply')}>
              <Ionicons name='close' size={20} color={Acg.ink} />
            </TouchableOpacity>
          </View>
        )}
        <View style={styles.row}>
          <TextInput
            ref={inputRef}
            value={detail.getDraft()}
            onChangeText={value => detail.setDraft(value)}
            onFocus={() => { if (!loggedIn) { app.getLogInAlertManager()?.show(); } }}
            onPressIn={() => { if (!loggedIn) { app.getLogInAlertManager()?.show(); } }}
            editable={loggedIn && !isSubmitting}
            placeholder={placeholderText}
            placeholderTextColor={Acg.textMuted}
            maxLength={COMMUNITY_COMMENT_MAX_LENGTH}
            style={[styles.input, { maxHeight: inputMaxHeight }]}
            // 리턴키는 줄바꿈이다 — 전송은 전송 버튼으로만 한다(CM-7).
            multiline
            textAlignVertical='top'
            {...WEB_INPUT_PROPS}
            {...(IS_IOS ? { inputAccessoryViewID: accessoryId } : {})}
            accessibilityLabel={placeholderText}
          />
          <TouchableOpacity
            style={[styles.submit, (!hasDraft || isSubmitting) && styles.submitDisabled]}
            onPress={() => void detail.submitComment()}
            disabled={!hasDraft || isSubmitting}
            accessibilityRole='button'
            accessibilityLabel={app.getL10n().t(editing ? 'common.save' : 'community.comment.submit')}
            accessibilityState={{ disabled: !hasDraft || isSubmitting }}
          >
            {editing ? (
              <PretendardText
                style={[styles.submitText, (!hasDraft || isSubmitting) && styles.submitTextDisabled]}
                weight='semibold'
              >
                {app.getL10n().t('common.save')}
              </PretendardText>
            ) : (
              <Ionicons
                name='arrow-up'
                size={20}
                color={hasDraft && !isSubmitting ? Acg.paper : Acg.textMuted}
              />
            )}
          </TouchableOpacity>
          {editing && (
            <TouchableOpacity style={styles.cancelEdit} onPress={() => detail.cancelEdit()} accessibilityRole='button'>
              <PretendardText style={styles.cancelEditText}>{app.getL10n().t('common.cancel')}</PretendardText>
            </TouchableOpacity>
          )}
        </View>
      </View>
      {/* iOS 키보드 '완료' 바 — 입력보다 트리에서 뒤에 둔다(CM-2 제약). */}
      <KeyboardDoneAccessoryView nativeID={accessoryId} />
    </KeyboardAvoidingView>
  );
});

const styles = StyleSheet.create({
  composer: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  inner: { paddingHorizontal: AcgLayout.screenPadding, paddingTop: COMPOSER_TOP_PADDING, backgroundColor: Acg.paper, borderTopWidth: 1, borderTopColor: Acg.hairline },
  replyBanner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 6 },
  replyText: { ...AcgType.meta, color: Acg.textMuted },
  cancelReply: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  input: { flex: 1, minHeight: INPUT_MIN_HEIGHT, paddingHorizontal: 14, paddingTop: INPUT_PADDING_VERTICAL, paddingBottom: INPUT_PADDING_VERTICAL, borderRadius: AcgRadius.chip, backgroundColor: Acg.controlFill, ...AcgType.control, color: Acg.ink },
  submit: { width: 44, height: 44, borderRadius: Radius.pill, justifyContent: 'center', alignItems: 'center', backgroundColor: Acg.ink },
  submitText: { ...AcgType.meta, color: Acg.paper },
  submitDisabled: { backgroundColor: Acg.controlFill },
  submitTextDisabled: { color: Acg.textMuted },
  cancelEdit: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, borderRadius: AcgRadius.chip, backgroundColor: Acg.controlFill },
  cancelEditText: { ...AcgType.meta, color: Acg.ink },
});

export default CommunityDetailCommentComposerView;
