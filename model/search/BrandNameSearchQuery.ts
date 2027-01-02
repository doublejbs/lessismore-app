import { CatalogBrand, SEARCH_BRANDS } from '../gear-import/CatalogBrand';
import { toCompactText } from '../gear-import/CatalogText';
import {
  CatalogSearchQuery,
  getBrandText,
  MAX_QUERY_LENGTH,
  splitSearchWords,
} from './CatalogSearchQuery';

interface BrandMatch {
  readonly alias: string;
  readonly brand: CatalogBrand;
  readonly wordCount: number;
  // 브랜드 이름 뒤에 남은 말.
  readonly rest: string;
}

// 한글은 바꾸지 않고, 가나·한자는 SR-14가 맡는다. 치는 도중의 자모도 한글이다.
const CJK_PATTERN =
  /[\u1100-\u11ff\u3040-\u318f\u3400-\u9fff\uac00-\ud7a3々〆]/;
const LATIN_ALIAS_PATTERN = /^[a-z0-9]+$/;
// `Therm-a-Rest`·`BD-Spot`은 나누고 `Arc'teryx`는 한 낱말로 둔다.
const NAME_WORD_PATTERN = /[\p{L}\p{N}'’`]+/gu;
const LEADING_MARKS_PATTERN = /^[^\p{L}\p{N}]+/u;

// 띄어 쓴 이름(`Hyper Lite Mountain Gear`)을 이어 볼 낱말 수.
const MAX_JOINED_WORDS = 5;
const SHORT_ALIAS_LENGTH = 2;
// 붙여 쓴 말을 두 낱말까지만 나눠 찾던 Algolia에 맞춘 값이다. 서버가 바뀐 뒤에도 보정 규칙은 그대로 둔다(SQ-7).
const MIN_UNSPLIT_WORDS = 3;

const BRANDS_BY_NAME = new Map(
  SEARCH_BRANDS.flatMap(brand => {
    return brand.aliases
      .filter(alias => LATIN_ALIAS_PATTERN.test(alias))
      .map(alias => [alias, brand] as const);
  })
);

const findBrandMatch = (text: string): BrandMatch | null => {
  const words = Array.from(text.matchAll(NAME_WORD_PATTERN)).slice(
    0,
    MAX_JOINED_WORDS
  );

  for (let wordCount = words.length; wordCount > 0; wordCount -= 1) {
    const alias = words
      .slice(0, wordCount)
      .map(([word]) => toCompactText(word))
      .join('');
    const brand = BRANDS_BY_NAME.get(alias);

    if (brand) {
      const last = words[wordCount - 1];

      return {
        alias,
        brand,
        wordCount,
        rest: text
          .slice(last.index + last[0].length)
          .replace(LEADING_MARKS_PATTERN, '')
          .trim(),
      };
    }
  }

  return null;
};

// 두 글자 약자(`BD`)는 혼자 쓰면 다른 말의 앞 글자일 수 있고, 떼어 쓴 글자(`B D`)는 약자로 보기 어렵다.
const isAmbiguous = ({ alias, wordCount, rest }: BrandMatch): boolean => {
  return alias.length <= SHORT_ALIAS_LENGTH && (wordCount > 1 || !rest);
};

// 바꾸지 않아도 카탈로그 표기로 걸리는 이름인지.
const isFoundAsTyped = ({ alias, brand, wordCount }: BrandMatch): boolean => {
  if (brand.isSearchedByCompany) {
    return false;
  }

  const searchName = brand.searchText ?? brand.key;
  const names = [...brand.companies, searchName];
  const isUnsplit =
    wordCount === 1 &&
    // 이름의 일부로만 찾는 브랜드(`Western`)는 표기가 갈려, 이름을 다 붙여 치면 한쪽이 빠진다.
    (alias.length > toCompactText(searchName).length ||
      names.some(name => {
        const nameWords = name.match(NAME_WORD_PATTERN) ?? [];

        return (
          nameWords.length >= MIN_UNSPLIT_WORDS && toCompactText(name) === alias
        );
      }));

  return (
    !isUnsplit &&
    [...names, brand.key].some(name => toCompactText(name).includes(alias))
  );
};

// 짧은 이름 뒤에 정식 이름을 치는 도중(`Hyperlite Mountain G`)이면 남은 말은 제품명이 아니다.
// 제품명으로 찾으면 이름을 다 칠 때까지 0건이 된다.
const completeName = (match: BrandMatch): BrandMatch => {
  const typed = `${match.alias}${toCompactText(match.rest)}`;
  const alias = match.brand.aliases.find(name => {
    return name !== match.alias && name.startsWith(typed);
  });

  if (!match.rest || !alias) {
    return match;
  }

  const completed = {
    ...match,
    alias,
    wordCount: match.wordCount + 1,
    rest: '',
  };

  return isFoundAsTyped(completed) ? match : completed;
};

/**
 * 브랜드의 다른 이름으로 시작하는 영문 검색어를 카탈로그 표기로 바꾼다(SR-15). 지금도 제대로 찾는
 * 이름이면 null이다.
 */
export const toBrandNameSearchQuery = (
  value: string
): CatalogSearchQuery | null => {
  if (
    value.length > MAX_QUERY_LENGTH ||
    CJK_PATTERN.test(value.normalize('NFKC'))
  ) {
    return null;
  }

  // 따옴표는 우리가 브랜드를 묶는 데만 쓴다.
  const found = findBrandMatch(value.normalize('NFC').replace(/["“”]/g, ' '));

  if (!found) {
    return null;
  }

  const match = completeName(found);

  if (isAmbiguous(match) || isFoundAsTyped(match)) {
    return null;
  }

  const { brand, rest } = match;
  const brandText = getBrandText(brand);
  const companies = brand.isSearchedByCompany ? brand.companies : [];

  return {
    text: rest ? `${brandText} ${rest}` : brandText,
    optionalWords: companies.length > 0 ? splitSearchWords(brandText) : [],
    isExact: false,
    canDropWords: false,
    companies,
  };
};
