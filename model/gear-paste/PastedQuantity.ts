import {
  MAX_GEAR_QUANTITY,
  MIN_GEAR_QUANTITY,
} from '@/model/gear-quantity/GearQuantities';
import { PastedQuantityHint } from './PastedGearItem';
import { cutText, hasLetter, isDigit } from './PastedText';
import { PastedWeight } from './PastedWeight';

const NUMBER_SOURCE = '\\d{1,5}(?:\\.\\d{1,2})?';

// 뒤에 글자가 이어지면(`100개입`·`6本指`·`×3m`) 수량이 아니다.
const END_SOURCE =
  '(?![0-9A-Za-z\\u3040-\\u30FF\\u3400-\\u9FFF\\uAC00-\\uD7A3]|\\.\\d)';

// `2개`·`2 pcs`·`x2개`
const COUNTED_PATTERN = new RegExp(
  `([x×✕✖*] ?)?(${NUMBER_SOURCE}) ?(?:개|ea|pcs?|pieces?|個|本)${END_SOURCE}`,
  'gi'
);

// `×2`·`*2`
const TIMES_PATTERN = new RegExp(
  `[×✕✖*]( ?)(${NUMBER_SOURCE})${END_SOURCE}`,
  'g'
);

// `2× 펙`
const LEADING_TIMES_PATTERN = new RegExp(
  `^(${NUMBER_SOURCE}) ?[×✕✖*](?! ?\\d)`
);

// `x2` — 제품 이름일 수 있다.
const LETTER_TIMES_PATTERN = new RegExp(`x( ?)(\\d{1,2})${END_SOURCE}`, 'gi');

// `2x 펙`
const LEADING_LETTER_TIMES_PATTERN = /^(\d{1,2}) ?x (?!\d)/i;

// 무게 바로 앞뒤의 곱하기는 `x`라도 이름이 아니다. `14g x2`, `2 x 14g`
const AFTER_WEIGHT_PATTERN = new RegExp(
  `^[ ),]{0,3}[x×✕✖*] ?(${NUMBER_SOURCE})${END_SOURCE}`,
  'i'
);
const BEFORE_WEIGHT_PATTERN = new RegExp(
  `(?:^|[^0-9A-Za-z.,])(${NUMBER_SOURCE}) ?[x×✕✖*]?$`,
  'i'
);

const CELL_PATTERN = new RegExp(
  `^[x×✕✖*]? ?(${NUMBER_SOURCE}) ?(?:개|ea|pcs?|pieces?|個|本|[x×✕✖*])?$`,
  'i'
);

interface PastedQuantity {
  readonly quantity: number;
  // 수량을 뺀 글.
  readonly text: string;
}

const isPartOfNumber = (text: string, start: number): boolean => {
  const previous = text[start - 1] ?? '';

  return (
    isDigit(previous) || (/[.,~/–-]/.test(previous) && isDigit(text[start - 2]))
  );
};

/** 괄호 안에 다른 말이 있으면(`(폴 2개 포함)`) 장비의 수량이 아니다. */
const isExplanation = (text: string, start: number, end: number): boolean => {
  const opening = text.lastIndexOf('(', start);

  if (opening < 0 || text.slice(opening, start).includes(')')) {
    return false;
  }

  const closing = text.indexOf(')', end);
  const rest = closing < 0 ? text.slice(end) : text.slice(end, closing);

  return hasLetter(text.slice(opening, start)) || hasLetter(rest);
};

