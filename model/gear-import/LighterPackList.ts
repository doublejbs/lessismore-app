import {
  isMultipleQuantity,
  MAX_GEAR_QUANTITY,
} from '@/model/gear-quantity/GearQuantities';
import { parseCsv } from './CsvParser';
import { guessGearCategory } from './GearImportCategory';
import { GearImportItem } from './GearImportItem';

const GRAMS_PER_UNIT: Record<string, number> = {
  gram: 1,
  kilogram: 1000,
  ounce: 28.3495,
  pound: 453.592,
};

const DEFAULT_LIST_NAME = 'LighterPack';

// 장비 메모 상한(GE-9).
const MAX_MEMO_LENGTH = 1000;

// 공백·기호가 아닌 글자가 하나라도 있는지. ASCII 밖의 문자(일본어 등)는 글자로 본다.
const LETTER_PATTERN = /[0-9A-Za-z\u00C0-\uFFFF]/;

const toQuantity = (value: string): number => {
  const quantity = value === '' ? 1 : Number(value);

  if (!Number.isFinite(quantity)) {
    return 1;
  }

  return Math.max(quantity, 0);
};

// 무게를 g로 바꾼다. 못 읽는 값·모르는 단위·음수는 0g(GE-10).
const toGrams = (value: string, unit: string): number => {
  const grams = Number(value) * (GRAMS_PER_UNIT[unit.toLowerCase()] ?? 0);

  return Number.isFinite(grams) ? Math.max(grams, 0) : 0;
};

// 정수로 반올림한다. 수량을 곱할 무게는 오차가 커지지 않게 소수 둘째 자리까지 남긴다(GQ-6).
const roundWeight = (grams: number, quantity: number): number => {
  return isMultipleQuantity(quantity)
    ? Math.round(grams * 100) / 100
    : Math.round(grams);
};

/**
 * LighterPack CSV를 항목으로 바꾼다(GE-10). 열은 순서가 아니라 헤더 이름으로 찾고,
 * 이름이 빈 행은 건너뛴다. 헤더가 없으면 빈 배열이다.
 */
export const parseLighterPackItems = (csv: string): GearImportItem[] => {
  const [header = [], ...rows] = parseCsv(csv);
  const columns = header.map(name => name.trim().toLowerCase());

  if (!columns.includes('item name')) {
    return [];
  }

  return rows.flatMap((row, index) => {
    const read = (column: string) => {
      return (row[columns.indexOf(column)] ?? '').trim();
    };
    const name = read('item name');

    if (!name) {
      return [];
    }

    const sourceCategory = read('category');
    const description = read('desc');
    const quantity = toQuantity(read('qty'));
    // 수량 0은 무게를 0으로 만들지 않는다 — 고르면 한 개를 가져온다.
    const count = quantity === 0 ? 1 : quantity;
    // 여행에 저장할 수 없는 수량은 무게에 곱하고 이름에 남긴다(GQ-6).
    const isWeightMultiplied =
      !Number.isInteger(count) || count > MAX_GEAR_QUANTITY;
    const multiplier = isWeightMultiplied ? count : 1;

    return [
      {
        key: String(index),
        name: isWeightMultiplied ? `${name} ×${multiplier}` : name,
        sourceCategory,
        memo: description.slice(0, MAX_MEMO_LENGTH).trim(),
        weight: roundWeight(
          toGrams(read('weight'), read('unit')) * multiplier,
          isWeightMultiplied ? 1 : count
        ),
        quantity: isWeightMultiplied ? 1 : count,
        isWeightMultiplied,
        category: guessGearCategory(name, sourceCategory, description),
        worn: read('worn') !== '',
        consumable: read('consumable') !== '',
        selectedByDefault: quantity > 0,
      },
    ];
  });
};

/**
 * 응답 `Content-Disposition`의 파일명을 여행 이름 기본값으로 바꾼다(GE-10).
 * LighterPack은 영숫자가 아닌 글자를 `_`로 바꿔 보내므로 일본어 목록은 글자가 남지 않을 수 있다.
 */
export const parseLighterPackListName = (
  contentDisposition: string | null
): string => {
  const fileName =
    /filename\s*=\s*(?:"([^"]*)"|([^;]*))/i.exec(contentDisposition ?? '') ??
    [];
  const name = (fileName[1] ?? fileName[2] ?? '')
    .trim()
    .replace(/\.csv$/i, '')
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return LETTER_PATTERN.test(name) ? name : DEFAULT_LIST_NAME;
};
