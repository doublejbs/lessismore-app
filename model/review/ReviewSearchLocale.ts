import AppLanguage from '../l10n/AppLanguage';

// 외부 후기 검색의 언어별 값(GD-6). 유튜브는 `relevanceLanguage`·`regionCode`, 구글은 `hl`로 쓴다.
interface ReviewSearchLocale {
  // `후기`에 해당하는 검색어 끝말.
  reviewWord: string;
  // 유튜브 `regionCode`. 없으면 파라미터를 생략한다(en은 나라를 정하지 않는다).
  regionCode?: string;
}

const REVIEW_SEARCH_LOCALES: Record<AppLanguage, ReviewSearchLocale> = {
  [AppLanguage.Korean]: {
    reviewWord: '후기', // l10n-ignore: 후기 검색어 토큰
    regionCode: 'KR',
  },
  [AppLanguage.English]: { reviewWord: 'review' },
  [AppLanguage.Japanese]: { reviewWord: 'レビュー', regionCode: 'JP' },
};

export const getReviewWord = (language: AppLanguage): string => {
  return REVIEW_SEARCH_LOCALES[language].reviewWord;
};

// 유튜브 검색의 언어 파라미터. regionCode 기본값이 US라 ko·ja는 나라를 명시한다(CS-3, GD-6).
export const getYoutubeLocaleQuery = (language: AppLanguage): string => {
  const { regionCode } = REVIEW_SEARCH_LOCALES[language];

  return regionCode
    ? `relevanceLanguage=${language}&regionCode=${regionCode}`
    : `relevanceLanguage=${language}`;
};