/** `3×3 타프`·`3m × 3`처럼 치수의 곱하기인지. `엑소스 58 ×2`는 수량이다. */
const isDimension = (
  text: string,
  start: number,
  end: number,
  hasSpaceAfter: boolean
): boolean => {
  const before = text.slice(Math.max(start - 4, 0), start);

  if (!/\d ?(?:mm?|cm|in|ft|["'])? ?$/i.test(before)) {
    return false;
  }

  return !before.endsWith(' ') || hasSpaceAfter || end < text.length;
};

const findCounted = (text: string): PastedQuantity | null => {
  const match = Array.from(text.matchAll(COUNTED_PATTERN))
    .filter(({ index, 0: matched, 1: times = '' }) => {
      return (
        !isPartOfNumber(text, index + times.length) &&
        !isExplanation(text, index, index + matched.length)
      );
    })
    .pop();

  if (!match) {
    return null;
  }

  const times = match[1] ?? '';
  // `Flex 2개`의 x는 이름이다.
  const isTimesInName =
    times.toLowerCase().startsWith('x') &&
    /[0-9A-Za-z]/.test(text[match.index - 1] ?? '');
  const start = match.index + (isTimesInName ? times.length : 0);

  return {
    quantity: Number(match[2]),
    text: cutText(text, start, match.index + match[0].length),
  };
};

const findTimes = (text: string): PastedQuantity | null => {
  const leading = LEADING_TIMES_PATTERN.exec(text);

  if (leading) {
    return {
      quantity: Number(leading[1]),
      text: cutText(text, 0, leading[0].length),
    };
  }

  const match = Array.from(text.matchAll(TIMES_PATTERN))
    .filter(({ index, 0: matched, 1: space }) => {
      const end = index + matched.length;

      return (
        !isDimension(text, index, end, space !== '') &&
        !isExplanation(text, index, end)
      );
    })
    .pop();

  return match
    ? {
        quantity: Number(match[2]),
        text: cutText(text, match.index, match.index + match[0].length),
      }
    : null;
};

const findNextToWeight = (weight: PastedWeight): PastedQuantity | null => {
  const { before, after } = weight;
  const afterMatch = AFTER_WEIGHT_PATTERN.exec(after);

  if (afterMatch) {
    // 무게를 감싼 닫는 괄호는 남겨 여는 괄호와 함께 지운다.
    const closing = afterMatch[0].includes(')') ? ')' : '';
    const text = before + closing + after.slice(afterMatch[0].length);

    return {
      quantity: Number(afterMatch[1]),
      text: cutText(text, before.length, before.length),
    };
  }

  return null;
};

/** 무게 앞의 `2 x`. 곱하기 기호는 무게를 떼며 지워질 수 있어 원래 글에서 확인한다. */
const findBeforeWeight = (
  source: string,
  weight: PastedWeight
): PastedQuantity | null => {
  const { before, after } = weight;
  const match = BEFORE_WEIGHT_PATTERN.exec(before);

  if (!match) {
    return null;
  }

  const numberEnd = match.index + match[0].search(/\d/) + match[1].length;
  const hasTimes = /^ ?[x×✕✖*]/i.test(source.slice(numberEnd));

  if (!hasTimes) {
    return null;
  }

  const start = match.index + match[0].search(/\d/);
  const text = before.slice(0, start) + after;

  return { quantity: Number(match[1]), text: cutText(text, start, start) };
};

/**
 * 수량이 분명한 표기를 읽는다. `source`는 무게를 떼기 전의 글이다. 없으면 null이다(GE-12).
 */
export const readPastedQuantity = (
  source: string,
  weight: PastedWeight | null
): PastedQuantity | null => {
  const text = weight?.text ?? source;

  return (
    findCounted(text) ??
    (weight
      ? (findNextToWeight(weight) ?? findBeforeWeight(source, weight))
      : null) ??
    findTimes(text)
  );
};

/** 표의 수량 칸을 읽는다. 읽을 수 없으면 null이다. */
export const parseQuantityCell = (value: string): number | null => {
  const match = CELL_PATTERN.exec(value);

  return match ? Number(match[1]) : null;
};

const toHint = (
  text: string,
  start: number,
  end: number,
  quantity: number
): PastedQuantityHint | null => {
  const name = cutText(text, start, end);
  const isValid =
    hasLetter(name) &&
    quantity >= MIN_GEAR_QUANTITY &&
    quantity <= MAX_GEAR_QUANTITY;

  return isValid ? { name, quantity } : null;
};

/** 이름에 남긴 `x2`·`2x`를 수량으로 볼 때의 값. 없으면 null이다(GE-12). */
export const findQuantityHint = (name: string): PastedQuantityHint | null => {
  const leading = LEADING_LETTER_TIMES_PATTERN.exec(name);

  if (leading) {
    return toHint(name, 0, leading[0].length, Number(leading[1]));
  }

  const match = Array.from(name.matchAll(LETTER_TIMES_PATTERN))
    .filter(({ index, 0: matched, 1: space }) => {
      const end = index + matched.length;

      return (
        !/[0-9A-Za-z_.-]/.test(name[index - 1] ?? '') &&
        !isDimension(name, index, end, space !== '') &&
        !isExplanation(name, index, end)
      );
    })
    .pop();

  return match
    ? toHint(name, match.index, match.index + match[0].length, Number(match[2]))
    : null;
};
