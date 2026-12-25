import { useState } from 'react';
import { useNavigation, useRoute } from 'expo-router';
import { isRouteInSheet } from '@/constants/NativeHeaderRoutes';

// 이 화면이 검색 시트 안에서 열렸는가(GD-15). 화면이 떠 있는 동안 바뀌지 않아 처음 한 번만 본다.
const useIsInSheet = (): boolean => {
  const navigation = useNavigation();
  const route = useRoute();
  const [isInSheet] = useState(() =>
    isRouteInSheet(navigation.getState()?.routes ?? [], route.key)
  );

  return isInSheet;
};

export default useIsInSheet;
