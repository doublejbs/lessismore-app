import { cutText, isDigit, trimSeparators } from './PastedText';

const GRAMS_PER_KILOGRAM = 1000;
const GRAMS_PER_OUNCE = 28.3495;
const GRAMS_PER_POUND = 453.592;

// 자릿수를 제한해 숫자만 이어진 긴 글에서도 느려지지 않게 한다.
const NUMBER_SOURCE =
  '(?:\\d{1,3}(?:,\\d{3}){1,2}|\\d{1,7})(?:\\.\\d{1,4})?|\\.\\d{1,4}';

// `킬로미터`·`キロメートル`, `gsm`·`g/m²`는 무게가 아니다. `14gx2`처럼 수량이 붙은 것은 받는다.
const UNIT_SOURCE = [
  '킬로그램|킬로그람|킬로(?![가-힣])|キログラム|キロ(?![ァ-ヶー])',
  '그램|그람|グラム|온스|オンス|파운드|ポンド',
  '(?:kilograms?|kilos?|kgs?|grams?|gr|g|ounces?|oz|pounds?|lbs?)' +
    '(?![A-WYZa-wyz]|x(?! ?\\d)|\\/(?:m[2²^]|㎡))',
].join('|');

// `300~400g`는 큰 쪽을 읽고 앞 숫자도 함께 뗀다.
const WEIGHT_PATTERN = new RegExp(
  `(?:\\d{1,7}(?:\\.\\d{1,4})? ?~ ?)?(${NUMBER_SOURCE}) ?(${UNIT_SOURCE})`,
  'gi'
);
const BARE_NUMBER_PATTERN = new RegExp(`^(?:${NUMBER_SOURCE})$`);
const UNIT_PATTERN = new RegExp(`^(?:${UNIT_SOURCE})$`, 'i');

// 통신 세대(`5G 라우터`).
const MOBILE_NETWORK_PATTERN = /^[2-6] ?G$/;

