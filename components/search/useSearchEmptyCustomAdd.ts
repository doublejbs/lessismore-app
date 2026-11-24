import { useCallback } from 'react';
import { useRouter } from 'expo-router';
import app from '@/model/app/App';
import SearchEmptySource from '@/model/search/SearchEmptySource';

// SR-11 빈 상태 버튼의 계측 이름. 다른 자리(SR-12 결과 그리드 칸)는 `clickElement`로 나눠 기록한다.
const DEFAULT_CLICK_ELEMENT = 'search_empty_custom_add';

interface Options {
  source: SearchEmptySource;
  // 있으면 배낭 컨텍스트 — 저장 시 창고 + 이 배낭에 담는 수동 폼으로 간다(GE-3).
  bagId?: string | undefined;
  // 계측 `logClick` 이름. SR-12 결과 그리드 칸은 `search_list_custom_add`를 넘겨 어느 자리가
  // 쓰이는지 가른다 — 목적지·게이트는 같아야 하므로 이 훅 하나를 같이 쓴다.
  clickElement?: string | undefined;
}

/**
 * SR-11 검색 결과 없음 `직접 추가` 동작(SR-12 결과 그리드 칸도 같이 쓴다).
 *
 * 여러 자리(탐색 탭·`/search` 모달·창고·배낭 편집·결과 그리드 칸)가 같은 동작을 하므로
 * 로그인 게이트·계측·목적지를 한 곳에 둔다 — 창고 `장비 추가`(useGearAddAction)와 같은 이유다.
 * 검색어는 trim해 수동 폼의 제품명 프리필(`?name=`, GE-8)로 넘긴다.
 */
const useSearchEmptyCustomAdd = ({
  source,
  bagId,
  clickElement = DEFAULT_CLICK_ELEMENT,
}: Options) => {
  const router = useRouter();

  // 결과 그리드 `renderItem`(SR-12)이 이 함수를 deps로 든다 — 렌더마다 새 함수면 모든 셀 렌더
  // 메모이제이션이 깨진다. deps는 원시값으로 둔다(옵션 객체는 호출부에서 매번 새로 만든다).
  return useCallback(
    (query: string) => {
      app.getAnalyticsManager()?.logClick(clickElement, { source });

      if (!app.getFirebase().isLoggedIn()) {
        app.getLogInAlertManager()?.show();

        return;
      }

      const name = query.trim();

      if (bagId) {
        router.push({
          pathname: '/custom/bag-gear/[id]',
          params: { id: bagId, name },
        });
      } else {
        router.push({ pathname: '/custom', params: { name } });
      }
    },
    [router, source, bagId, clickElement]
  );
};

export default useSearchEmptyCustomAdd;
