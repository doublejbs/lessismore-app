import AppLanguage from '../l10n/AppLanguage';

// 장비 후기 캐시 문서 id(DM-19). 언어마다 결과가 달라 문서를 나눈다 —
// ko는 이전 앱과 같은 `{gearId}`, en·ja는 `{gearId}__en`·`{gearId}__ja`.
export const getGearReviewCacheId = (
  gearId: string,
  language: AppLanguage
): string => {
  return language === AppLanguage.Korean ? gearId : `${gearId}__${language}`;
};
