import { useEffect, useRef } from 'react';
import { observer } from 'mobx-react-lite';
import {
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import PretendardText from '@/components/PretendardText';
import { Acg, AcgLayout, AcgRadius, AcgType, Radius } from '@/constants/DesignTokens';
import { CommentThread } from '@/model/community-detail/CommentThread';
import { COMMUNITY_COMMENT_MAX_LENGTH } from '@/model/community/CommunityLimits';
import app from '@/model/app/App';
import useKeyboard from '@/hooks/useKeyboard';

interface Props {
  detail: CommentThread;
  bottomInset: number;
  // 아래는 여행 질문·댓글(TX-13)이 쓰는 선택 값 — 기본값은 커뮤니티 동작 그대로다.
  placeholder?: string;
  autoFocus?: boolean;
  // 값이 바뀔 때마다 입력란에 포커스를 준다(입력부가 열린 채 `답글 달기`를 누른 경우).
  focusToken?: number;
  onBlur?: () => void;
}

const COMPOSER_TOP_PADDING = 8;
const COMPOSER_BOTTOM_GAP = 8;
const IS_IOS = Platform.OS === 'ios';

const CommunityDetailCommentComposerView = observer(({
  detail,
  bottomInset,
  placeholder,
  autoFocus = false,
  focusToken,
  onBlur,
}: Props) => {
  const { isKeyboardVisible } = useKeyboard();
  const inputRef = useRef<TextInput>(null);
  const placeholderText = placeholder ?? app.getL10n().t('community.comment.placeholder');

  useEffect(() => {
    if (focusToken === undefined || focusToken === 0) {
      return;
    }

    inputRef.current?.focus();
  }, [focusToken]);

  const target = detail.getReplyTarget();
  const editing = detail.isEditingComment();
  const loggedIn = app.getFirebase().isLoggedIn();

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
      <View style={[styles.inner, { paddingBottom: innerBottomPadding }]}>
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
            autoFocus={autoFocus && loggedIn}
            onBlur={onBlur}
            value={detail.getDraft()}
            onChangeText={value => detail.setDraft(value)}
            onFocus={() => { if (!loggedIn) { app.getLogInAlertManager()?.show(); } }}
            onPressIn={() => { if (!loggedIn) { app.getLogInAlertManager()?.show(); } }}
            editable={loggedIn && !isSubmitting}
            placeholder={placeholderText}
            placeholderTextColor={Acg.textMuted}
            maxLength={COMMUNITY_COMMENT_MAX_LENGTH}
            style={styles.input}
            // 리턴키는 키보드만 닫는다 — 전송은 전송 버튼으로만 한다(onSubmitEditing을 붙이지 않는다).
            returnKeyType='done'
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
    </KeyboardAvoidingView>
  );
});

const styles = StyleSheet.create({
  composer: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  inner: { paddingHorizontal: AcgLayout.screenPadding, paddingTop: COMPOSER_TOP_PADDING, backgroundColor: Acg.paper, borderTopWidth: 1, borderTopColor: Acg.hairline },
  replyBanner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 6 },
  replyText: { ...AcgType.meta, color: Acg.textMuted },
  cancelReply: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: { flex: 1, minHeight: 44, paddingHorizontal: 14, paddingVertical: 10, borderRadius: AcgRadius.chip, backgroundColor: Acg.controlFill, ...AcgType.control, color: Acg.ink },
  submit: { width: 44, height: 44, borderRadius: Radius.pill, justifyContent: 'center', alignItems: 'center', backgroundColor: Acg.ink },
  submitText: { ...AcgType.meta, color: Acg.paper },
  submitDisabled: { backgroundColor: Acg.controlFill },
  submitTextDisabled: { color: Acg.textMuted },
  cancelEdit: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, borderRadius: AcgRadius.chip, backgroundColor: Acg.controlFill },
  cancelEditText: { ...AcgType.meta, color: Acg.ink },
});

export default CommunityDetailCommentComposerView;
