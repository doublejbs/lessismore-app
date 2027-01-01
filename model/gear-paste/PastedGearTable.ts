import { PastedColumnType } from './PastedColumnType';
import {
  isTotalLine,
  PastedLineItem,
  readGearLine,
  readGroupTitle,
} from './PastedGearLine';
import { parseQuantityCell } from './PastedQuantity';
import { hasLetter } from './PastedText';
import {
  parseBareNumber,
  readPastedWeight,
  toGramsPerUnit,
} from './PastedWeight';

// 공백·점·밑줄을 지우고 소문자로 바꾼 제목.
const COLUMN_TITLES: Record<PastedColumnType, readonly string[]> = {
  [PastedColumnType.ProductName]:
    '이름,제품,제품명,제품이름,상품명,모델,모델명,name,itemname,gearname,product,productname,model,modelname,名前,名称,商品名,製品名,製品,モデル,モデル名'.split(
      ','
    ),
  [PastedColumnType.Name]:
    '장비,장비명,장비이름,품목,품명,물품,물건,아이템,항목,준비물,item,items,gear,equipment,装備,装備名,品名,品目,ギア,ギア名,アイテム,道具,持ち物'.split(
      ','
    ),
  [PastedColumnType.Weight]:
    '무게,중량,개당무게,단위무게,개별무게,weight,wt,unitweight,itemweight,重量,重さ,単体重量'.split(
      ','
    ),
  [PastedColumnType.Unit]: ['단위', 'unit', 'units', '単位'],
  [PastedColumnType.Quantity]:
    '수량,개수,갯수,qty,quantity,count,pcs,ea,数量,個数,数'.split(','),
  [PastedColumnType.Brand]:
    '브랜드,브랜드명,제조사,메이커,회사,brand,maker,manufacturer,company,ブランド,ブランド名,メーカー'.split(
      ','
    ),
  [PastedColumnType.Group]:
    '분류,카테고리,구분,종류,category,type,group,カテゴリ,カテゴリー,分類,種類,区分'.split(
      ','
    ),
};

const COLUMN_TYPES = new Map(
  Object.values(PastedColumnType).flatMap(type =>
    COLUMN_TITLES[type].map((title): [string, PastedColumnType] => [
      title,
      type,
    ])
  )
);

// `무게(g)`·`무게 [g]`. 칸 하나가 길어도 느려지지 않게 짧은 칸에만 쓴다.
const TITLE_UNIT_PATTERN = /^([^([]*)[([]([^)\]]*)[)\]]$/;
const MAX_TITLE_LENGTH = 30;

interface PastedColumn {
  readonly index: number;
  readonly type: PastedColumnType;
  // 무게 칸 제목에 적힌 단위의 g. 없으면 null.
  readonly gramsPerUnit: number | null;
  // 제목이 한국어·일본어인지. 영어 제목은 온스일 수 있어 단위를 짐작하지 않는다.
  readonly isAsianTitle: boolean;
}

export type PastedTableHeader = readonly PastedColumn[];

export interface PastedTableRow {
  // 이 행부터의 묶음 이름. 바뀌지 않으면 null.
  readonly group: string | null;
  readonly item: (PastedLineItem & { readonly brand: string }) | null;
}

const readColumn = (title: string, index: number): PastedColumn | null => {
  if (title.length > MAX_TITLE_LENGTH) {
    return null;
  }

  const ownUnit = toGramsPerUnit(title);

  // 단위만 적은 제목(`g`)도 무게 칸이다.
  if (ownUnit !== null) {
    return {
      index,
      type: PastedColumnType.Weight,
      gramsPerUnit: ownUnit,
      isAsianTitle: false,
    };
  }

  const bracket = TITLE_UNIT_PATTERN.exec(title);
  const lastSpace = title.lastIndexOf(' ');
  const suffixUnit =
    lastSpace > 0 ? toGramsPerUnit(title.slice(lastSpace)) : null;
  const label =
    bracket?.[1] ?? (suffixUnit === null ? title : title.slice(0, lastSpace));
  const type = COLUMN_TYPES.get(label.toLowerCase().replace(/[ ._]/g, ''));

  if (!type) {
    return null;
  }

  // `무게(개당, g)`처럼 다른 말이 함께 있을 수 있다.
  const bracketUnit = (bracket?.[2] ?? '')
    .split(/[ ,/]/)
    .map(toGramsPerUnit)
    .find(unit => unit !== null);

  return {
    index,
    type,
    gramsPerUnit: bracketUnit ?? suffixUnit,
    isAsianTitle: !/[a-z]/i.test(label),
  };
};

const isNameColumn = ({ type }: PastedColumn): boolean => {
  return (
    type === PastedColumnType.ProductName || type === PastedColumnType.Name
  );
};

