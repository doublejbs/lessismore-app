import { useEffect, useState } from 'react';
import AppLanguage from '@/model/l10n/AppLanguage';
import { getAppLanguage } from '@/model/l10n/L10nRegistry';
import {
  getLoadedMapStyle,
  loadLocalizedMapStyle,
} from '@/model/map/LocalizedMapStyle';
import { MAP_STYLE_URL } from '@/model/map/MapStyle';

/**
 * `AppMapView`가 쓸 스타일(L10N-15). 한국어판은 첫 렌더부터 원본 URL이고, 해외판은 라벨을 바꾼 스타일이
 * 준비될 때까지 `null`이다(길어도 몇 초 — 그 뒤 원본 URL). 지도를 붙일 때의 언어로 고정해 떠 있는 지도의
 * 스타일이 바뀌지 않는다.
 */
const useMapStyle = (): string | null => {
  const [language] = useState(getAppLanguage);
  const [mapStyle, setMapStyle] = useState<string | null>(() =>
    language === AppLanguage.Korean
      ? MAP_STYLE_URL
      : getLoadedMapStyle(language)
  );

  useEffect(() => {
    if (language === AppLanguage.Korean) {
      return;
    }

    let cancelled = false;

    const load = async () => {
      const loaded = await loadLocalizedMapStyle(language);

      if (!cancelled) {
        setMapStyle(prev => prev ?? loaded);
      }
    };

    void load();

    return () => {
      cancelled = true;
    };
  }, [language]);

  return mapStyle;
};

export default useMapStyle;
