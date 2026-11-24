import { useState, useEffect } from 'react';
import { Keyboard, Platform } from 'react-native';

interface UseKeyboardReturn {
  isKeyboardVisible: boolean;
  keyboardHeight: number;
  // 키보드 윗변의 화면 Y(`endCoordinates.screenY`). 닫혀 있으면 null.
  // `measureInWindow`와 같은 좌표계라 뷰와 키보드의 겹침을 바로 셀 수 있다(SR-12 검색 하단 바).
  keyboardScreenY: number | null;
}

// 이미 열린 키보드 위에서 마운트되는 뷰(검색 중 결과가 처음 뜰 때의 SR-12 하단 바 등)는 show 이벤트를
// 다시 받지 못한다 — 초기 상태를 현재 키보드로 채운다. 웹 `Keyboard`에는 `metrics`가 없어 옵셔널로 부른다.
const getInitialMetrics = () => {
  const isVisible = Keyboard.isVisible?.() ?? false;
  const metrics = isVisible ? Keyboard.metrics?.() : undefined;

  return {
    isVisible,
    height: metrics?.height ?? 0,
    screenY: metrics?.screenY ?? null,
  };
};

const useKeyboard = (): UseKeyboardReturn => {
  const [initialMetrics] = useState(getInitialMetrics);
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(
    initialMetrics.isVisible
  );
  const [keyboardHeight, setKeyboardHeight] = useState(initialMetrics.height);
  const [keyboardScreenY, setKeyboardScreenY] = useState<number | null>(
    initialMetrics.screenY
  );

  useEffect(() => {
    const keyboardWillShowListener = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      e => {
        setIsKeyboardVisible(true);
        setKeyboardHeight(e.endCoordinates.height);
        setKeyboardScreenY(e.endCoordinates.screenY);
      }
    );

    const keyboardWillHideListener = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => {
        setIsKeyboardVisible(false);
        setKeyboardHeight(0);
        setKeyboardScreenY(null);
      }
    );

    return () => {
      keyboardWillShowListener?.remove();
      keyboardWillHideListener?.remove();
    };
  }, []);

  return {
    isKeyboardVisible,
    keyboardHeight,
    keyboardScreenY,
  };
};

export default useKeyboard;
