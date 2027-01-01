import { SEARCH_BRANDS } from '@/model/gear-import/CatalogBrand';
import { toCompactText } from '@/model/gear-import/CatalogText';
import { findKoreanBrandName } from '@/model/search/KoreanBrandName';

export interface GearNameSplit {
  readonly company: string;
  readonly name: string;
}

const HANGUL_PATTERN = /[가-힣]/;
const LETTER_PATTERN = /[\p{L}\p{N}]/u;
const LATIN_PATTERN = /^[a-z0-9]+$/;
const KATAKANA_PATTERN = /[ァ-ヺー]/;
// 브랜드와 제품명 사이의 구분 기호. `#3`처럼 제품명에 속하는 기호는 남긴다.
const SEPARATORS_PATTERN = /^[\s\-–—_/,.:·・|]+/;
// 제품명에 속하는데 `findKoreanBrandName`이 떼는 여는 기호(`몽벨 #3`·`몽벨 (신형) 텐트`).
const OPENING_MARKS_PATTERN = /[#([{'"]+$/;
// 치는 도중의 낱자만 남으면 제품명이 아니다.
const NAME_PATTERN = /(?![ㄱ-ㆎ])[\p{L}\p{N}]/u;
// 두 글자 약자(`BD`)는 다른 말일 수 있어 나누지 않는다.
const MAX_AMBIGUOUS_LENGTH = 2;

// 한글 이름은 `findKoreanBrandName`이 맡는다.
const FOREIGN_ALIASES: ReadonlySet<string> = new Set(
  SEARCH_BRANDS.flatMap(({ aliases }) =>
    aliases.filter(
      alias =>
        !HANGUL_PATTERN.test(alias) &&
        !(LATIN_PATTERN.test(alias) && alias.length <= MAX_AMBIGUOUS_LENGTH)
    )
  )
);
const LONGEST_ALIAS_LENGTH = Math.max(
  ...Array.from(FOREIGN_ALIASES, alias => alias.length)
);

// 브랜드 이름이 여기서 끝나는지. 일본어는 붙여 쓰므로(`モンベル寝袋`) 글자 종류가 바뀌면 끝난 것으로 본다.
const isNameEnd = (alias: string, next: string): boolean => {
  if (!LETTER_PATTERN.test(next) && next !== 'ー') {
    return true;
  }

  return !LATIN_PATTERN.test(alias) && !KATAKANA_PATTERN.test(next);
};

const splitForeignBrand = (text: string): GearNameSplit | null => {
  let found: GearNameSplit | null = null;

  // 긴 이름이 이긴다(`Mountain Laurel` < `Mountain Laurel Designs`).
  for (let end = 1; end < text.length; end += 1) {
    const alias = toCompactText(text.slice(0, end));

    if (alias.length > LONGEST_ALIAS_LENGTH) {
      break;
    }

    if (
      LETTER_PATTERN.test(text[end - 1]) &&
      FOREIGN_ALIASES.has(alias) &&
      isNameEnd(alias, text[end])
    ) {
      found = {
        company: text.slice(0, end),
        name: text.slice(end).replace(SEPARATORS_PATTERN, ''),
      };
    }
  }

  return found;
};

// 정식 이름을 쓰다 만 글(`Mountain Laurel D`)이면 남은 말은 제품명이 아니다.
const isUnfinishedBrand = (text: string): boolean => {
  const typed = toCompactText(text);

  return Array.from(FOREIGN_ALIASES).some(alias => alias.startsWith(typed));
};

const restoreOpeningMarks = (text: string, rest: string): string => {
  const before = text.endsWith(rest)
    ? text.slice(0, text.length - rest.length)
    : '';

  return `${OPENING_MARKS_PATTERN.exec(before)?.[0] ?? ''}${rest}`;
};

const splitBrand = (text: string): GearNameSplit | null => {
  const korean = findKoreanBrandName(text);

  if (korean) {
    return {
      company: korean.name,
      name: restoreOpeningMarks(text, korean.rest),
    };
  }

  return isUnfinishedBrand(text) ? null : splitForeignBrand(text);
};

/**
 * 이름 맨 앞의 아는 브랜드를 떼어 브랜드와 제품명으로 나눈다(GE-11).
 * 브랜드를 모르거나 떼고 나면 남는 말이 없으면 전부 제품명이다.
 */
export const splitGearName = (value: string): GearNameSplit => {
  const text = value.normalize('NFC').trim();
  const split = text ? splitBrand(text) : null;

  return split && NAME_PATTERN.test(split.name)
    ? split
    : { company: '', name: text };
};
