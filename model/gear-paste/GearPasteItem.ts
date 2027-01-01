import { splitGearName } from '@/model/gear/custom/GearNameSplit';
import {
  GearImportCustomName,
  GearImportItem,
} from '@/model/gear-import/GearImportItem';
import { toCompactText } from '@/model/gear-import/CatalogText';
import { guessPastedGearCategory } from './PastedGearCategory';
import { PastedGearItem, PastedQuantityHint } from './PastedGearItem';

/** 붙여 넣은 목록의 항목 하나(GE-12). `name`은 표의 브랜드 칸을 앞에 붙인 이름이다. */
export interface GearPasteItem extends GearImportItem {
  // 원본 줄. 다시 읽었을 때 같은 줄인지 가른다.
  readonly source: string;
  // 표의 브랜드 칸. 없으면 빈 문자열.
  readonly brand: string;
  // 카테고리를 짐작할 때 볼 말 — 이름 앞에 적은 종류, 없으면 묶음 이름.
  readonly categoryHint: string;
  // 적힌 무게가 없는지. 이때 `weight`는 0이다.
  readonly isWeightUnknown: boolean;
  readonly quantityHint: PastedQuantityHint | null;
}

const isBranded = (name: string, brand: string): boolean => {
  return toCompactText(name).startsWith(toCompactText(brand));
};

const toFullName = (name: string, brand: string): string => {
  return brand === '' || isBranded(name, brand) ? name : `${brand} ${name}`;
};

// 표의 브랜드는 적은 그대로 두고, 없으면 이름 앞의 아는 브랜드를 나눈다(GE-11).
const toCustomName = (name: string, brand: string): GearImportCustomName => {
  const split = splitGearName(name);

  if (brand === '') {
    return split;
  }

  return {
    company: brand,
    name: split.company !== '' && isBranded(name, brand) ? split.name : name,
  };
};

const toNameFields = (
  name: string,
  brand: string,
  group: string
): Pick<GearPasteItem, 'name' | 'customName' | 'category'> => {
  const customName = toCustomName(name, brand);

  return {
    name: toFullName(name, brand),
    customName,
    category: guessPastedGearCategory(customName.name, group),
  };
};

export const toGearPasteItem = (
  { name, brand, group, typeName, weight, ...item }: PastedGearItem,
  index: number
): GearPasteItem => {
  const categoryHint = typeName || group;

  return {
    ...toNameFields(name, brand, categoryHint),
    categoryHint,
    key: String(index),
    source: item.source,
    brand,
    sourceCategory: group,
    memo: '',
    weight: weight ?? 0,
    isWeightUnknown: weight === null,
    quantity: item.quantity,
    isWeightMultiplied: item.isWeightMultiplied,
    quantityHint: item.quantityHint,
    worn: false,
    consumable: false,
    selectedByDefault: true,
  };
};

/** 이름에 남겨 둔 `x2`를 수량으로 바꾼 항목. */
export const applyQuantityHint = (
  item: GearPasteItem,
  { name, quantity }: PastedQuantityHint
): GearPasteItem => {
  return {
    ...item,
    ...toNameFields(name, item.brand, item.categoryHint),
    quantity,
    quantityHint: null,
  };
};
