/**
 * 그램 ↔ 파운드·온스 환산과 표기(WU-3·WU-5). 단위 설정을 모르는 순수 함수만 둔다.
 *
 * 반올림은 온스(장비는 0.1온스)로 **한 번만** 하고 그 정수를 파운드로 나눈다 —
 * 파운드를 먼저 떼고 남은 온스를 반올림하면 `15 lb 16 oz`가 나온다.
 */

const GRAMS_PER_POUND = 453.59237;
const OUNCES_PER_POUND = 16;
const GRAMS_PER_OUNCE = GRAMS_PER_POUND / OUNCES_PER_POUND;
const TENTHS_PER_OUNCE = 10;

const POUND_UNIT = 'lb';
const OUNCE_UNIT = 'oz';

// `unitsPerOunce`는 반올림 자릿수다 — 1이면 정수 온스, 10이면 0.1온스.
const formatPoundsAndOunces = (
  grams: number,
  unitsPerOunce: number
): string => {
  if (!Number.isFinite(grams) || grams === 0) {
    return `0 ${OUNCE_UNIT}`;
  }

  if (grams < 0) {
    return `-${formatPoundsAndOunces(-grams, unitsPerOunce)}`;
  }

  const units = Math.round((grams / GRAMS_PER_OUNCE) * unitsPerOunce);

  if (units === 0) {
    return `<${1 / unitsPerOunce} ${OUNCE_UNIT}`;
  }

  const unitsPerPound = OUNCES_PER_POUND * unitsPerOunce;
  const pounds = Math.floor(units / unitsPerPound);
  const ounces = (units % unitsPerPound) / unitsPerOunce;

  return [
    pounds > 0 ? `${pounds} ${POUND_UNIT}` : '',
    ounces > 0 ? `${ounces} ${OUNCE_UNIT}` : '',
  ]
    .filter(Boolean)
    .join(' ');
};

/** 배낭·여행 합계 → `9 lb 12 oz`. 온스는 정수다. */
export const formatImperialTotalWeight = (grams: number): string => {
  return formatPoundsAndOunces(grams, 1);
};

/** 장비 하나 → `15.9 oz` / `2 lb 10.3 oz`. 온스는 소수 첫째 자리까지다. */
export const formatImperialGearWeight = (grams: number): string => {
  return formatPoundsAndOunces(grams, TENTHS_PER_OUNCE);
};

/** 무게 조건의 기준값 → `11 lb`. 어림값이라 온스를 버린다(WU-6). */
export const formatImperialWeightLimit = (grams: number): string => {
  return `${Math.round(grams / GRAMS_PER_POUND)} ${POUND_UNIT}`;
};

/**
 * 저장된 그램 → 무게 칸에 처음 보여줄 온스(`42.3`).
 * 0은 무게를 적지 않은 장비의 저장값이라 빈 칸으로 보여준다. 숫자가 아니어도 빈 문자열이다.
 */
export const toOunceInputText = (grams: number | string): string => {
  const value = Number(grams);

  if (value === 0 || !Number.isFinite(value)) {
    return '';
  }

  return String(
    Math.round((value / GRAMS_PER_OUNCE) * TENTHS_PER_OUNCE) / TENTHS_PER_OUNCE
  );
};

const OUNCE_INPUT_PATTERN = /^\d*[.,]?\d*$/;
const OUNCE_SUFFIX_PATTERN = /\s*oz$/i;
const POUND_INPUT_PATTERN =
  /^(\d+(?:[.,]\d+)?)\s*lbs?(?:\s*(\d+(?:[.,]\d+)?)\s*oz)?$/i;

// 소수점이 쉼표인 지역의 키패드도 받는다.
const parseDecimal = (text: string): number => {
  return parseFloat(text.replace(',', '.'));
};

/**
 * 무게 칸에 들어온 글자 → 칸에 보여줄 온스 글자. 받을 수 없는 글자면 null(변경을 무시한다).
 * 붙여넣은 `3.5 oz`는 단위를 떼고, `2 lb 3 oz`·`2 lb`는 온스 합계(`35`·`32`)로 바꾼다.
 */
export const normalizeOunceInput = (text: string): string | null => {
  const trimmedText = text.trim();
  const poundMatch = POUND_INPUT_PATTERN.exec(trimmedText);

  if (poundMatch) {
    const [, pounds, ounces = '0'] = poundMatch;
    const total =
      parseDecimal(pounds) * OUNCES_PER_POUND + parseDecimal(ounces);

    // 부동소수점 꼬리(`35.300000000000004`)가 칸에 보이지 않게 한다.
    return String(Number(total.toFixed(2)));
  }

  const ounceText = trimmedText.replace(OUNCE_SUFFIX_PATTERN, '');

  return OUNCE_INPUT_PATTERN.test(ounceText) ? ounceText : null;
};

/** 무게 칸에 친 온스 → 저장할 정수 그램. 아직 숫자가 아니면(`.`) 빈 문자열. */
export const toGramsFromOunceInput = (text: string): string => {
  const ounces = parseDecimal(text);

  if (!Number.isFinite(ounces)) {
    return '';
  }

  return String(Math.round(ounces * GRAMS_PER_OUNCE));
};
