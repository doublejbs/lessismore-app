import { parseLighterPackListId } from '@/model/gear-import/LighterPackLink';
import { PastedGearItem, PastedGearList } from './PastedGearItem';
import {
  isDescribedType,
  isListTitle,
  isTotalLine,
  readGearLine,
  readGroupTitle,
  splitTypeItems,
  splitTypeName,
  stripLineMarkers,
} from './PastedGearLine';
import {
  assumeGramColumns,
  PastedTableHeader,
  readTableHeader,
  readTableRow,
} from './PastedGearTable';
import { PastedLine, splitByComma, splitPastedLines } from './PastedLines';
import { normalizePastedText } from './PastedText';

/** 붙여 넣을 수 있는 글자 수(GE-12). */
export const MAX_PASTED_LENGTH = 10000;

/** 한 번에 읽는 장비 수(GE-12). */
export const MAX_PASTED_ITEMS = 200;

// 한 줄을 여러 장비로 나누는 데 필요한 쉼표 수.
const MIN_COMMA_COUNT = 2;

const LIGHTER_PACK_HOST = 'lighterpack.com';

/** LighterPack 링크 하나만 적혀 있으면 그 링크. id만 적은 글은 장비 이름일 수 있어 받지 않는다. */
const findLighterPackLink = (text: string): string | null => {
  const link = text.trim();

  return link.toLowerCase().includes(LIGHTER_PACK_HOST) &&
    parseLighterPackListId(link) !== null
    ? link
    : null;
};

/** 글자 수 제한에 맞춘다. 잘린 줄은 이름이나 무게가 틀릴 수 있어 줄째 버린다. */
const limitLength = (text: string): string => {
  if (text.length <= MAX_PASTED_LENGTH) {
    return text;
  }

  // 제한 바로 다음 글자까지 봐야 마지막 줄이 온전한지 알 수 있다.
  const head = text.slice(0, MAX_PASTED_LENGTH + 1);
  const lineEnd = Math.max(head.lastIndexOf('\n'), head.lastIndexOf('\r'));

  if (lineEnd > 0 && head.slice(0, lineEnd).trim() !== '') {
    return head.slice(0, lineEnd);
  }

  const commaEnd = Math.max(...Array.from(',，、', c => head.lastIndexOf(c)));

  return head.slice(0, commaEnd > 0 ? commaEnd : MAX_PASTED_LENGTH);
};

/** 줄이 하나뿐이고 쉼표가 둘 이상이면 쉼표로 나눈다. */
const splitSingleLine = (lines: readonly PastedLine[]): PastedLine[] => {
  const filled = lines.filter(({ source }) => source.trim() !== '');
  const [line] = filled;

  if (filled.length !== 1 || line.cells.length > 1) {
    return filled;
  }

  const text = normalizePastedText(line.cells[0]);

  // `침낭: 다운, 영하 10도, 구스`는 한 장비이고, `의류: 양말, 자켓, 모자`는 줄을 읽을 때 나눈다.
  if (isDescribedType(text) || splitTypeItems(text).length > 0) {
    return filled;
  }

  const parts = splitByComma(line.cells[0]);

  if (parts.length <= MIN_COMMA_COUNT) {
    return filled;
  }

  return parts.map(part => ({
    lineIndex: line.lineIndex,
    source: part.trim(),
    cells: [part],
  }));
};

/** `start`부터 다음 제목 줄 앞까지, 표에 속한 행의 칸. */
const collectTableRows = (
  rows: readonly (readonly string[])[],
  start: number
): (readonly string[])[] => {
  const tableRows: (readonly string[])[] = [];

  for (let index = start; index < rows.length; index += 1) {
    const cells = rows[index];

    if (cells.length > 1) {
      if (readTableHeader(cells, false)) {
        break;
      }

      tableRows.push(cells);
    }
  }

  return tableRows;
};

const readItems = (lines: readonly PastedLine[]): PastedGearItem[] => {
  const items: PastedGearItem[] = [];
  const rows = lines.map(({ cells }) => cells.map(normalizePastedText));
  let header: PastedTableHeader | null = null;
  let isFirstRow = true;
  let group = '';
  // 쉼표로 나눈 조각은 줄 번호가 모두 같다. 조각에는 목록 제목이 없다.
  let canBeListTitle = lines[0]?.lineIndex !== lines[1]?.lineIndex;
  // 첫 줄에 적은 목록 제목. 뒤에 장비가 없으면 장비로 되돌린다.
  let listTitle: PastedGearItem | null = null;

  for (const [index, { lineIndex, source }] of lines.entries()) {
    const cells = rows[index];

    if (cells.length > 1) {
      const nextHeader = readTableHeader(cells, isFirstRow);

      // 표 위에 제목 한 칸만 적은 행은 첫 줄로 세지 않는다.
      isFirstRow = isFirstRow && cells.filter(cell => cell !== '').length <= 1;

      if (nextHeader) {
        canBeListTitle = false;
        header = assumeGramColumns(
          nextHeader,
          collectTableRows(rows, index + 1)
        );

        continue;
      }

      if (header) {
        const row = readTableRow(cells, header);

        group = row.group ?? group;

        if (row.item) {
          items.push({ lineIndex, source, group, typeName: '', ...row.item });
        }

        continue;
      }
    }

    const text = cells.filter(cell => cell !== '').join(' ');

    if (isTotalLine(text)) {
      continue;
    }

    const title = readGroupTitle(text);

    if (title !== null) {
      group = title;
      canBeListTitle = false;

      continue;
    }

    const typeItems = splitTypeItems(text);

    if (typeItems.length > 0) {
      const [typeName] = stripLineMarkers(text).split(':');

      for (const typeItem of typeItems) {
        const itemLine = readGearLine(typeItem);

        if (itemLine) {
          items.push({
            lineIndex,
            source: typeItem,
            group,
            typeName: typeName.trim(),
            brand: '',
            ...itemLine,
          });
        }
      }

      canBeListTitle = false;

      continue;
    }

    const { typeName, name } = splitTypeName(text);
    const line = readGearLine(name);

    if (!line) {
      continue;
    }

    const item = { lineIndex, source, group, typeName, brand: '', ...line };

    if (canBeListTitle && isListTitle(text)) {
      listTitle = item;
    } else {
      items.push(item);
    }

    canBeListTitle = false;
  }

  return items.length === 0 && listTitle ? [listTitle] : items;
};

/**
 * 붙여 넣은 글을 장비 목록으로 읽는다(GE-12). 순수 함수이며 네트워크를 쓰지 않는다.
 */
export const readPastedGearList = (text: string): PastedGearList => {
  const lighterPackLink = findLighterPackLink(text);

  if (lighterPackLink !== null) {
    return { items: [], skippedCount: 0, isTooLong: false, lighterPackLink };
  }

  // 줄 번호가 원본과 어긋나지 않게 앞쪽 빈 줄은 남긴다.
  const source = text.trimEnd();
  const items = readItems(
    splitSingleLine(splitPastedLines(limitLength(source)))
  );

  return {
    items: items.slice(0, MAX_PASTED_ITEMS),
    skippedCount: Math.max(items.length - MAX_PASTED_ITEMS, 0),
    isTooLong: source.length > MAX_PASTED_LENGTH,
    lighterPackLink: null,
  };
};
