import { useCallback, useRef, useState } from 'react';
import app from '@/model/app/App';

// 지도 데이터(스타일·타일) 로드 실패 상태(MAP-2). 재시도마다 여러 번 오지 않게 기록은 한 번만 남긴다(MAP-6).
const useMapLoadFailure = (screen: string) => {
  const [hasFailed, setHasFailed] = useState(false);
  const isLoggedRef = useRef(false);

  const handleInitialized = useCallback(() => {
    setHasFailed(false);
  }, []);

  const handleLoadFailed = useCallback(() => {
    setHasFailed(true);

    if (!isLoggedRef.current) {
      isLoggedRef.current = true;
      app.getAnalyticsManager()?.logEvent('map_load_failed', { screen });
    }
  }, [screen]);

  return { hasFailed, handleInitialized, handleLoadFailed };
};

export default useMapLoadFailure;