// 무게 바로 앞에 적은 말.
const WEIGHT_LABEL_PATTERN =
  /(?:^|[\s(,])(?:무게|중량|약|weight|wt|approx\.?|about|重量|重さ|約)$/i;

// 앞 글자까지 넣은 `WEIGHT_LABEL_PATTERN`의 최대 길이보다 길다.
const MAX_LABEL_LENGTH = 12;

// 같은 무게를 두 단위로 적은 `890g (31.4oz)`의 사이 글자와 허용 오차.
const SAME_WEIGHT_GAP_PATTERN = /^[ ,/(=|~≈:-]{0,4}$/;
const SAME_WEIGHT_TOLERANCE = 0.05;

const COMPOUND_GAP_PATTERN = /^\.?,? ?$/;

interface WeightMatch {
  readonly start: number;
  readonly end: number;
  readonly grams: number;
  // 단위 하나의 무게(g).
  readonly unitGrams: number;
}

export interface PastedWeight {
  readonly grams: number;
  // 무게를 뺀 글을 무게 자리에서 나눈 것.
  readonly text: string;
  readonly before: string;
  readonly after: string;
}

/** 무게 단위 하나의 g. 무게 단위가 아니면 null이다. */
export const toGramsPerUnit = (value: string): number | null => {
  const unit = value.trim().toLowerCase();

  if (!UNIT_PATTERN.test(unit)) {
    return null;
  }

  if (/^(?:k|킬로|キロ)/.test(unit)) {
    return GRAMS_PER_KILOGRAM;
  }

  if (/^(?:g|그|グ)/.test(unit)) {
    return 1;
  }

  return /^(?:o|온|オ)/.test(unit) ? GRAMS_PER_OUNCE : GRAMS_PER_POUND;
};

const toNumber = (value: string): number => Number(value.replace(/,/g, ''));

/** 숫자만 적힌 칸을 읽는다. 숫자가 아니면 null이다. */
export const parseBareNumber = (value: string): number | null => {
  return BARE_NUMBER_PATTERN.test(value) ? toNumber(value) : null;
};

const isWeightStart = (text: string, start: number): boolean => {
  const previous = text[start - 1] ?? '';

  // `EX890g`는 모델 이름, `1/2 oz`·`1.2.3g`는 읽을 수 없는 숫자다.
  if (/[0-9A-Za-z]/.test(previous)) {
    return false;
  }

  return !(/[.,/]/.test(previous) && isDigit(text[start - 2]));
};

const findWeights = (text: string): WeightMatch[] => {
  return Array.from(text.matchAll(WEIGHT_PATTERN)).flatMap(match => {
    const unitGrams = toGramsPerUnit(match[2]);

    if (
      unitGrams === null ||
      !isWeightStart(text, match.index) ||
      MOBILE_NETWORK_PATTERN.test(match[0])
    ) {
      return [];
    }

    return [
      {
        start: match.index,
        end: match.index + match[0].length,
        grams: toNumber(match[1]) * unitGrams,
        unitGrams,
      },
    ];
  });
};

/** `1lb 2oz`·`1kg 200g`처럼 큰 단위와 작은 단위로 나눠 적은 무게인지. */
const isCompoundWeight = (large: WeightMatch, small: WeightMatch): boolean => {
  const isUnitPair =
    (large.unitGrams === GRAMS_PER_POUND &&
      small.unitGrams === GRAMS_PER_OUNCE) ||
    (large.unitGrams === GRAMS_PER_KILOGRAM && small.unitGrams === 1);

  return (
    isUnitPair &&
    Number.isInteger(large.grams / large.unitGrams) &&
    small.grams < large.unitGrams
  );
};

const mergeWeights = (
  text: string,
  first: WeightMatch,
  second: WeightMatch
): WeightMatch | null => {
  const gap = text.slice(first.end, second.start);

  if (COMPOUND_GAP_PATTERN.test(gap) && isCompoundWeight(first, second)) {
    return {
      start: first.start,
      end: second.end,
      grams: first.grams + second.grams,
      unitGrams: second.unitGrams,
    };
  }

  const isSameWeight =
    SAME_WEIGHT_GAP_PATTERN.test(gap) &&
    Math.abs(first.grams - second.grams) <=
      Math.max(first.grams, second.grams) * SAME_WEIGHT_TOLERANCE;

  if (!isSameWeight) {
    return null;
  }

  // 환산하며 반올림한 값보다 g으로 적은 값이 정확하다.
  const exact = second.unitGrams === 1 ? second : first;
  const hasClosing = gap.includes('(') && text[second.end] === ')';

  return {
    ...exact,
    start: first.start,
    end: second.end + (hasClosing ? 1 : 0),
  };
};

const trimWeightLabel = (text: string): string => {
  let result = text;
  let length = -1;

  while (length !== result.length) {
    length = result.length;

    // 긴 줄을 되풀이해 훑지 않게 끝부분만 본다.
    const tailStart = Math.max(length - MAX_LABEL_LENGTH, 0);
    const label = WEIGHT_LABEL_PATTERN.exec(result.slice(tailStart));

    if (label) {
      // 괄호는 무게와 함께 비었는지 봐야 하므로 남긴다.
      const bracketLength = label[0].startsWith('(') ? 1 : 0;

      result = trimSeparators(
        result.slice(0, tailStart + label.index + bracketLength)
      );
    }
  }

  return result;
};

/**
 * 단위가 붙은 마지막 무게를 읽는다. 앞의 무게는 충전량(`400g 다운`)일 수 있어 글에 남긴다.
 * 없으면 null이다(GE-12).
 */
export const readPastedWeight = (text: string): PastedWeight | null => {
  const weights = findWeights(text);
  let last = weights.pop();

  if (!last) {
    return null;
  }

  let previous = weights.pop();

  while (previous) {
    const merged: WeightMatch | null = mergeWeights(text, previous, last);

    if (!merged) {
      break;
    }

    last = merged;
    previous = weights.pop();
  }

  const before = trimWeightLabel(cutText(text, last.start, text.length));
  const after = text.slice(last.end);

  return {
    grams: last.grams,
    text: cutText(before + after, before.length, before.length),
    before,
    after,
  };
};
