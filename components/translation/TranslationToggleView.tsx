import { FC } from 'react';
import {
  StyleProp,
  StyleSheet,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { observer } from 'mobx-react-lite';
import PretendardText from '@/components/PretendardText';
import { Acg, AcgLayout, AcgType } from '@/constants/DesignTokens';
import app from '@/model/app/App';
import ContentTranslationStatus from '@/model/translation/ContentTranslationStatus';
import { TranslatableContent } from '@/model/translation/TranslatableContent';

// 버튼 줄 높이(터치 44pt). 누를 수 있는 카드는 본체 아래 패딩을 이만큼 두고 버튼을 그 위에 겹친다.
export const TRANSLATION_TOGGLE_HEIGHT = 44;

interface Props {
  content: TranslatableContent;
  // 자리마다 다른 바깥 여백.
  style?: StyleProp<ViewStyle>;
}

const LABEL_KEYS: Record<ContentTranslationStatus, string> = {
  [ContentTranslationStatus.Original]: 'translation.show',
  [ContentTranslationStatus.Loading]: 'translation.loading',
  [ContentTranslationStatus.Translated]: 'translation.showOriginal',
};

/**
 * `번역 보기` ↔ `원문 보기`(TR-3). 앱 언어와 같은 글이면 아무것도 그리지 않는다(TR-2).
 *
 * 누를 수 있는 카드에서는 카드 터치 영역 **안에 넣지 말고 형제로** 둔다 — 안에 넣으면 카드 이동이 함께
 * 일어나거나 화면 읽기가 카드에 묶어 버튼을 따로 고를 수 없다.
 * 버튼 밖(빈자리·`AI 번역` 글자)의 터치는 받지 않고 아래에 깔린 카드 본체로 보낸다.
 */
const TranslationToggleView: FC<Props> = ({ content, style }) => {
  const store = app.getContentTranslationStore();
  const l10n = app.getL10n();

  if (!store.isOffered(content)) {
    return null;
  }

  const status = store.getStatus(content);
  const isLoading = status === ContentTranslationStatus.Loading;

  const handlePress = () => {
    void store.toggle(content);
  };

  return (
    <View style={[styles.row, style]} pointerEvents='box-none'>
      <TouchableOpacity
        style={styles.button}
        onPress={handlePress}
        disabled={isLoading}
        activeOpacity={0.7}
        accessibilityRole='button'
        accessibilityState={{ disabled: isLoading, busy: isLoading }}
      >
        <PretendardText
          weight='medium'
          style={[styles.label, isLoading && styles.muted]}
        >
          {l10n.t(LABEL_KEYS[status])}
        </PretendardText>
      </TouchableOpacity>
      {status === ContentTranslationStatus.Translated ? (
        <View pointerEvents='none'>
          <PretendardText style={[styles.label, styles.muted]}>
            {l10n.t('translation.aiMark')}
          </PretendardText>
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: AcgLayout.chipGap,
  },
  button: {
    minWidth: 44,
    minHeight: TRANSLATION_TOGGLE_HEIGHT,
    justifyContent: 'center',
  },
  label: {
    ...AcgType.meta,
    color: Acg.ink,
  },
  muted: {
    color: Acg.textMuted,
  },
});

export default observer(TranslationToggleView);
