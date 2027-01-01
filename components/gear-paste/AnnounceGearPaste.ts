import { AccessibilityInfo, Platform } from 'react-native';

/** 화면이 바뀐 것을 스크린 리더에 알린다(GE-12). */
export const announceGearPaste = (message: string) => {
  if (Platform.OS === 'ios') {
    // 누른 버튼이 사라지며 옮겨 가는 초점 안내에 끊기지 않게 뒤에 이어 읽는다.
    AccessibilityInfo.announceForAccessibilityWithOptions(message, {
      queue: true,
    });

    return;
  }

  AccessibilityInfo.announceForAccessibility(message);
};
