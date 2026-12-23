import AppLanguage from '../l10n/AppLanguage';

const GOOGLE_SEARCH_URL = 'https://www.google.com/search';

// `Google에서 후기 더 보기` 링크(GD-6, CS-3). 검색어가 비면 null — 호출측이 섹션을 생략한다.
export const buildGoogleReviewUrl = (
  query: string,
  language: AppLanguage
): string | null => {
  const trimmed = query.trim();

  if (!trimmed) {
    return null;
  }

  return `${GOOGLE_SEARCH_URL}?q=${encodeURIComponent(trimmed)}&hl=${language}`;
};
