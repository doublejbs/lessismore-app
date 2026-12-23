import { isOverseasEdition } from './AppEdition';

// 해외판에서 빼는 탭(L10N-15) — `app/(tabs)` 라우트 이름이다.
export const OVERSEAS_HIDDEN_TABS: readonly string[] = ['map', 'community'];

const HOME_PATH = '/';

// 앱 스킴 URL·웹 URL·내부 경로를 모두 라우트 경로로 줄인다(`lessismoreapp://map`·`https://…/map`·`/(tabs)/map` → `map`).
const toRoutePath = (path: string): string => {
  return path
    .replace(/[?#].*$/, '')
    .replace(/^https?:\/\/[^/]+/i, '')
    .replace(/^[a-z][a-z0-9+.-]*:\/\//i, '')
    .replace(/^\/+|\/+$/g, '')
    .replace(/^\(tabs\)\//, '');
};

/**
 * 밖에서 들어온 경로(푸시·URL)가 해외판에서 숨긴 탭이면 홈으로 바꾼다. 그 밖의 경로는 그대로 돌려준다.
 *
 * 탭 레이아웃도 숨긴 탭에서 홈으로 옮기지만, 앱이 떠 있는 채 숨긴 탭으로 이동하면 iOS NativeTabs가 그 전에 개발
 * 빌드에서 예외를 던진다(선택된 탭이 숨겨져 있음). 그래서 들어오는 길목에서 먼저 바꾼다.
 */
export const replaceOverseasHiddenTabPath = (path: string): string => {
  if (!isOverseasEdition()) {
    return path;
  }

  return OVERSEAS_HIDDEN_TABS.includes(toRoutePath(path)) ? HOME_PATH : path;
};
