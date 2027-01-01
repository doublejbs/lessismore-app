import { SEARCH_BRANDS } from '../gear-import/CatalogBrand';
import { toCompactText } from '../gear-import/CatalogText';

export interface KoreanBrandNameMatch {
  // 카탈로그에서 찾아지는 바른 한글 표기.
  readonly name: string;
  // 브랜드 뒤에 남은 말.
  readonly rest: string;
  // 다르게 적은 것을 고쳤는지.
  readonly isCorrected: boolean;
}

interface KoreanName {
  readonly brandKey: string;
  readonly name: string;
  readonly jamo: string;
}

// 검색어 맨 앞에서 이어 본 낱말들.
interface LeadingText {
  readonly compact: string;
  readonly rest: string;
}

const HANGUL_PATTERN = /[가-힣]/;
const HANGUL_ONLY_PATTERN = /^[가-힣]+$/;
// 치는 도중의 낱자(`꼴ㄹ`).
const LOOSE_JAMO_PATTERN = /[\u1100-\u11ff\u3131-\u318e]/;
const WORD_PATTERN = /[\p{L}\p{N}'’`]+/gu;
const LEADING_MARKS_PATTERN = /^[^\p{L}\p{N}]+/u;

// 띄어 쓴 이름(`네이처 하이크`)을 이어 볼 낱말 수.
const MAX_JOINED_WORDS = 4;
// 짧은 이름은 자모 하나만 달라도 다른 말이다(`랩`·`몽벨`).
const MIN_GUESS_LENGTH = 3;

// 브랜드 이름과 자모 하나 차이인 다른 말. 카탈로그의 제품명 낱말을 모두 견줘 찾았다.
const OTHER_WORDS: ReadonlySet<string> = new Set([
  '울트라',
  '클라이밍',
  '솔로몬',
  '아르고',
  '씨엘로',
  '유닛프레임',
  '오라이트',
]);

// 완성형 글자를 초성·중성·종성으로 푼다.
const toJamo = (text: string): string => {
  return text.normalize('NFD');
};

const KOREAN_NAMES: readonly KoreanName[] = SEARCH_BRANDS.flatMap(
  ({ key, koreanNames = [] }) => {
    return koreanNames.map(name => ({
      brandKey: key,
      name,
      jamo: toJamo(toCompactText(name)),
    }));
  }
);

const NAMES_BY_TEXT = new Map(
  KOREAN_NAMES.map(({ name }) => [toCompactText(name), name] as const)
);

const NAMES_BY_VARIANT = new Map(
  SEARCH_BRANDS.flatMap(({ koreanNames = [], koreanVariants = [] }) => {
    const [name] = koreanNames;

    return name ? koreanVariants.map(variant => [variant, name] as const) : [];
  })
);

const GUESSABLE_NAMES = KOREAN_NAMES.filter(({ name }) => {
  return name.length >= MIN_GUESS_LENGTH && HANGUL_ONLY_PATTERN.test(name);
});

// 맨 앞의 낱말들을 긴 것부터.
const getLeadingTexts = (text: string): readonly LeadingText[] => {
  const words = Array.from(text.matchAll(WORD_PATTERN)).slice(
    0,
    MAX_JOINED_WORDS
  );

  return words
    .map((word, index) => ({
      compact: toCompactText(
        words
          .slice(0, index + 1)
          .map(([value]) => value)
          .join('')
      ),
      rest: text
        .slice(word.index + word[0].length)
        .replace(LEADING_MARKS_PATTERN, '')
        .trim(),
    }))
    .reverse();
};

// 한 글자를 넣거나 빼거나 바꾸면 같아지는지.
const isOneEditApart = (left: string, right: string): boolean => {
  const [short, long] =
    left.length <= right.length ? [left, right] : [right, left];

  if (long.length - short.length > 1 || short === long) {
    return false;
  }

  let index = 0;

  while (index < short.length && short[index] === long[index]) {
    index += 1;
  }

  return short.length === long.length
    ? short.slice(index + 1) === long.slice(index + 1)
    : short.slice(index) === long.slice(index + 1);
};

const guessName = (
  leadingTexts: readonly LeadingText[]
): KoreanBrandNameMatch | null => {
  const guesses = leadingTexts
    .filter(({ compact }) => {
      return HANGUL_ONLY_PATTERN.test(compact) && !OTHER_WORDS.has(compact);
    })
    .flatMap(({ compact, rest }) => {
      const jamo = toJamo(compact);

      return GUESSABLE_NAMES.filter(name => {
        return isOneEditApart(jamo, name.jamo);
      }).map(({ brandKey, name }) => ({ brandKey, name, rest }));
    });

  if (new Set(guesses.map(({ brandKey }) => brandKey)).size !== 1) {
    return null;
  }

  const [{ name, rest }] = guesses;

  return { name, rest, isCorrected: true };
};

/**
 * 글 맨 앞의 한글 브랜드를 찾는다(SR-16·GE-11). 다르게 적은 이름은 바른 표기로 고쳐 준다.
 *
 * 띄어 쓴 이름은 잇지만 붙여 쓴 말(`니모텐서`)은 나누지 않는다. 낱자가 있으면 치는 도중이라 고치지 않는다.
 */
export const findKoreanBrandName = (
  text: string
): KoreanBrandNameMatch | null => {
  const normalized = text.normalize('NFC');
  const leadingTexts = getLeadingTexts(normalized);

  for (const { compact, rest } of leadingTexts) {
    const name = HANGUL_PATTERN.test(compact)
      ? NAMES_BY_TEXT.get(compact)
      : undefined;

    if (name) {
      return { name, rest, isCorrected: false };
    }
  }

  if (LOOSE_JAMO_PATTERN.test(normalized)) {
    return null;
  }

  for (const { compact, rest } of leadingTexts) {
    const name = NAMES_BY_VARIANT.get(compact);

    if (name) {
      return { name, rest, isCorrected: true };
    }
  }

  return guessName(leadingTexts);
};
