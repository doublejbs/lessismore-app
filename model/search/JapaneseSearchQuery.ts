import { CatalogBrand, SEARCH_BRANDS } from '../gear-import/CatalogBrand';
import { normalizeCatalogText } from '../gear-import/CatalogText';
import JapaneseSearchTermKind from './JapaneseSearchTermKind';
import { BRAND_WORDS, JAPANESE_SEARCH_TERMS } from './JapaneseSearchTerms';

/** 일본어 검색어를 카탈로그 영문으로 바꾼 검색어(SR-14). */
export interface JapaneseSearchQuery {
  readonly text: string;
  // 없어도 결과에 남기는 말 — 바꾸지 못한 말과, `companies`로 거르는 브랜드의 이름.
  readonly optionalWords: readonly string[];
  // 사용자가 친 영문이 섞이지 않았는지. 섞였으면 아직 다 치지 않았거나 오타일 수 있다.
  readonly isExact: boolean;
  // 모두 맞는 장비가 없을 때 뒤의 말부터 빼도 되는지. 맨 앞에 갈라지지 않는 브랜드가 있어야 한다.
  readonly canDropWords: boolean;
  // 카탈로그 `company` 필터(OR). 비면 거르지 않는다.
  readonly companies: readonly string[];
}

// 검색어 한 조각. `term`이 null이면 바꾸지 못한 일본어다.
interface Piece {
  readonly source: string;
  readonly term: Term | null;
}

interface Term {
  readonly text: string;
  // null이면 사용자가 친 영문·숫자다.
  readonly kind: JapaneseSearchTermKind | null;
  readonly brand?: CatalogBrand;
  // 검색어에 브랜드가 없을 때 함께 찾을 브랜드.
  readonly homeBrand?: CatalogBrand | undefined;
}

const JAPANESE_CHARS = 'ぁ-ゖァ-ヺー・一-龠々〆';
const JAPANESE_PATTERN = new RegExp(`[${JAPANESE_CHARS}]`);
const FOREIGN_RUN_PATTERN = new RegExp(`^[^\\s${JAPANESE_CHARS}]+`);
const LETTER_PATTERN = /[a-z]/;
// 용량·인원·길이(`40l`, `2p`). 다 친 말이다.
const MEASURE_PATTERN = /^\d+(?:\.\d+)?(?:l|ml|p|cm|mm|g)$/;
// 따옴표로 묶은 브랜드는 한 말로 센다.
const WORD_PATTERN = /"[^"]+"|\S+/g;

// 짧은 말은 다른 말 속에 우연히 들어 있기 쉽다(`フォーマット`의 `マット`). 낱말 일부만 바꿀 때와
// 표기 차이를 눈감아 줄 때는 이 길이부터 믿는다.
const MIN_LOOSE_LENGTH = 4;
// 낱말 맨 앞의 브랜드는 한 글자 짧아도 믿는다(`ナンガ…`).
const MIN_LEADING_BRAND_LENGTH = 3;
// 두 글자 영문 약칭(`BD`·`WM`)은 다른 뜻일 수 있다.
const MIN_LATIN_BRAND_LENGTH = 3;
// 띄어 쓴 이름(`チェア ワン`)을 이어 볼 낱말 수.
const MAX_JOINED_WORDS = 4;
// 장비 이름으로 보기 어려운 긴 글은 바꾸지 않는다.
const MAX_QUERY_LENGTH = 100;
// 표의 말보다 길게 늘여 적은 장음·가운뎃점(`モンベルーー`)을 봐주는 글자 수.
const LENGTH_SLACK = 4;

const SMALL_VOWELS: Readonly<Record<string, string>> = {
  ァ: 'ア',
  ィ: 'イ',
  ゥ: 'ウ',
  ェ: 'エ',
  ォ: 'オ',
};

// 장음·가운뎃점·작은 모음·히라가나 차이를 없앤 견주기용 표기.
const toLooseText = (text: string): string => {
  return text
    .replace(/[ー・]/g, '')
    .replace(/[ぁ-ゖ]/g, char => String.fromCharCode(char.charCodeAt(0) + 0x60))
    .replace(/[ァィゥェォ]/g, char => SMALL_VOWELS[char] ?? char);
};

const TERMS = new Map<string, Term>();
const LOOSE_TERMS = new Map<string, Term>();

// 브랜드는 따옴표로 묶어 적힌 그대로만 찾는다. 함께 친 영문은 앞부분·오타까지 봐주는데, 그 말을 빼고
// 찾을 때 `hoka`가 `Hoja`를 데려오지 않게 한다.
const getBrandText = ({ key, searchText }: CatalogBrand): string => {
  return searchText ?? `"${key}"`;
};

