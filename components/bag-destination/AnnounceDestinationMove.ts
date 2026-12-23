import { AccessibilityInfo, Platform } from 'react-native';
import app from '@/model/app/App';

// 지도가 옮겨 간 자리를 스크린 리더에 알린다(L10N-15).
export const announceDestinationMove = (name: string) => {
  const message = app
    .getL10n()
    .t('bagDestination.overseas.selected', { name });

  if (Platform.OS === 'ios') {
    // 목록이 닫히며 옮겨 가는 초점 안내에 끊기지 않게 뒤에 이어 읽는다.
    AccessibilityInfo.announceForAccessibilityWithOptions(message, {
      queue: true,
    });

    return;
  }

  AccessibilityInfo.announceForAccessibility(message);
};
