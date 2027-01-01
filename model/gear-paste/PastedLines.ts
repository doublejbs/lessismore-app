const QUOTE = '"';
const TAB = '\t';

const LINE_BREAK_PATTERN = /\r\n|[\n\r\v\u2028\u2029]/;
const COMMA_PATTERN = /[,，、､]/;
const NUMBER_PATTERN = /[0-9０-９]/;
const OPENING_BRACKET_PATTERN = /[([（［【]/;
const CLOSING_BRACKET_PATTERN = /[)\]）］】]/;

// 따옴표로 묶인 칸 하나가 걸칠 수 있는 줄 수. 닫히지 않은 따옴표가 뒤 줄을 모두 삼키지 않게 한다.
const MAX_CELL_LINES = 10;

const THOUSANDS_LENGTH = 3;

/** 표의 한 행 또는 글의 한 줄. */
export interface PastedLine {
  // 첫 줄의 번호(0부터).
  readonly lineIndex: number;
  readonly source: string;
  // 탭으로 나뉘지 않은 줄은 한 칸이다.
  readonly cells: readonly string[];
}

/** 엑셀 규칙으로 칸을 나눈다. 칸을 묶은 따옴표가 닫히지 않으면 null이다. */
const splitCells = (source: string): string[] | null => {
  const cells: string[] = [];
  let index = 0;

  while (index <= source.length) {
    if (source[index] === QUOTE) {
      let value = '';
      let start = index + 1;
      let end = source.indexOf(QUOTE, start);

      while (end >= 0 && source[end + 1] === QUOTE) {
        value += source.slice(start, end + 1);
        start = end + 2;
        end = source.indexOf(QUOTE, start);
      }

      if (end < 0) {
        return null;
      }

      if (end + 1 === source.length || source[end + 1] === TAB) {
        cells.push(value + source.slice(start, end));
        index = end + 2;

        continue;
      }
    }

    const tabIndex = source.indexOf(TAB, index);
    const cellEnd = tabIndex < 0 ? source.length : tabIndex;

    cells.push(source.slice(index, cellEnd));
    index = cellEnd + 1;
  }

  return cells;
};

const hasQuotedCell = (source: string): boolean => {
  return source.startsWith(QUOTE) || source.includes(TAB + QUOTE);
};

/** 줄로 나눈다. 엑셀에서 줄바꿈이 든 칸은 따옴표로 묶여 오므로 이어진 줄을 한 행으로 합친다. */
export const splitPastedLines = (text: string): PastedLine[] => {
  const sources = text.split(LINE_BREAK_PATTERN);
  const lines: PastedLine[] = [];
  let index = 0;

  while (index < sources.length) {
    let source = sources[index];
    let cells = splitCells(source);
    let lineCount = 1;

    if (!cells && hasQuotedCell(source)) {
      const limit = Math.min(MAX_CELL_LINES, sources.length - index);
      let joined = source;

      for (let count = 2; count <= limit && !cells; count += 1) {
        joined += `\n${sources[index + count - 1]}`;

        const joinedCells = splitCells(joined);

        // 탭이 없으면 표가 아니라 따옴표가 든 글이다.
        if (joinedCells && joinedCells.length > 1) {
          cells = joinedCells;
          source = joined;
          lineCount = count;
        }
      }
    }

    lines.push({
      lineIndex: index,
      source,
      cells: cells ?? source.split(TAB),
    });
    index += lineCount;
  }

  return lines;
};

// `1,200g`의 쉼표 — 앞이 숫자이고 뒤가 정확히 세 자리다.
const isThousandsSeparator = (text: string, index: number): boolean => {
  const digits = text.slice(index + 1, index + 1 + THOUSANDS_LENGTH);

  return (
    index > 0 &&
    (text[index] === ',' || text[index] === '，') &&
    NUMBER_PATTERN.test(text[index - 1]) &&
    digits.length === THOUSANDS_LENGTH &&
    Array.from(digits).every(char => NUMBER_PATTERN.test(char)) &&
    !NUMBER_PATTERN.test(text[index + 1 + THOUSANDS_LENGTH] ?? '')
  );
};

/** 쉼표로 나눈다. 천 단위 쉼표와 괄호 안의 쉼표는 나누지 않는다. */
export const splitByComma = (text: string): string[] => {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];

    if (OPENING_BRACKET_PATTERN.test(char)) {
      depth += 1;
    } else if (CLOSING_BRACKET_PATTERN.test(char)) {
      depth = Math.max(depth - 1, 0);
    } else if (
      depth === 0 &&
      COMMA_PATTERN.test(char) &&
      !isThousandsSeparator(text, index)
    ) {
      parts.push(text.slice(start, index));
      start = index + 1;
    }
  }

  return [...parts, text.slice(start)];
};
