const CLOSING_BRACKETS: Record<string, string> = {
  '(': ')',
  '[': ']',
  '【': '】',
};

const END_SEPARATORS = ' ,、;:=/|~≈-–—_·×✕✖*。';
const START_SEPARATORS = ' ,、;:=/|~≈–—_·。';

const FULL_WIDTH_OFFSET = 0xfee0;

// 글자나 숫자. 이모지·구두점·선 그리기 기호는 넣지 않는다.
const LETTER_PATTERN =
  /[0-9A-Za-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u1FFF\u3040-\u30FA\u30FC-\u318C\u318E-\uD7FF\uF900-\uFAFF]/;

const DIGIT_PATTERN = /[0-9]/;

export const hasLetter = (text: string): boolean => LETTER_PATTERN.test(text);

// 숫자에 붙은 단위(`2인용`·`58L`)가 아닌 말이 있는지.
export const hasWord = (text: string): boolean => {
  return hasLetter(text.replace(/[0-9][0-9.]* ?[^0-9 ]{0,3}(?![^ ])/g, ''));
};

export const isDigit = (char: string | undefined): boolean => {
  return char !== undefined && DIGIT_PATTERN.test(char);
};

/**
 * 전각 숫자·기호는 반각으로, NBSP·줄바꿈 같은 공백은 한 칸으로 바꾼다.
 * NFKC는 `™`·`²`까지 바꿔 이름이 달라지므로 쓰지 않는다.
 */
export const normalizePastedText = (text: string): string => {
  return text
    .normalize('NFC')
    .replace(/[\u200B\u2060\uFEFF\uFE0E\uFE0F]/g, '')
    .replace(/[\uFF01-\uFF5E]/g, char =>
      String.fromCharCode(char.charCodeAt(0) - FULL_WIDTH_OFFSET)
    )
    .replace(/\u338F/g, 'kg')
    .replace(/\u3396/g, 'ml')
    .replace(/\s+/g, ' ')
    .trim();
};

const isEndSeparator = (text: string, index: number): boolean => {
  const char = text[index];

  // `하프돔 2+`의 `+`와 `Co.`의 점은 이름이다.
  return char === '+' || char === '.'
    ? index === 0 || text[index - 1] === ' '
    : END_SEPARATORS.includes(char);
};

const isStartSeparator = (text: string, index: number): boolean => {
  const char = text[index];
  const next = text[index + 1];

  // `-20도`의 부호와 `.5`의 소수점은 이름이다.
  return char === '-' || char === '+' || char === '.'
    ? !isDigit(next)
    : START_SEPARATORS.includes(char);
};

// 긴 기호 줄에서 느려지지 않게 정규식 대신 한 글자씩 본다.
const trimEndSeparators = (text: string): string => {
  let end = text.length;

  while (end > 0 && isEndSeparator(text, end - 1)) {
    end -= 1;
  }

  return text.slice(0, end);
};

const trimStartSeparators = (text: string): string => {
  let start = 0;

  while (start < text.length && isStartSeparator(text, start)) {
    start += 1;
  }

  return text.slice(start);
};

export const trimSeparators = (text: string): string => {
  return trimStartSeparators(trimEndSeparators(text));
};

/** `start`~`end`를 떼어 내고, 그 자리에 남은 구두점과 빈 괄호를 정리해 잇는다. */
export const cutText = (text: string, start: number, end: number): string => {
  let before = trimEndSeparators(text.slice(0, start));
  let after = trimStartSeparators(text.slice(end));

  while (before && after && CLOSING_BRACKETS[before.slice(-1)] === after[0]) {
    before = trimEndSeparators(before.slice(0, -1));
    after = trimStartSeparators(after.slice(1));
  }

  const isBracketEdge =
    before.slice(-1) in CLOSING_BRACKETS ||
    Object.values(CLOSING_BRACKETS).includes(after[0]);

  return before && after && !isBracketEdge
    ? `${before} ${after}`
    : before + after;
};