/** 제목 줄이면 칸 목록, 아니면 null이다. `isFirstRow`는 표의 첫 줄인지다. */
export const readTableHeader = (
  cells: readonly string[],
  isFirstRow: boolean
): PastedTableHeader | null => {
  const columns = cells.flatMap((cell, index) => {
    const column = readColumn(cell, index);

    return column ? [column] : [];
  });

  if (columns.some(isNameColumn)) {
    const isTitleOnly = !cells.some(cell => /\d/.test(cell));

    return columns.length > 1 || (isFirstRow && isTitleOnly) ? columns : null;
  }

  // 이름 칸의 제목을 비웠거나 다른 말로 적은 표. 무게 칸이 있을 때만 제목 줄로 본다.
  if (
    !isFirstRow ||
    !columns.some(({ type }) => type === PastedColumnType.Weight)
  ) {
    return null;
  }

  const known = new Set(columns.map(({ index }) => index));
  const unknownIndex = cells.findIndex((_, index) => !known.has(index));
  const nameIndex =
    unknownIndex >= 0
      ? unknownIndex
      : columns.find(({ type }) => type === PastedColumnType.Group)?.index;

  if (nameIndex === undefined) {
    return null;
  }

  return [
    ...columns.filter(({ index }) => index !== nameIndex),
    {
      index: nameIndex,
      type: PastedColumnType.Name,
      gramsPerUnit: null,
      isAsianTitle: false,
    },
  ];
};

/** 제목 줄이 있는 표의 한 행을 읽는다. */
export const readTableRow = (
  cells: readonly string[],
  header: PastedTableHeader
): PastedTableRow => {
  const filled = cells.filter(cell => cell !== '');
  const hasColumn = (type: PastedColumnType) => {
    return header.some(column => column.type === type);
  };
  const read = (type: PastedColumnType) => {
    return (
      header
        .filter(column => column.type === type)
        .map(({ index }) => cells[index] ?? '')
        .find(cell => cell !== '') ?? ''
    );
  };
  const name =
    read(PastedColumnType.ProductName) || read(PastedColumnType.Name);

  if (filled.length === 0 || isTotalLine(filled[0]) || isTotalLine(name)) {
    return { group: null, item: null };
  }

  const title = filled.length === 1 ? readGroupTitle(filled[0]) : null;

  if (title !== null) {
    return { group: title, item: null };
  }

  const cellUnit = toGramsPerUnit(read(PastedColumnType.Unit));
  const weight = header
    .filter(({ type }) => type === PastedColumnType.Weight)
    .map(({ index, gramsPerUnit }) => {
      const cell = cells[index] ?? '';
      const unit = cellUnit ?? gramsPerUnit;
      const value = parseBareNumber(cell);

      return value !== null && unit !== null
        ? value * unit
        : (readPastedWeight(cell)?.grams ?? null);
    })
    .find(grams => grams !== null);
  const quantity = parseQuantityCell(read(PastedColumnType.Quantity));
  const group = read(PastedColumnType.Group);
  const item = readGearLine(name, {
    // 무게 칸이 있으면 이름의 `400g`은 충전량일 수 있어 이름에 둔다.
    ...(hasColumn(PastedColumnType.Weight) ? { weight: weight ?? null } : {}),
    ...(quantity === null ? {} : { quantity }),
  });

  return {
    // 병합한 칸은 첫 행에만 값이 있으므로 비어 있으면 앞 묶음을 잇는다.
    group: hasLetter(group) ? group : null,
    item: item ? { ...item, brand: read(PastedColumnType.Brand) } : null,
  };
};

/**
 * 단위가 어디에도 없는 한국어·일본어 무게 칸은 숫자가 모두 정수면 g으로 본다(GE-12).
 * `rows`는 이 제목에 딸린 행이다. 소수가 있으면 kg일 수 있어 그대로 둔다.
 */
export const assumeGramColumns = (
  header: PastedTableHeader,
  rows: readonly (readonly string[])[]
): PastedTableHeader => {
  const weightColumns = header.filter(
    ({ type }) => type === PastedColumnType.Weight
  );
  const unitColumns = header.filter(
    ({ type }) => type === PastedColumnType.Unit
  );

  if (
    weightColumns.length === 0 ||
    weightColumns.some(({ gramsPerUnit }) => gramsPerUnit !== null)
  ) {
    return header;
  }

  // 합계 행은 `8.2kg`처럼 따로 적는 일이 많아 장비 행만 본다.
  const gearRows = rows.filter(row => readTableRow(row, header).item !== null);
  const hasUnitCell = unitColumns.some(({ index }) =>
    gearRows.some(row => (row[index] ?? '') !== '')
  );

  if (hasUnitCell) {
    return header;
  }

  return header.map(column => {
    const isGramColumn =
      column.type === PastedColumnType.Weight &&
      column.isAsianTitle &&
      gearRows
        .map(row => row[column.index] ?? '')
        .filter(cell => /\d/.test(cell))
        .every(cell => !cell.includes('.') && parseBareNumber(cell) !== null);

    return isGramColumn ? { ...column, gramsPerUnit: 1 } : column;
  });
};