const addTerm = (alias: string, term: Term) => {
  TERMS.set(alias, term);

  const loose = toLooseText(alias);

  if (JAPANESE_PATTERN.test(alias) && loose.length >= MIN_LOOSE_LENGTH) {
    LOOSE_TERMS.set(loose, term);
  }
};

JAPANESE_SEARCH_TERMS.forEach(({ japanese, english, kind, brandKey }) => {
  addTerm(japanese, {
    text: english,
    kind,
    homeBrand: SEARCH_BRANDS.find(({ key }) => key === brandKey),
  });
});

// 브랜드를 나중에 넣어 같은 말이면 브랜드가 이긴다.
SEARCH_BRANDS.forEach(brand => {
  brand.aliases
    .filter(alias => {
      return (
        JAPANESE_PATTERN.test(alias) ||
        (/^[a-z0-9]+$/.test(alias) && alias.length >= MIN_LATIN_BRAND_LENGTH)
      );
    })
    .forEach(alias => {
      addTerm(alias, {
        text: getBrandText(brand),
        kind: JapaneseSearchTermKind.Brand,
        brand,
      });
    });
});

const MAX_TERM_LENGTH =
  Math.max(...Array.from(TERMS.keys(), alias => alias.length)) + LENGTH_SLACK;

const findTerm = (text: string): Term | null => {
  return TERMS.get(text) ?? LOOSE_TERMS.get(toLooseText(text)) ?? null;
};

const isLongTerm = (source: string, start: number, term: Term): boolean => {
  const minLength =
    start === 0 && term.kind === JapaneseSearchTermKind.Brand
      ? MIN_LEADING_BRAND_LENGTH
      : MIN_LOOSE_LENGTH;

  return source.length >= minLength;
};

// `start`에서 시작하는 말들. 긴 것부터다.
const findPieces = (word: string, start: number): Piece[] => {
  const foreign = FOREIGN_RUN_PATTERN.exec(word.slice(start))?.[0] ?? '';
  // 영문은 중간에서 자르지 않는다(`xライト`는 되지만 `x-l`까지만 보지는 않는다).
  const minLength = Math.max(foreign.length, 1);
  const pieces: Piece[] = [];

  const maxEnd = Math.min(word.length, start + MAX_TERM_LENGTH);

  for (let end = maxEnd; end >= start + minLength; end -= 1) {
    const source = word.slice(start, end);
    const isInsideForeign =
      FOREIGN_RUN_PATTERN.test(word.slice(end - 1, end)) &&
      FOREIGN_RUN_PATTERN.test(word.slice(end, end + 1));
    const term = isInsideForeign ? null : findTerm(source);

    if (term) {
      pieces.push({ source, term });
    }
  }

  return foreign && !pieces.some(({ source }) => source === foreign)
    ? [...pieces, { source: foreign, term: { text: foreign, kind: null } }]
    : pieces;
};

// 낱말 전체가 아는 말로 나뉘는지. 긴 말부터 맞춰 보고 막히면 짧은 말로 되돌아간다.
const splitWhole = (
  word: string,
  start: number = 0,
  failed: Set<number> = new Set()
): Piece[] | null => {
  if (start === word.length) {
    return [];
  }

  if (failed.has(start)) {
    return null;
  }

  for (const piece of findPieces(word, start)) {
    const rest = splitWhole(word, start + piece.source.length, failed);

    if (rest) {
      return [piece, ...rest];
    }
  }

  failed.add(start);

  return null;
};

// 모르는 말이 섞인 낱말. 우연히 맞을 염려가 없는 긴 말만 바꾸고 나머지는 그대로 남긴다.
const splitPartly = (word: string): Piece[] => {
  const pieces: Piece[] = [];
  let unknown = '';
  let index = 0;

  const flush = () => {
    if (unknown) {
      pieces.push(
        ...(splitWhole(unknown) ?? [{ source: unknown, term: null }])
      );
      unknown = '';
    }
  };

  while (index < word.length) {
    const start = index;
    const piece = findPieces(word, start).find(({ source, term }) => {
      return term && (term.kind === null || isLongTerm(source, start, term));
    });

    if (piece) {
      flush();
      pieces.push(piece);
      index += piece.source.length;
    } else {
      unknown += word[index];
      index += 1;
    }
  }

  flush();

  return pieces;
};

