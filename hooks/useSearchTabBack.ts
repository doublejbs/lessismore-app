import { useCallback, useEffect, useState } from 'react';
import { BackHandler, Platform } from 'react-native';
import { useLocalSearchParams, useNavigation } from 'expo-router';
import SearchTabEntry from '@/model/search/SearchTabEntry';

/**
 * 장비 추가 시트에서 다른 화면(창고·홈) 위에 열린 탐색 화면이면 그 화면으로 돌아가는 동작을 준다(SR-13).
 * 하단 탭으로 연 평소의 탐색 화면이면 `undefined`다.
 *
 * 시트의 `replace`는 루트 스택에 `(tabs)`를 하나 더 쌓는다. 그래서 `router.back()`이 아니라 **부모(루트 스택)**
 * 에서 뺀다 — Android·웹의 JS 탭은 뒤로 가기를 먼저 받아 위에 쌓인 탭의 첫 탭(홈)으로 가 버린다.
 */
const useSearchTabBack = (): (() => void) | undefined => {
  const navigation = useNavigation();
  const { from } = useLocalSearchParams<{ from?: string }>();
  // 처음 한 번만 본다 — 탭을 다시 누르면 파라미터가 지워지지만 화면은 여전히 같은 자리에 있다.
  // 웹 새로고침처럼 아래에 화면이 없으면 돌아갈 곳이 없으므로 두지 않는다.
  const [isOverlaid] = useState(
    () =>
      from === SearchTabEntry.GearAdd &&
      (navigation.getParent()?.canGoBack() ?? false)
  );

  const handlePressBack = useCallback(() => {
    // 이미 빠지는 중에 한 번 더 누르면 아래 화면까지 빠진다.
    if (!navigation.isFocused()) {
      return;
    }

    navigation.getParent()?.goBack();
  }, [navigation]);

  useEffect(() => {
    if (!isOverlaid || Platform.OS !== 'android') {
      return;
    }

    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        // 다른 탭이거나 위에 다른 화면이 있으면 기본 동작에 맡긴다(부모까지 포함한 현재 포커스).
        if (!navigation.isFocused()) {
          return false;
        }

        handlePressBack();

        return true;
      }
    );

    return () => {
      subscription.remove();
    };
  }, [isOverlaid, navigation, handlePressBack]);

  return isOverlaid ? handlePressBack : undefined;
};

export default useSearchTabBack;
