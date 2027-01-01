import { FC, useEffect } from 'react';
import { AccessibilityInfo, Platform, StyleSheet } from 'react-native';
import { observer } from 'mobx-react-lite';
import PretendardText from '@/components/PretendardText';
import { Acg, AcgType, Spacing } from '@/constants/DesignTokens';
import app from '@/model/app/App';
import SearchFallbackKind from '@/model/search/SearchFallbackKind';
import { SearchFallback } from '@/model/search/SearchResult';

interface Props {
  fallback: SearchFallback;
}

const MESSAGE_KEYS: Record<SearchFallbackKind, string> = {
  [SearchFallbackKind.Corrected]: 'search.fallbackNotice.corrected',
  [SearchFallbackKind.Similar]: 'search.fallbackNotice.similar',
};

// SR-16·SR-17: 검색어와 다른 말로 찾은 결과임을 알리는 한 줄. 결과 그리드 맨 위에 둔다.
const SearchFallbackNoticeView: FC<Props> = ({ fallback }) => {
  const message = app
    .getL10n()
    .t(MESSAGE_KEYS[fallback.kind], { query: fallback.text });

  // `accessibilityLiveRegion`은 안드로이드·웹에서만 읽힌다. 입력창에 초점이 있어도 iOS가 읽도록 알린다.
  useEffect(() => {
    if (Platform.OS === 'ios') {
      AccessibilityInfo.announceForAccessibility(message);
    }
  }, [message]);

  return (
    <PretendardText
      style={styles.message}
      numberOfLines={2}
      accessibilityLiveRegion='polite'
    >
      {message}
    </PretendardText>
  );
};

const styles = StyleSheet.create({
  message: {
    ...AcgType.body,
    color: Acg.ink,
    marginBottom: Spacing.item,
  },
});

export default observer(SearchFallbackNoticeView);
