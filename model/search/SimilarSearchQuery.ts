import { SEARCH_BRANDS } from '../gear-import/CatalogBrand';
import { toCompactText } from '../gear-import/CatalogText';

interface CompanyNames {
  readonly company?: string;
  readonly companyKorean?: string;
}

// Algolia는 뺀 말을 태그로 감싸 돌려준다(`니모 텐서 <em>알파 인</em>`).
const REMOVED_WORDS_PATTERN = /<em>.*?<\/em>/gs;
const HANGUL_PATTERN = /[가-힣]/;
const LATIN_PATTERN = /[a-z0-9]/i;
const LATIN_ONLY_PATTERN = /^[a-z0-9]+$/;

// 이보다 짧은 말만 남으면 앞 글자가 같은 아무 장비나 걸린다(`la pin` → `la`, `x rai` → `x`).
const MIN_LATIN_LENGTH = 4;
const MIN_LENGTH = 2;

const BRAND_NAMES: ReadonlySet<string> = new Set(
  SEARCH_BRANDS.flatMap(({ aliases, koreanNames = [] }) => {
    return [...aliases, ...koreanNames.map(toCompactText)];
  })
);

/** 뒤의 말을 빼며 찾을 수 있는 검색어인지(SR-17). 낱말이 하나면 뺄 말이 없다. */
export const canRemoveWords = (query: string): boolean => {
  return query.trim().split(/\s+/).length > 1;
};

// 낱말 한가운데가 아닌지. `보라50`처럼 한글과 영문·숫자가 만나는 곳은 나눠도 된다.
const isWordEnd = (text: string, end: number): boolean => {
  const last = text.charAt(end - 1);
  const next = text.charAt(end);

  return !(
    (HANGUL_PATTERN.test(last) && HANGUL_PATTERN.test(next)) ||
    (LATIN_PATTERN.test(last) && LATIN_PATTERN.test(next))
  );
};

// Algolia는 붙여 쓴 한글도 나눠 돌려준다(`체어원` → `체 어원`). 사용자가 쓴 글자에서 같은 데까지 자르고,
// 낱말이 가운데서 끊기면(`써모레스트` → `써`) 버린다.
const getRemainingText = (query: string, queryAfterRemoval: string) => {
  const remaining = toCompactText(
    queryAfterRemoval.replace(REMOVED_WORDS_PATTERN, ' ')
  );
  const text = query.trim();

  for (let end = 1; remaining && end <= text.length; end += 1) {
    if (toCompactText(text.slice(0, end)) === remaining) {
      return isWordEnd(text, end) ? text.slice(0, end) : null;
    }
  }

  return null;
};

const isTooShort = (name: string): boolean => {
  return (
    name.length <
    (LATIN_ONLY_PATTERN.test(name) ? MIN_LATIN_LENGTH : MIN_LENGTH)
  );
};

// 표에 없는 브랜드는 찾은 장비의 회사 이름으로 가린다.
const isBrandOnly = (name: string, hits: readonly CompanyNames[]): boolean => {
  if (BRAND_NAMES.has(name)) {
    return true;
  }

  const companies = hits.map(({ company, companyKorean }) => {
    return [toCompactText(company), toCompactText(companyKorean)];
  });

  return (
    companies.some(names => names.includes(name)) ||
    // 브랜드 이름의 앞부분만 남은 것(`스노우`)도 브랜드만 남은 것이다.
    companies.every(names => names.some(value => value.startsWith(name)))
  );
};

/**
 * 뒤의 말을 빼고 찾은 결과를 보여도 되면 실제로 찾은 말을 돌려준다(SR-17). 브랜드 이름만 남았거나 무엇을
 * 찾았는지 알 수 없는 말이면 null이다.
 */
export const getSimilarSearchText = (
  query: string,
  queryAfterRemoval: string | undefined,
  hits: readonly CompanyNames[]
): string | null => {
  const text = getRemainingText(query, queryAfterRemoval ?? '');

  if (!text || hits.length === 0) {
    return null;
  }

  const name = toCompactText(text);

  return isTooShort(name) || isBrandOnly(name, hits) ? null : text;
};
