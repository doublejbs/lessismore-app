const BYTE_ORDER_MARK = '\uFEFF';
const QUOTE = '"';

interface QuotedField {
  readonly value: string;
  // 닫는 따옴표 다음 위치.
  readonly end: number;
}

const isFieldEnd = (text: string, index: number): boolean => {
  return index >= text.length || [',', '\n', '\r'].includes(text[index]);
};

/**
 * `start`의 따옴표로 시작하는 필드를 읽는다. 닫는 따옴표 바로 뒤가 필드 끝이 아니면
 * 감싼 필드가 아니라 값이 우연히 `"`로 시작한 것이므로 null이다.
 */
const readQuotedField = (text: string, start: number): QuotedField | null => {
  let value = '';
  let index = start + 1;

  while (index < text.length) {
    if (text[index] !== QUOTE) {
      value += text[index];
      index += 1;
    } else if (text[index + 1] === QUOTE) {
      value += QUOTE;
      index += 2;
    } else {
      return isFieldEnd(text, index + 1) ? { value, end: index + 1 } : null;
    }
  }

  return null;
};

/**
 * CSV를 행·필드 배열로 읽는다(GE-10). BOM, CRLF, 따옴표 안의 쉼표·줄바꿈·`""`를 처리한다.
 * LighterPack은 쉼표가 없는 값의 따옴표를 이스케이프하지 않으므로 필드 중간의 `"`는 글자로 본다.
 */
export const parseCsv = (source: string): string[][] => {
  const text = source.startsWith(BYTE_ORDER_MARK) ? source.slice(1) : source;
  const rows: string[][] = [];
  let row: string[] = [];
  let index = 0;

  while (index < text.length) {
    const quoted = text[index] === QUOTE ? readQuotedField(text, index) : null;

    if (quoted) {
      row.push(quoted.value);
      index = quoted.end;
    } else {
      const start = index;

      while (!isFieldEnd(text, index)) {
        index += 1;
      }

      row.push(text.slice(start, index));
    }

    if (text[index] === ',') {
      index += 1;

      // 쉼표로 끝난 파일의 마지막 빈 필드.
      if (index >= text.length) {
        row.push('');
      }
    } else {
      index += text[index] === '\r' && text[index + 1] === '\n' ? 2 : 1;
      rows.push(row);
      row = [];
    }
  }

  if (row.length > 0) {
    rows.push(row);
  }

  return rows;
};
