import {
  isMultipleQuantity,
  MAX_GEAR_QUANTITY,
  MIN_GEAR_QUANTITY,
} from '@/model/gear-quantity/GearQuantities';
import {
  isGearDescription,
  isGearTypeName,
  isKnownGearName,
} from './PastedGearCategory';
import { PastedGearItem } from './PastedGearItem';
import { splitByComma } from './PastedLines';
import { findQuantityHint, readPastedQuantity } from './PastedQuantity';
import { hasLetter, hasWord, trimSeparators } from './PastedText';
import { readPastedWeight } from './PastedWeight';

// 줄 앞의 기호·이모지. `-20도 침낭`의 부호는 이름이다.
const BULLET_PATTERN =
  /^(?:-(?! ?\d{1,2} ?(?:도|°|℃)|\d{2} ?[CF](?![A-Za-z]))|[–—•·∙‣⁃※*+>|_=~ㆍ・\u2190-\u21FF\u2460-\u24FF\u2500-\u27BF\u2B00-\u2BFF\u200D]|[\uD83C-\uD83E][\uDC00-\uDFFF])+ ?/;

// `[ ]`·`[x]`·`( )`
const CHECKBOX_PATTERN = /^(?:\[ ?[xvo✓✔✅☑ㅇ]? ?\]|\( ?[xv✓✔]? ?\)) ?/i;

