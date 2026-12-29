import { RefObject, useLayoutEffect } from 'react';
import { Platform, TextInput } from 'react-native';

/**
 * 웹의 여러 줄 입력(`textarea`)은 네이티브와 달리 내용에 맞춰 커지지 않는다 — 값이 바뀔 때마다 높이를 다시 잰다.
 * 높이를 먼저 풀어야 지웠을 때 줄어든다(`scrollHeight`는 현재 높이보다 작아지지 않는다).
 * 최소·최대 높이는 입력 스타일의 `minHeight`·`maxHeight`가 맡는다. 네이티브에서는 아무 일도 하지 않는다.
 */
const useWebAutoGrowInput = (
  inputRef: RefObject<TextInput | null>,
  value: string,
  windowWidth: number
) => {
  useLayoutEffect(() => {
    if (Platform.OS !== 'web') {
      return;
    }

    const element = inputRef.current as unknown as HTMLTextAreaElement | null;

    if (!element) {
      return;
    }

    element.style.height = 'auto';
    element.style.height = `${element.scrollHeight}px`;
  }, [inputRef, value, windowWidth]);
};

export default useWebAutoGrowInput;