const splitQuery = (words: readonly string[]): Piece[] => {
  const pieces: Piece[] = [];
  let index = 0;

  while (index < words.length) {
    let length = Math.min(MAX_JOINED_WORDS, words.length - index);
    let joined: Piece | null = null;

    for (; length > 1 && !joined; length -= 1) {
      const source = words.slice(index, index + length).join('');
      const term = findTerm(source);

      if (term) {
        joined = { source, term };
        index += length;
      }
    }

    if (joined) {
      pieces.push(joined);
    } else {
      const word = words[index];

      pieces.push(...(splitWhole(word) ?? splitPartly(word)));
      index += 1;
    }
  }

  return pieces;
};

const isKind = (
  { term }: Piece,
  ...kinds: JapaneseSearchTermKind[]
): boolean => {
  return Boolean(term?.kind && kinds.includes(term.kind));
};

const isTyped = ({ term }: Piece): boolean => {
  return term?.kind === null;
};

// 이미 들어간 말은 다시 넣지 않는다(`ソト バーナー ストーブ`). 숫자는 겹쳐도 뜻이 있다.
const joinTexts = (texts: readonly string[]): string => {
  return texts
    .reduce<string[]>((words, text) => {
      const added = (text.match(WORD_PATTERN) ?? []).filter(word => {
        return !LETTER_PATTERN.test(word) || !words.includes(word);
      });

      return [...words, ...added];
    }, [])
    .join(' ');
};

/**
 * 일본어 검색어를 카탈로그가 쓰는 영문으로 바꾼다(SR-14). 바꿀 말이 없거나, 브랜드 없이 모르는 말이
 * 남으면 null이다 — 엉뚱한 장비를 보이느니 원래 검색만 한다.
 */
export const toJapaneseSearchQuery = (
  value: string
): JapaneseSearchQuery | null => {
  if (
    value.length > MAX_QUERY_LENGTH ||
    !JAPANESE_PATTERN.test(value.normalize('NFKC'))
  ) {
    return null;
  }

  const normalized = normalizeCatalogText(value)
    // 따옴표는 우리가 브랜드를 묶는 데만 쓴다.
    .replace(/["“”]/g, ' ')
    .replace(/(\d)\s*ミリリットル/g, '$1ml')
    .replace(/(\d)\s*リットル/g, '$1l');

  const pieces = splitQuery(normalized.split(/\s+/).filter(Boolean));
  const brands = pieces.filter(piece =>
    isKind(piece, JapaneseSearchTermKind.Brand)
  );
  const unknown = pieces.filter(({ term }) => term === null);
  // 꾸미는 말은 브랜드가 있어야 찾을 거리가 된다(`MSR チタン`).
  const convertedKinds = [
    JapaneseSearchTermKind.Brand,
    JapaneseSearchTermKind.Name,
    ...(brands.length > 0 ? [JapaneseSearchTermKind.Modifier] : []),
  ];
  const hasConverted = pieces.some(piece => {
    return (
      isKind(piece, ...convertedKinds) && JAPANESE_PATTERN.test(piece.source)
    );
  });

  if (!hasConverted || (unknown.length > 0 && brands.length === 0)) {
    return null;
  }

  const brandWords = BRAND_WORDS.get(brands[0]?.term?.brand?.key ?? '');
  // 브랜드 없이 적은 흔한 말의 모델(`ラッシュ`)은 그 브랜드를 붙인다.
  const brand =
    brands[0]?.term?.brand ??
    pieces.find(({ term }) => term?.homeBrand)?.term?.homeBrand;
  const brandText = brand ? getBrandText(brand) : '';
  const brandNames: readonly string[] = brandText.match(WORD_PATTERN) ?? [];
  const companies = brand?.isSearchedByCompany ? brand.companies : [];
  // 브랜드를 앞에 둔다 — 모두 맞는 장비가 없으면 뒤의 말부터 뺀다.
  const texts = [
    ...brands,
    ...pieces.filter(piece => !brands.includes(piece)),
  ].flatMap(({ source, term }) => {
    if (!term) {
      return source;
    }

    return (brandWords?.get(term.text) ?? term.text) || [];
  });

  return {
    text: joinTexts([brandText, ...texts]),
    optionalWords: [
      ...(companies.length > 0 ? brandNames : []),
      ...unknown.map(({ source }) => source),
    ],
    isExact: !pieces.some(
      piece =>
        isTyped(piece) &&
        LETTER_PATTERN.test(piece.source) &&
        !MEASURE_PATTERN.test(piece.source)
    ),
    canDropWords: brandNames.length === 1 || companies.length > 0,
    companies,
  };
};
