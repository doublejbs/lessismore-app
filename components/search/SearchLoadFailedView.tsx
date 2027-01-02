import { FC, useEffect } from 'react';
import {
  AccessibilityInfo,
  Platform,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import PretendardText from '@/components/PretendardText';
import { Acg, AcgPillButton, AcgType, Spacing } from '@/constants/DesignTokens';
import app from '@/model/app/App';

interface Props {
  message: string;
  onRetry: () => void;
}

/**
 * 검색 서버에서 첫 쪽을 받지 못했을 때의 안내와 `다시 시도`(SQ-7).
 *
 * 검색 결과·둘러보기·피드·커뮤니티 검색이 같이 쓴다. `결과 없음`과 뜻이 다르므로 그 문구와 함께 보이지 않는다.
 * 위아래 여백과 세로 위치는 두는 자리에서 정한다. 라임은 검색 결과의 `없는 장비 추가` 몫이라 쓰지 않는다.
 */
const SearchLoadFailedView: FC<Props> = ({ message, onRetry }) => {
  const retryLabel = app.getL10n().t('common.retry');

  // `accessibilityLiveRegion`은 안드로이드·웹에서만 읽힌다. 입력창에 초점이 있어도 iOS가 읽도록 알린다.
  useEffect(() => {
    if (Platform.OS === 'ios') {
      AccessibilityInfo.announceForAccessibility(message);
    }
  }, [message]);

  return (
    <View style={styles.container}>
      <PretendardText
        weight='semibold'
        style={styles.message}
        accessibilityLiveRegion='polite'
      >
        {message}
      </PretendardText>
      <TouchableOpacity
        style={styles.button}
        onPress={onRetry}
        activeOpacity={0.7}
        accessibilityRole='button'
        accessibilityLabel={retryLabel}
      >
        <PretendardText weight='semibold' style={styles.buttonLabel}>
          {retryLabel}
        </PretendardText>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    gap: Spacing.item,
  },
  message: {
    ...AcgType.sectionTitle,
    color: Acg.ink,
    textAlign: 'center',
  },
  button: {
    ...AcgPillButton,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Acg.controlFill,
  },
  buttonLabel: {
    ...AcgType.control,
    color: Acg.ink,
  },
});

export default SearchLoadFailedView;
