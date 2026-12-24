// 머리글자로 부르는 브랜드. 첫 글자만 올리면 `Msr`처럼 어색하다.
const ACRONYMS: ReadonlySet<string> = new Set([
  'msr',
  'hmg',
  'ula',
  'gsi',
  'nemo',
  'ul',
]);

const SMALL_WORDS: ReadonlySet<string> = new Set(['a', 'and', 'of', 'to']);

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const toTitleWord = (word: string, index: number): string => {
  if (ACRONYMS.has(word)) {
    return word.toUpperCase();
  }

  if (index > 0 && SMALL_WORDS.has(word)) {
    return word;
  }

  return word.replace(/[a-z]/, letter => letter.toUpperCase());
};

/** `big-agnes`처럼 소문자 표기로 저장된 브랜드를 읽기 좋게 바꾼다(GE-10 화면 표시용). */
export const formatCatalogBrandName = (company: string): string => {
  return SLUG_PATTERN.test(company)
    ? company.split('-').map(toTitleWord).join(' ')
    : company;
};