// `1. `·`1) `·`(1)`. `2.0 텐트`·`1.5L 물통`은 이름이 숫자로 시작한 것이다.
const NUMBERING_PATTERN =
  /^(?:#?\d{1,3}(?:\.(?!\d)|\)) ?|[([]\d{1,3}[)\]] ?|#\d{1,3} )/;

const HASH_TITLE_PATTERN = /^#+ ?/;
const BRACKET_TITLE_PATTERN = /^(?:\[([^[\]]+)\]|【([^【】]+)】)$/;

const TOTAL_DECORATION_PATTERN = /^[#[【(<* ]+/;

// 붙여 쓰거나 띄어 쓴 것을 함께 보려고 공백을 지운 글에 쓴다.
const TOTAL_PATTERN =
  /^(?:합계|총합|총계|총무게|총중량|전체무게|소계|기본무게|베이스웨이트|토탈(?:무게|중량|(?![가-힣]))|合計|総重量|総計|小計|ベースウェイト)/;
const ENGLISH_TOTAL_PATTERN =
  /^(?:(?:grand|sub)[ -]?)?totals?(?![A-Za-z])|^base weight(?![A-Za-z])/i;

// 무게를 떼고 이것만 남으면 합계 줄이다. `총 8.2kg`
const TOTAL_NAMES = ['총', '계', '전체', '計', 'sum'];

// 목록 전체의 제목으로만 쓰는 말. 영어는 낱말로 떨어져 있을 때만 본다.
const LIST_TITLE_PATTERN =
  /(?:목록|리스트|준비물|リスト|持ち物)$|(?<![a-z])(?:check ?list|(?:gear|packing) ?list)$/i;

// 장비 이름에도 쓰는 말(`구급 장비`·`Rain gear`). 앞말이 모두 여행·목록을 뜻할 때만 제목이다.
const GEAR_WORD_PATTERN = /(?:장비|装備|(?<![a-z])gear)$/i;
const TRIP_WORDS_PATTERN =
  /^(?:백패킹|캠핑|등산|산행|하이킹|트레킹|종주|여행|야영|비박|차박|나의|내|우리|동계|하계|춘계|추계|봄|여름|가을|겨울|전체|(?:my|our|the|all|hiking|backpacking|camping|trekking|trip|travel|spring|summer|fall|autumn|winter)(?![a-z])|登山|キャンプ|テント泊|ハイキング|トレッキング|縦走|旅行|私の|春|夏|秋|冬|の|\d+박 ?\d+일|\d+泊 ?\d+日|\d{4}(?!\d)[년年]?|\d{1,2}[월月]|[^\p{L}\p{N}])*$/iu;

const MAX_LIST_TITLE_LENGTH = 40;

const TRAILING_SYMBOL_PATTERN =
  /(?:[\u2190-\u21FF\u2600-\u27BF\u2B00-\u2BFF\u200D]|[\uD83C-\uD83E][\uDC00-\uDFFF]| )+$/;

// `종류: ` 뒤에 쉼표로 늘어놓은 이름 하나의 길이.
const MAX_TYPE_ITEM_LENGTH = 30;

const TYPE_NAME_PATTERN = /^([^:]{1,20}):(.+)$/;

// 표에서 칸으로 읽은 값. 칸이 없으면 undefined이고, 그때만 이름에서 찾는다.
export interface PastedLineValues {
  readonly weight?: number | null;
  readonly quantity?: number;
}

export type PastedLineItem = Pick<
  PastedGearItem,
  'name' | 'weight' | 'quantity' | 'isWeightMultiplied' | 'quantityHint'
>;

/** 줄 앞의 기호·번호·체크박스를 버린다. 번호는 한 번만 지운다. */
export const stripLineMarkers = (text: string): string => {
  let result = text.replace(/\*\*/g, '');
  let isNumbered = false;
  let length = -1;

  while (length !== result.length) {
    length = result.length;
    result = result.replace(BULLET_PATTERN, '').replace(CHECKBOX_PATTERN, '');

    if (!isNumbered && NUMBERING_PATTERN.test(result)) {
      result = result.replace(NUMBERING_PATTERN, '');
      isNumbered = true;
    }
  }

  return result.trim();
};

/** `합계`·`Total weight`처럼 장비가 아닌 합계 줄인지. */
export const isTotalLine = (text: string): boolean => {
  const label = stripLineMarkers(text).replace(TOTAL_DECORATION_PATTERN, '');

  return (
    TOTAL_PATTERN.test(label.replace(/ /g, '')) ||
    ENGLISH_TOTAL_PATTERN.test(label)
  );
};

/** 구분 제목이면 묶음 이름, 아니면 null이다. 제목에 적힌 소계 무게는 뺀다. */
export const readGroupTitle = (text: string): string | null => {
  const line = stripLineMarkers(text);
  const bracket = BRACKET_TITLE_PATTERN.exec(line);
  const isTitle =
    bracket !== null || HASH_TITLE_PATTERN.test(line) || line.endsWith(':');

  if (!isTitle) {
    return null;
  }

  const title = trimSeparators(
    bracket?.[1] ?? bracket?.[2] ?? line.replace(HASH_TITLE_PATTERN, '')
  );
  const name = trimSeparators(readPastedWeight(title)?.text ?? title);

  return hasLetter(name) ? name : null;
};

const isTripGearTitle = (title: string): boolean => {
  return (
    GEAR_WORD_PATTERN.test(title) &&
    TRIP_WORDS_PATTERN.test(title.replace(GEAR_WORD_PATTERN, ''))
  );
};

/** `백패킹 장비`·`My gear list`처럼 목록 전체의 제목으로 적은 줄인지. 첫 줄에만 쓴다. */
export const isListTitle = (text: string): boolean => {
  if (text.length > MAX_LIST_TITLE_LENGTH) {
    return false;
  }

  const title = text.replace(TRAILING_SYMBOL_PATTERN, '');
  const weight = readPastedWeight(title);

  return (
    (LIST_TITLE_PATTERN.test(title) || isTripGearTitle(title)) &&
    stripLineMarkers(title) === title &&
    weight === null &&
    readPastedQuantity(title, weight) === null
  );
};

/** `배낭: 오스프리 엑소스 58`에서 종류를 뗀다. `체어원: 890g`·`텐트: 2인용`의 앞말은 이름이다. */
export const splitTypeName = (
  text: string
): { readonly typeName: string; readonly name: string } => {
  const match = TYPE_NAME_PATTERN.exec(stripLineMarkers(text));
  const typeName = match?.[1].trim() ?? '';
  const name = match?.[2].trim() ?? '';
  const nameOnly = readPastedWeight(name)?.text ?? name;
  // `침낭: 다운, 영하 10도`에서 종류를 떼면 이름에 설명만 남는다.
  const isDescribedOnly = splitByComma(nameOnly).every(part =>
    isGearDescription(part.trim())
  );

  return isGearTypeName(typeName) && hasWord(nameOnly) && !isDescribedOnly
    ? { typeName, name }
    : { typeName: '', name: text };
};

const splitTypeList = (
  text: string
): { readonly typeName: string; readonly names: string[] } | null => {
  const match = TYPE_NAME_PATTERN.exec(stripLineMarkers(text));
  const names = splitByComma(match?.[2] ?? '')
    .map(name => name.trim())
    .filter(name => name !== '');

  if (!match || names.length < 2 || match[2].includes(':')) {
    return null;
  }

  const typeName = match[1].trim();

  return isGearTypeName(typeName) ? { typeName, names } : null;
};

const removeWeight = (name: string): string => {
  return readPastedWeight(name)?.text ?? name;
};

/** `침낭: 다운, 영하 10도`처럼 종류 뒤에 설명이 섞여 쉼표로 나누면 안 되는 줄인지. */
export const isDescribedType = (text: string): boolean => {
  const list = splitTypeList(text);

  return (
    list !== null &&
    list.names.some(name => {
      const nameOnly = removeWeight(name);

      return !hasWord(nameOnly) || isGearDescription(nameOnly);
    })
  );
};

/**
 * `의류: 양말, 자켓, 모자`를 장비마다 나눈다. 조각이 모두 장비인 줄 아는 짧은 이름일 때만 나누고,
 * 설명이 섞였거나 모르는 말이 있으면 빈 배열이다.
 */
export const splitTypeItems = (text: string): string[] => {
  const list = splitTypeList(text);

  if (!list || isDescribedType(text)) {
    return [];
  }

  const isGearList = list.names.every(name => {
    return (
      name.length <= MAX_TYPE_ITEM_LENGTH && isKnownGearName(removeWeight(name))
    );
  });

  return isGearList ? list.names : [];
};

// 정수로 반올림한다. 수량을 곱할 무게는 소수 둘째 자리까지 남긴다(GE-10).
const roundWeight = (grams: number, quantity: number): number => {
  return isMultipleQuantity(quantity)
    ? Math.round(grams * 100) / 100
    : Math.round(grams);
};

/** 장비 한 줄을 읽는다. 이름이 남지 않으면 null이다. */
export const readGearLine = (
  text: string,
  values: PastedLineValues = {}
): PastedLineItem | null => {
  const line = stripLineMarkers(text);
  const weightInName =
    values.weight === undefined ? readPastedWeight(line) : null;
  const quantityInName =
    values.quantity === undefined
      ? readPastedQuantity(line, weightInName)
      : null;
  const name = trimSeparators(
    quantityInName?.text ?? weightInName?.text ?? line
  );

  if (!hasLetter(name) || TOTAL_NAMES.includes(name.toLowerCase())) {
    return null;
  }

  const weight = values.weight ?? weightInName?.grams ?? null;
  // 0개로 적은 장비도 고르면 한 개를 가져온다(GE-10).
  const count = (values.quantity ?? quantityInName?.quantity) || 1;
  // 여행에 저장할 수 없는 수량은 무게에 곱하고 이름에 남긴다(GQ-6).
  const isWeightMultiplied =
    !Number.isInteger(count) || count > MAX_GEAR_QUANTITY;
  const quantity = isWeightMultiplied ? MIN_GEAR_QUANTITY : count;
  const multiplier = isWeightMultiplied ? count : 1;
  const hasQuantity = values.quantity !== undefined || quantityInName !== null;

  return {
    name: isWeightMultiplied ? `${name} ×${multiplier}` : name,
    weight: weight === null ? null : roundWeight(weight * multiplier, quantity),
    quantity,
    isWeightMultiplied,
    quantityHint: hasQuantity ? null : findQuantityHint(name),
  };
};
