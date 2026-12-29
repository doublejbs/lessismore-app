import { useEffect } from 'react';
import app from '@/model/app/App';

const ID_SEPARATOR = '\n';

/**
 * 화면에 보이는 카탈로그 장비의 이름을 요청하고, 표시 이름을 읽는 스토어를 돌려준다(TR-6).
 * **observer 컴포넌트에서** 쓴다 — 앱 언어가 바뀌거나 연결이 돌아오면 다시 요청하고, 이름이 오면 다시 그린다.
 */
const useCatalogGearNames = (ids: string[]) => {
  const store = app.getCatalogGearNameStore();
  const { language } = app.getL10n();
  const isOnline = app.getNetworkStatus().isOnline();
  const idsKey = ids.join(ID_SEPARATOR);

  useEffect(() => {
    if (isOnline && idsKey) {
      store.request(idsKey.split(ID_SEPARATOR));
    }
  }, [store, language, isOnline, idsKey]);

  return store;
};

export default useCatalogGearNames;
