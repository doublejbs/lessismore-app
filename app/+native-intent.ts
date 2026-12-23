import { replaceOverseasHiddenTabPath } from '@/model/l10n/OverseasHiddenTabRoute';

// 앱으로 들어온 URL을 라우팅 전에 고친다(expo-router native intent). 해외판에서 숨긴 탭만 홈으로 바꾸고(L10N-15)
// 나머지는 그대로 둔다. 콜드스타트에는 언어를 아직 모르므로 그대로 통과하고, 탭 레이아웃이 홈으로 옮긴다.
export const redirectSystemPath = ({ path }: { path: string }): string => {
  return replaceOverseasHiddenTabPath(path);
};
