import { CATALOG_BRANDS, CatalogBrand, findCatalogBrand } from './CatalogBrand';
import {
  CatalogToken,
  getCategoryNounGroups,
  getNounGroup,
  isCommonWord,
  isGarment,
  isSameNoun,
  normalizeCatalogText,
  splitCamelCase,
  toCompactText,
  tokenizeCatalogText,
} from './CatalogText';
import CatalogTokenKind from './CatalogTokenKind';
import { toComparableWeight } from './GearImportWeight';

/** 견줄 카탈로그 장비 — 검색 결과와 창고의 카탈로그 장비가 같은 모양이다. */
export interface CatalogProduct {
  readonly id: string;
  readonly name: string;
  readonly company: string;
  readonly weight: number;
  readonly nameKorean?: string | undefined;
  readonly nameJapanese?: string | undefined;
  readonly companyKorean?: string | undefined;
  readonly color?: string | undefined;
  readonly size?: string | undefined;
  readonly category?: string | undefined;
}

export interface CatalogQuery {
  readonly text: string;
  // 없어도 결과에 남기는 말. 많이 맞을수록 위로 온다.
  readonly optionalWords: readonly string[];
  // 카탈로그 `company` 필터(OR). 비면 거르지 않는다.
  readonly companies: readonly string[];
}

export interface CatalogMatch<T extends CatalogProduct> {
  // 확실할 때만 채운다(GE-10 자동 연결).
  readonly linked: T | null;
  // 창고에 이미 있고 무게가 같은 후보. 확실하지는 않아 바꿀 수 있는 연결로 미리 고른다.
  readonly owned: T | null;
  // 관련이 큰 순서. `linked`가 맨 앞이고 창고에 있는 제품이 그다음이다.
  readonly candidates: readonly T[];
}

interface ParsedItem {
  readonly brand: CatalogBrand | null;
  // 브랜드를 뺀 이름 조각.
  readonly tokens: readonly CatalogToken[];
  // 브랜드를 빼지 않은 이름. 표에 없는 브랜드를 `company`와 견줄 때 쓴다.
  readonly text: string;
  readonly weight: number;
  // `+ stakes`처럼 다른 물건이 함께 적혀 무게가 본체와 다를 수 있다.
  readonly hasExtras: boolean;
  readonly hasHangul: boolean;
  readonly hasKana: boolean;
}

interface Evaluation<T extends CatalogProduct> {
  readonly product: T;
  readonly brandMatched: boolean;
  readonly matched: readonly CatalogToken[];
  readonly itemLeft: readonly CatalogToken[];
  readonly productLeft: readonly CatalogToken[];
  readonly weightGap: number;
  // 색상을 뺀 제품 구분값.
  readonly identity: string;
  readonly color: string;
  // 판매처가 아니라 만든 브랜드가 올린 항목인지.
  readonly isMaker: boolean;
}

export const MAX_CATALOG_CANDIDATES = 5;

const MAX_WEIGHT_GAP = 0.07;
// 가벼운 물건은 저울 오차가 비율로 크다.
const MIN_WEIGHT_TOLERANCE = 3;
// 카탈로그 쪽에만 적힌 용량·사이즈는 무게가 사실상 같을 때만 그 제품으로 본다.
const EXACT_WEIGHT_GAP = 0.02;
const EXACT_WEIGHT_TOLERANCE = 1;
// 같은 제품의 다른 사이즈가 이 안에 있으면 무게로 가를 수 없다.
const SIBLING_WEIGHT_GAP = 0.1;
const MIN_WEIGHT_RATIO = 0.6;
const MAX_WEIGHT_RATIO = 1.6;
const UNBRANDED_WEIGHT_GAP = 0.25;
const MIN_NAME_COVERAGE = 0.66;
const MAX_JOINED_TOKENS = 3;

const EXTRAS_PATTERN = /\s(?:w\/|with\s|\+\s|&\s|and\s|incl\b)/i;

// 두 글자 약칭은 다른 뜻일 수 있어 이름 맨 앞에서만 브랜드로 본다.
const MIN_ANYWHERE_ALIAS_LENGTH = 3;
// `Garmin inReach REI`처럼 산 곳을 덧붙이는 이름이라 맨 앞에서만 브랜드로 본다.
const LEADING_ONLY_ALIASES: ReadonlySet<string> = new Set(['rei', 'reicoop']);

const CJK_ALIASES = CATALOG_BRANDS.flatMap(brand =>
  brand.aliases
    .filter(alias => /[^a-z0-9]/.test(alias))
    .map(alias => ({ alias, brand }))
);

// HMG는 용량을 세제곱인치로 부른다.
const HMG_VOLUMES: Readonly<Record<string, string>> = {
  2400: '40L',
  3400: '55L',
  4400: '70L',
};

const hasKana = (text: string): boolean => {
  return /[ぁ-んァ-ヶ一-龠]/.test(text);
};

const isKind = (token: CatalogToken, ...kinds: CatalogTokenKind[]) => {
  return kinds.includes(token.kind);
};

interface Word {
  readonly text: string;
  readonly start: number;
  readonly end: number;
}

const toWords = (text: string): Word[] => {
  return Array.from(text.matchAll(/[\p{L}\p{N}]+/gu), match => ({
    text: match[0],
    start: match.index,
    end: match.index + match[0].length,
  }));
};

const cut = (text: string, start: number, end: number): string => {
  return `${text.slice(0, start)} ${text.slice(end)}`;
};

// 이어진 낱말을 붙였을 때 `accepts`가 받아들이는 가장 긴 구간을 앞에서부터 찾는다.
const findRun = (
  words: readonly Word[],
  accepts: (joined: string, index: number) => boolean
): { start: number; end: number; joined: string } | null => {
  for (let index = 0; index < words.length; index += 1) {
    for (
      let length = Math.min(4, words.length - index);
      length > 0;
      length -= 1
    ) {
      const run = words.slice(index, index + length);
      const joined = run.map(word => word.text).join('');

      if (accepts(joined, index)) {
        return { start: run[0].start, end: run[run.length - 1].end, joined };
      }
    }
  }

  return null;
};

const extractBrand = (
  text: string
): { brand: CatalogBrand | null; rest: string } => {
  const run = findRun(toWords(text), (joined, index) => {
    return (
      findCatalogBrand(joined) !== null &&
      (index === 0 ||
        (joined.length >= MIN_ANYWHERE_ALIAS_LENGTH &&
          !LEADING_ONLY_ALIASES.has(joined)))
    );
  });

  if (run) {
    return {
      brand: findCatalogBrand(run.joined),
      rest: cut(text, run.start, run.end),
    };
  }

  // 일본어·한국어는 브랜드와 제품명을 붙여 적기도 한다.
  const prefix = CJK_ALIASES.find(({ alias }) => text.startsWith(alias));

  return prefix
    ? { brand: prefix.brand, rest: text.slice(prefix.alias.length) }
    : { brand: null, rest: text };
};

const removeCompany = (text: string, company: string): string | null => {
  const compact = toCompactText(company);

  if (!compact) {
    return null;
  }

  const run = findRun(toWords(text), (joined, index) => {
    return joined === compact && (index === 0 || compact.length > 4);
  });

  return run ? cut(text, run.start, run.end) : null;
};

const parseItem = (name: string, weight: number): ParsedItem => {
  const [main] = name.split(EXTRAS_PATTERN);
  const text = normalizeCatalogText(main);
  const { brand, rest } = extractBrand(text);
  const withVolume =
    brand?.key === 'hmg'
      ? rest.replace(/\b(2400|3400|4400)\b/g, value => HMG_VOLUMES[value])
      : rest;

  // `60 L`은 사용자가 적으면 용량이다(카탈로그에서는 L 사이즈일 수 있다).
  const tokens = tokenizeCatalogText(
    withVolume.replace(/(\d{2}) l\b/gi, '$1l')
  );

  return {
    brand,
    tokens,
    text,
    hasHangul: tokens.some(token => /[가-힣]/.test(token.raw)),
    hasKana: tokens.some(token => hasKana(token.raw)),
    weight,
    hasExtras: main.length < name.length,
  };
};

// ── 검색어 ──────────────────────────────────────────

const isDistinctive = (token: CatalogToken): boolean => {
  return isKind(token, CatalogTokenKind.Name) && !isCommonWord(token);
};

// 견줄 이름. 흔한 말뿐이면 그 말로 견준다(`Jetboil Zip`).
const pickNames = (
  tokens: readonly CatalogToken[]
): readonly CatalogToken[] => {
  const distinctive = tokens.filter(isDistinctive);

  return distinctive.length > 0
    ? distinctive
    : tokens.filter(token => isKind(token, CatalogTokenKind.Name));
};

const isModelNumber = (token: CatalogToken): boolean => {
  return isKind(token, CatalogTokenKind.Number, CatalogTokenKind.Measure);
};

/**
 * 자동 연결할 제품이 정말 하나뿐인지 확인할 검색어. 제품을 가르는 말을 모두 필수로 두어
 * 다른 말만 맞은 제품이 결과를 채우지 않게 한다. 가를 말이 없으면 null이다.
 */
export const buildConfirmQuery = (name: string): CatalogQuery | null => {
  const query = buildCatalogQuery(name);
  const { tokens } = parseItem(splitCamelCase(name.normalize('NFKC')), 0);
  const names = tokens.filter(token => {
    return isKind(token, CatalogTokenKind.Name) && !hasKana(token.raw);
  });
  const words =
    names.length > 0
      ? names
      : tokens.filter(token => {
          return isKind(
            token,
            CatalogTokenKind.Variant,
            CatalogTokenKind.Number
          );
        });

  return query && words.length > 0
    ? {
        text: words.map(({ raw }) => raw).join(' '),
        optionalWords: [],
        companies: query.companies,
      }
    : null;
};

/**
 * 항목 하나의 검색어. 찾을 만한 이름이 아니면 null이다 — 요청하지 않는다.
 *
 * 말 하나만 달라도 0건이 되므로 대부분의 말을 선택어로 두고, 고르는 일은 `matchCatalogGear`가 한다.
 */
export const buildCatalogQuery = (name: string): CatalogQuery | null => {
  const source = splitCamelCase(name.normalize('NFKC'));
  const { brand, tokens } = parseItem(name, 0);
  // 붙여 쓴 이름(`PocketRocket`)은 띄운 카탈로그 이름도 찾도록 나눠 보낸다.
  const splitTokens = parseItem(source, 0).tokens;
  const isSearchable = brand
    ? tokens.some(token => {
        return (
          isModelNumber(token) ||
          isKind(token, CatalogTokenKind.Name, CatalogTokenKind.Variant)
        );
      })
    : tokens.some(token => isDistinctive(token) && !hasKana(token.raw));

  if (!isSearchable) {
    return null;
  }

  const words = (brand ? splitTokens : tokens)
    .filter(
      token => !isKind(token, CatalogTokenKind.Filler, CatalogTokenKind.Noun)
    )
    .map(token => token.raw)
    // 색인은 일본어 이름을 찾지 못한다.
    .filter(word => !hasKana(word));

  if (!brand) {
    const [required, ...optionalWords] = words;

    return required
      ? { text: words.join(' '), optionalWords, companies: [] }
      : null;
  }

  if (words.length === 0) {
    return null;
  }

  // 다른 브랜드 이름으로도 파는 제품이면 그 안에서 브랜드를 다시 찾는다.
  const needsBrandWord =
    brand.companies.length > 1 &&
    !brand.companies.every(
      company => findCatalogBrand(toCompactText(company))?.key === brand.key
    );

  return {
    text: [...(needsBrandWord ? [brand.key] : []), ...words].join(' '),
    optionalWords: words,
    companies: brand.companies,
  };
};

/**
 * 브랜드를 뺀 이름을 적은 그대로 찾는 검색어(GE-12). `체어원`은 종류(`체어`)를 떼면 `원`만 남아
 * `buildCatalogQuery`로는 흔한 말에 묻히거나 찾을 말이 없다. 종류만 적은 이름(`젓가락`·`텐트`)과, 떼는 말이 없어
 * 같은 검색을 두 번 하게 되는 이름이면 null이다.
 */
export const buildNameQuery = (name: string): CatalogQuery | null => {
  const query = buildCatalogQuery(name);
  const [main] = name.split(EXTRAS_PATTERN);
  const { brand, rest } = extractBrand(normalizeCatalogText(main));
  const tokens = tokenizeCatalogText(rest);
  // 브랜드가 없으면 종류와 이름이 붙은 말(`체어원`)만 찾는다. 후보도 말이 둘 이상 맞아야 보인다.
  const isSearchable = brand
    ? query !== null
    : tokens.some(isNoun) && tokens.some(isDistinctive);
  const text = toWords(rest)
    .map(word => word.text)
    .join(' ');

  return isSearchable &&
    !hasKana(text) &&
    !toCompactText(query?.text).endsWith(toCompactText(text))
    ? { text, optionalWords: [], companies: query?.companies ?? [] }
    : null;
};

// ── 견주기 ──────────────────────────────────────────

const isSameToken = (item: CatalogToken, product: CatalogToken): boolean => {
  if (item.text === product.text) {
    return true;
  }

  if (
    isKind(item, CatalogTokenKind.Noun) &&
    isKind(product, CatalogTokenKind.Noun)
  ) {
    return isSameNoun(item, product);
  }

  // 한쪽에만 단위가 있으면 숫자만 견준다(`Southwest 40`·`Southwest 40L`).
  return (
    isModelNumber(item) &&
    isModelNumber(product) &&
    item.kind !== product.kind &&
    item.value === product.value
  );
};

const joinRaw = (tokens: readonly CatalogToken[]): string => {
  return tokens.map(token => token.raw).join('');
};

interface Comparison {
  readonly matched: readonly CatalogToken[];
  readonly itemLeft: readonly CatalogToken[];
  readonly productLeft: readonly CatalogToken[];
}

const compareTokens = (
  item: readonly CatalogToken[],
  product: readonly CatalogToken[]
): Comparison => {
  const usedItem = new Set<number>();
  const usedProduct = new Set<number>();
  const matched: CatalogToken[] = [];

  item.forEach((token, index) => {
    const found = product.findIndex(
      (other, position) =>
        !usedProduct.has(position) && isSameToken(token, other)
    );

    if (found >= 0) {
      usedItem.add(index);
      usedProduct.add(found);
      matched.push(token);
    }
  });

  const isFree = (used: ReadonlySet<number>, start: number, length: number) => {
    return Array.from({ length }, (_, offset) => start + offset).every(
      index => !used.has(index)
    );
  };

  const markJoined = (start: number, length: number): boolean => {
    if (start + length > item.length || !isFree(usedItem, start, length)) {
      return false;
    }

    const joined = joinRaw(item.slice(start, start + length));

    for (let other = 0; other < product.length; other += 1) {
      for (let size = 1; size <= MAX_JOINED_TOKENS; size += 1) {
        const isCandidate =
          length + size > 2 &&
          other + size <= product.length &&
          isFree(usedProduct, other, size);

        if (
          isCandidate &&
          joinRaw(product.slice(other, other + size)) === joined
        ) {
          for (let offset = 0; offset < length; offset += 1) {
            usedItem.add(start + offset);
          }

          for (let offset = 0; offset < size; offset += 1) {
            usedProduct.add(other + offset);
          }

          matched.push({
            text: joined,
            raw: joined,
            kind: CatalogTokenKind.Name,
          });

          return true;
        }
      }
    }

    return false;
  };

  for (let start = 0; start < item.length; start += 1) {
    for (let length = MAX_JOINED_TOKENS; length > 0; length -= 1) {
      if (markJoined(start, length)) {
        break;
      }
    }
  }

  return {
    matched,
    itemLeft: item.filter((_, index) => !usedItem.has(index)),
    productLeft: product.filter((_, index) => !usedProduct.has(index)),
  };
};

const getWeightGap = (item: number, product: number): number => {
  if (item <= 0 || product <= 0) {
    return Number.POSITIVE_INFINITY;
  }

  return Math.abs(item - product) / Math.max(item, product);
};

const isWithin = (
  item: number,
  product: number,
  ratio: number,
  tolerance: number
): boolean => {
  return (
    item > 0 &&
    product > 0 &&
    (getWeightGap(item, product) <= ratio ||
      Math.abs(item - product) <= tolerance)
  );
};

// 견주기에 필요한 제품 쪽 값. 한 제품을 여러 항목과 견주므로 한 번만 만든다.
interface PreparedName {
  readonly brand: CatalogBrand | null;
  readonly nameTokens: readonly CatalogToken[];
  readonly sizeTokens: readonly CatalogToken[];
  readonly colorTexts: ReadonlySet<string>;
  readonly identity: string;
  readonly color: string;
  readonly isMaker: boolean;
}

const preparedNames = new WeakMap<CatalogProduct, Map<string, PreparedName>>();

const CLOTHING_CATEGORIES: ReadonlySet<string> = new Set([
  'clothing',
  'gloves',
  'gaiter',
]);

const isClothing = ({ category }: CatalogProduct): boolean => {
  return CLOTHING_CATEGORIES.has(category ?? '');
};

// 옷 이름의 `Jacket M / XS`·`Hoody W / MD`에서 앞 글자는 사이즈가 아니라 남녀 구분이다.
const expandFit = (name: string): string => {
  return name.replace(/(?<!\/)\s([mw])(?=\s*\/)/, (_, fit: string) =>
    fit === 'm' ? ' mens' : ' womens'
  );
};

const prepareName = (product: CatalogProduct, source: string): PreparedName => {
  const text = normalizeCatalogText(source).trim();
  const name = isClothing(product) ? expandFit(text) : text;
  const own = extractBrand(name);
  const companyBrand =
    findCatalogBrand(toCompactText(product.company)) ??
    findCatalogBrand(toCompactText(product.companyKorean));
  // 이름 맨 앞의 브랜드가 판매처(`company`)보다 정확하다(고싸머기어가 파는 `Toaks …`).
  const brand =
    own.brand && name.startsWith(own.brand.key) ? own.brand : companyBrand;
  const productName =
    own.brand && own.brand === brand
      ? own.rest
      : (removeCompany(name, product.company) ?? name);
  const nameTokens = tokenizeCatalogText(productName);
  const colorTokens = tokenizeCatalogText(product.color);
  const sizeTokens = tokenizeCatalogText(product.size).filter(
    token => !nameTokens.some(other => other.text === token.text)
  );
  const colorTexts = new Set(
    [
      ...colorTokens,
      ...nameTokens.filter(token => isKind(token, CatalogTokenKind.Color)),
    ].map(token => token.text)
  );

  return {
    brand,
    nameTokens,
    sizeTokens,
    colorTexts,
    identity: [...nameTokens, ...sizeTokens]
      .filter(token => {
        return !isKind(
          token,
          CatalogTokenKind.Filler,
          CatalogTokenKind.Noun,
          CatalogTokenKind.Color
        );
      })
      .map(token => token.text)
      .sort()
      .join(' '),
    color: Array.from(colorTexts).sort().join(' '),
    isMaker: companyBrand === brand,
  };
};

// 항목이 쓴 문자에 맞는 제품 이름으로 견준다.
const getPreparedName = (
  item: ParsedItem,
  product: CatalogProduct
): PreparedName => {
  const useKorean = item.hasHangul && product.nameKorean;
  const useJapanese = item.hasKana && product.nameJapanese;
  const source = String(
    (useKorean && product.nameKorean) ||
      (useJapanese && product.nameJapanese) ||
      product.name ||
      product.nameKorean ||
      ''
  );
  const names = preparedNames.get(product) ?? new Map<string, PreparedName>();
  const prepared = names.get(source) ?? prepareName(product, source);

  names.set(source, prepared);
  preparedNames.set(product, names);

  return prepared;
};

const evaluate = <T extends CatalogProduct>(
  item: ParsedItem,
  product: T
): Evaluation<T> | null => {
  const prepared = getPreparedName(item, product);

  if (item.brand && prepared.brand?.key !== item.brand.key) {
    return null;
  }

  // 표에 없는 브랜드는 카탈로그 `company`가 항목 이름에 있는지로 본다.
  const strippedItemText = item.brand
    ? null
    : (removeCompany(item.text, product.company) ??
      removeCompany(item.text, product.companyKorean ?? ''));
  const { nameTokens, sizeTokens, colorTexts, identity, color, isMaker } =
    prepared;
  const { matched, itemLeft, productLeft } = compareTokens(
    strippedItemText === null
      ? item.tokens
      : tokenizeCatalogText(strippedItemText),
    [...nameTokens, ...sizeTokens]
  );

  return {
    product,
    brandMatched: item.brand !== null || strippedItemText !== null,
    matched,
    itemLeft: itemLeft.filter(token => {
      return !(
        isKind(token, CatalogTokenKind.Filler) ||
        colorTexts.has(token.text) ||
        // 색이 적히지 않은 제품은 색으로 갈리지 않는다.
        (isKind(token, CatalogTokenKind.Color) && colorTexts.size === 0)
      );
    }),
    productLeft: productLeft.filter(token => {
      return !isKind(token, CatalogTokenKind.Filler, CatalogTokenKind.Color);
    }),
    weightGap: getWeightGap(item.weight, product.weight),
    identity,
    color,
    isMaker,
  };
};

// 물건의 종류가 서로 다르면(배낭과 텐트) 이름이 같아도 다른 물건이다.
const hasNounConflict = <T extends CatalogProduct>({
  product,
  matched,
  itemLeft,
  productLeft,
}: Evaluation<T>): boolean => {
  const itemNouns = itemLeft.filter(token =>
    isKind(token, CatalogTokenKind.Noun)
  );

  if (itemNouns.length === 0) {
    return false;
  }

  if (matched.some(token => isKind(token, CatalogTokenKind.Noun))) {
    return false;
  }

  const productGroups = productLeft
    .filter(token => isKind(token, CatalogTokenKind.Noun))
    .map(getNounGroup);

  if (productGroups.length > 0) {
    return !itemNouns.some(token =>
      productGroups.includes(getNounGroup(token))
    );
  }

  const groups = getCategoryNounGroups(product.category ?? '');

  return (
    groups !== null &&
    !itemNouns.some(token => groups.includes(getNounGroup(token)))
  );
};

const getUnit = (token: CatalogToken): string => {
  return token.text.replace(/^[\d.]+/, '');
};

const hasNumberConflict = <T extends CatalogProduct>({
  itemLeft,
  productLeft,
}: Evaluation<T>): boolean => {
  const productNumbers = productLeft.filter(isModelNumber);

  return itemLeft.filter(isModelNumber).some(token => {
    return productNumbers.some(other => {
      return (
        token.kind !== other.kind ||
        isKind(token, CatalogTokenKind.Number) ||
        getUnit(token) === getUnit(other)
      );
    });
  });
};

const hasConflict = <T extends CatalogProduct>(
  evaluation: Evaluation<T>
): boolean => {
  const { itemLeft, productLeft } = evaluation;
  const isAccessory = (token: CatalogToken) =>
    isKind(token, CatalogTokenKind.Accessory);
  const isFit = (token: CatalogToken) => isKind(token, CatalogTokenKind.Fit);

  return (
    itemLeft.some(isAccessory) ||
    productLeft.some(isAccessory) ||
    (itemLeft.some(isFit) && productLeft.some(isFit)) ||
    hasNounConflict(evaluation) ||
    hasNumberConflict(evaluation)
  );
};

const isVariant = (token: CatalogToken): boolean => {
  return isKind(token, CatalogTokenKind.Variant);
};

// 후보로 보여 줄 만큼 관련이 있는지.
const isRelated = <T extends CatalogProduct>(
  item: ParsedItem,
  evaluation: Evaluation<T>
): boolean => {
  const { product, brandMatched, matched, itemLeft, productLeft } = evaluation;
  const weightRatio =
    item.weight > 0 && product.weight > 0 ? item.weight / product.weight : 1;

  if (
    hasConflict(evaluation) ||
    weightRatio < MIN_WEIGHT_RATIO ||
    weightRatio > MAX_WEIGHT_RATIO
  ) {
    return false;
  }

  const itemNames = pickNames([...matched, ...itemLeft]);
  const matchedNames = itemNames.filter(token =>
    matched.includes(token)
  ).length;
  const itemNamesLeft = itemNames.length - matchedNames;
  const productNamesLeft = productLeft.filter(isDistinctive).length;

  if (!brandMatched) {
    // 브랜드가 없으면 이름이 통째로 맞아야 한다 — 흔한 말 하나로 엉뚱한 제품이 걸린다.
    return (
      matched.some(isDistinctive) &&
      matched.length > 1 &&
      itemLeft.length === 0 &&
      productNamesLeft === 0 &&
      (item.weight <= 0 ||
        product.weight <= 0 ||
        evaluation.weightGap <= UNBRANDED_WEIGHT_GAP)
    );
  }

  if (matchedNames === 0) {
    return (
      (matched.some(isModelNumber) || matched.filter(isVariant).length > 1) &&
      itemLeft.length === 0 &&
      productNamesLeft === 0
    );
  }

  return (
    matchedNames / (matchedNames + itemNamesLeft) >= MIN_NAME_COVERAGE &&
    productNamesLeft <= matchedNames + 1
  );
};

const isSpecification = (token: CatalogToken): boolean => {
  return isKind(token, CatalogTokenKind.Size, CatalogTokenKind.Measure);
};

const isNoun = (token: CatalogToken): boolean => {
  return isKind(token, CatalogTokenKind.Noun);
};

// 같은 제품이 카탈로그에 두 번 들어 있기도 하다 — 색까지 같으면 하나로 센다.
const pickOnly = <T extends CatalogProduct>(
  evaluations: readonly Evaluation<T>[]
): Evaluation<T> | null => {
  const [first] = evaluations;

  if (!first || evaluations.some(other => other.identity !== first.identity)) {
    return null;
  }

  // 색이 적히지 않은 항목이 있으면 색과 무관한 제품으로 본다.
  const colorless = evaluations.filter(evaluation => evaluation.color === '');
  const pool = colorless.length > 0 ? colorless : evaluations;

  if (
    pool.some(other => other.color !== pool[0].color) ||
    evaluations.some(
      other => !isWithin(first.product.weight, other.product.weight, 0.01, 1)
    )
  ) {
    return null;
  }

  return pool.find(({ isMaker }) => isMaker) ?? pool[0];
};

const isExactWeight = <T extends CatalogProduct>(
  { weight }: ParsedItem,
  { product }: Evaluation<T>
): boolean => {
  return isWithin(
    weight,
    product.weight,
    EXACT_WEIGHT_GAP,
    EXACT_WEIGHT_TOLERANCE
  );
};

type FindLinked = <T extends CatalogProduct>(
  item: ParsedItem,
  related: readonly Evaluation<T>[],
  // 무게가 달라 후보에서 빠진 제품까지.
  evaluations: readonly Evaluation<T>[]
) => Evaluation<T> | null;

const findLinked: FindLinked = (item, related, evaluations) => {
  if (item.hasExtras || item.weight <= 0) {
    return null;
  }

  // 남녀용이 갈리는 제품인데 항목에 적혀 있지 않으면 고를 수 없다.
  const hasUnknownFit = related.some(({ itemLeft, productLeft }) => {
    return (
      itemLeft.every(isNoun) &&
      productLeft.some(token => isKind(token, CatalogTokenKind.Fit))
    );
  });

  if (hasUnknownFit) {
    return null;
  }

  const sameName = related.filter(evaluation => {
    const { product, brandMatched, itemLeft, productLeft } = evaluation;

    return (
      brandMatched &&
      itemLeft.every(isNoun) &&
      productLeft.every(token => isNoun(token) || isSpecification(token)) &&
      // 양쪽에 서로 다른 종류가 적혀 있으면(`Mitt`·`Glove`) 다른 제품이다.
      !(itemLeft.some(isNoun) && productLeft.some(isNoun)) &&
      // 옷은 같은 이름의 재킷·바지·후디가 따로 있고, 사이즈가 달라도 카탈로그 무게가 같다.
      !productLeft.some(isGarment) &&
      !(
        isClothing(product) &&
        productLeft.some(token => isKind(token, CatalogTokenKind.Size))
      )
    );
  });
  const nounGroups = new Set(
    evaluations
      .filter(({ itemLeft, productLeft }) => {
        return itemLeft.length === 0 && productLeft.every(isNoun);
      })
      .flatMap(({ productLeft }) => productLeft.map(getNounGroup))
  );

  // `Titan`처럼 이름은 같고 종류(컵·주전자)만 다른 제품들은 무게로 고르지 않는다.
  if (nounGroups.size > 1) {
    return null;
  }

  const exact = sameName.filter(({ product, productLeft }) => {
    return (
      productLeft.every(isNoun) &&
      isWithin(
        item.weight,
        product.weight,
        MAX_WEIGHT_GAP,
        MIN_WEIGHT_TOLERANCE
      )
    );
  });

  if (exact.length > 0) {
    const only = pickOnly(exact);
    // 색마다 원단이 달라 무게가 다른 제품은 무게가 사실상 같을 때만 그 색으로 본다.
    const hasOtherColor = sameName.some(({ identity, color }) => {
      return (
        identity === only?.identity && color !== '' && color !== only.color
      );
    });

    return only && hasOtherColor && !isExactWeight(item, only) ? null : only;
  }

  const picked = pickOnly(
    sameName.filter(({ product }) =>
      isWithin(
        item.weight,
        product.weight,
        SIBLING_WEIGHT_GAP,
        MIN_WEIGHT_TOLERANCE
      )
    )
  );

  return picked && isExactWeight(item, picked) ? picked : null;
};

/**
 * 무게를 모르는 항목(GE-12)에 연결할 제품. 이름에 적힌 말이 모두 맞는 제품이 하나뿐일 때만 고른다.
 * 색·크기·모델만 다른 제품이 더 있거나, 카탈로그 쪽에 모델을 가르는 말이 더 있으면 고르지 않는다.
 */
const findOnlyNamed: FindLinked = (item, related, evaluations) => {
  if (item.hasExtras) {
    return null;
  }

  // 이름에 덧붙은 말이 많아 후보에서 빠진 제품까지 센다.
  const sameName = evaluations.filter(evaluation => {
    return evaluation.itemLeft.every(isNoun) && !hasConflict(evaluation);
  });
  const [first] = sameName;

  if (
    !first ||
    sameName.some(({ color, productLeft }) => {
      return color !== first.color || !productLeft.every(isNoun);
    })
  ) {
    return null;
  }

  const only = pickOnly(sameName);

  if (!only || !only.brandMatched || !related.includes(only)) {
    return null;
  }

  const { product, itemLeft, productLeft } = only;
  const hasUnknownNoun =
    itemLeft.length > 0 &&
    (productLeft.length > 0 ||
      getCategoryNounGroups(product.category ?? '') === null);

  return hasUnknownNoun || productLeft.some(isGarment) ? null : only;
};

const countSpecific = (tokens: readonly CatalogToken[]): number => {
  return tokens.filter(token => !isNoun(token)).length;
};

const countModel = (tokens: readonly CatalogToken[]): number => {
  return tokens.filter(token => !isNoun(token) && !isSpecification(token))
    .length;
};

// 모델을 가르는 말이 어긋나는지(`Gen 1`·`Gen3`). 자동 연결할 다른 제품이 있으면 더 엄하게 본다 —
// 항목에만 적힌 말(`NU25 UL`)이 있는 제품이 그 제품을 밀어내지 않게 한다.
const hasModelConflict = <T extends CatalogProduct>(
  { itemLeft, productLeft }: Evaluation<T>,
  hasLinked: boolean
): boolean => {
  const isModel = (token: CatalogToken) =>
    isVariant(token) || isModelNumber(token);

  return itemLeft.some(isModel) && (hasLinked || productLeft.some(isModel));
};

// 화면에서 같아 보이는 제품은 하나만 남긴다. 창고에 있는 것이 앞서고, 연결한 제품은 늘 남긴다.
const collapseSame = <T extends CatalogProduct>(
  evaluations: readonly Evaluation<T>[],
  toGroupKey: (product: T) => string,
  linked: Evaluation<T> | null,
  owned: Evaluation<T> | undefined
): Evaluation<T>[] => {
  const kept = new Map<string, Evaluation<T>>();

  [...(owned ? [owned] : []), ...evaluations].forEach(evaluation => {
    const key = toGroupKey(evaluation.product);

    if (!kept.has(key)) {
      kept.set(key, evaluation);
    }
  });

  return evaluations.filter(evaluation => {
    return (
      evaluation === linked ||
      kept.get(toGroupKey(evaluation.product)) === evaluation
    );
  });
};

const matchGear = <T extends CatalogProduct>(
  name: string,
  weight: number,
  products: readonly T[],
  ownedWeights: ReadonlyMap<string, number>,
  find: FindLinked,
  // 값이 같은 후보를 하나로 접는다. 생략하면 접지 않는다(GE-10).
  toGroupKey?: (product: T) => string
): CatalogMatch<T> => {
  const item = parseItem(name, weight);
  const evaluations = products.flatMap(
    product => evaluate(item, product) ?? []
  );
  const related = evaluations.filter(evaluation => isRelated(item, evaluation));

  if (related.length === 0) {
    return { linked: null, owned: null, candidates: [] };
  }

  const linked = find(item, related, evaluations);
  const isOwned = ({ product }: Evaluation<T>) => ownedWeights.has(product.id);
  const fewestLeft = Math.min(
    ...related.map(({ itemLeft }) => countSpecific(itemLeft))
  );
  const seen = new Set<string>();
  const sorted = related
    .filter(({ itemLeft }) => countSpecific(itemLeft) === fewestLeft)
    .sort((a, b) => {
      return (
        Number(b === linked) - Number(a === linked) ||
        Number(isOwned(b)) - Number(isOwned(a)) ||
        countModel(a.productLeft) - countModel(b.productLeft) ||
        (a.weightGap === b.weightGap ? 0 : a.weightGap - b.weightGap) ||
        countSpecific(a.productLeft) - countSpecific(b.productLeft)
      );
    })
    .filter(({ identity, color, product }) => {
      const key = `${identity}\n${color}\n${Math.round(product.weight)}`;

      if (seen.has(key)) {
        return false;
      }

      seen.add(key);

      return true;
    });
  const owned = sorted.slice(0, MAX_CATALOG_CANDIDATES).find(evaluation => {
    return (
      weight > 0 &&
      toComparableWeight(ownedWeights.get(evaluation.product.id) ?? 0) ===
        toComparableWeight(weight) &&
      !hasModelConflict(evaluation, linked !== null)
    );
  });

  const candidates = toGroupKey
    ? collapseSame(sorted, toGroupKey, linked, owned)
    : sorted;

  return {
    linked: linked?.product ?? null,
    owned: owned?.product ?? null,
    candidates: candidates
      .slice(0, MAX_CATALOG_CANDIDATES)
      .map(({ product }) => product),
  };
};

/**
 * 항목 이름·무게에 맞는 카탈로그 장비를 고른다(GE-10).
 *
 * `linked`는 `products`만 보고 정한다 — 검색에 걸린 제품을 모두 받지 못했으면 하나뿐이라고 믿을 수 없다.
 */
export const matchCatalogGear = <T extends CatalogProduct>(
  name: string,
  weight: number,
  products: readonly T[],
  // 창고 장비 id → 무게(g).
  ownedWeights: ReadonlyMap<string, number>,
  toGroupKey?: (product: T) => string
): CatalogMatch<T> => {
  return matchGear(
    name,
    weight,
    products,
    ownedWeights,
    findLinked,
    toGroupKey
  );
};

/** 무게를 모르는 항목에 맞는 카탈로그 장비를 이름만으로 고른다(GE-12). */
export const matchCatalogGearByName = <T extends CatalogProduct>(
  name: string,
  products: readonly T[],
  ownedWeights: ReadonlyMap<string, number>,
  toGroupKey?: (product: T) => string
): CatalogMatch<T> => {
  return matchGear(
    name,
    0,
    products,
    ownedWeights,
    findOnlyNamed,
    toGroupKey
  );
};

const isSameEvaluation = <T extends CatalogProduct>(
  item: ParsedItem,
  evaluation: Evaluation<T>
): boolean => {
  return isRelated(item, evaluation) && evaluation.itemLeft.every(isNoun);
};

/**
 * 항목이 적은 말이 모두 맞는 제품인지 — 창고 장비가 앞서 연결해 저장한 것인지 검색 없이 가를 때 쓴다.
 * 세대·용량이 어긋나는 제품(`Gen3`·`Gen2`)은 이 항목을 저장한 것이 아니다.
 */
export const isSameCatalogGear = (
  name: string,
  weight: number,
  product: CatalogProduct
): boolean => {
  const item = parseItem(name, weight);
  const evaluation = evaluate(item, product);

  return evaluation !== null && isSameEvaluation(item, evaluation);
};

// ── 여러 제품에서 한꺼번에 찾기 ─────────────────────

type ProductIndex = ReadonlyMap<string, ReadonlySet<number>>;

const addTo = <K>(index: Map<K, Set<number>>, key: K, position: number) => {
  const positions = index.get(key);

  if (positions) {
    positions.add(position);
  } else {
    index.set(key, new Set([position]));
  }
};

// 이어진 조각을 붙인 말. `compareTokens`가 붙여 견주는 길이까지만 만든다.
const getJoinedRuns = (
  tokens: readonly CatalogToken[]
): { start: number; length: number; joined: string }[] => {
  return tokens.flatMap((_, start) =>
    Array.from(
      { length: Math.min(MAX_JOINED_TOKENS, tokens.length - start) },
      (__, offset) => ({
        start,
        length: offset + 1,
        joined: joinRaw(tokens.slice(start, start + offset + 1)),
      })
    )
  );
};

const toJoinedKey = (joined: string, length: number) => `j${length}:${joined}`;

// `isSameToken`이 같다고 볼 수 있는 값. 종류(`Tent`)는 맞아도 어떤 제품인지 알 수 없어 넣지 않는다.
const getTokenKeys = (token: CatalogToken): string[] => {
  return isModelNumber(token)
    ? [`t:${token.text}`, `v:${token.value}`]
    : [`t:${token.text}`];
};

const indexProducts = (
  item: ParsedItem,
  products: readonly CatalogProduct[]
): ProductIndex => {
  const index = new Map<string, Set<number>>();

  products.forEach((product, position) => {
    const { nameTokens, sizeTokens, colorTexts } = getPreparedName(
      item,
      product
    );
    const tokens = [...nameTokens, ...sizeTokens];

    tokens.forEach(token => {
      getTokenKeys(token).forEach(key => addTo(index, key, position));
    });
    // 항목에 적은 색은 이름이 아니라 색 칸과 맞아도 된다.
    colorTexts.forEach(text => addTo(index, `t:${text}`, position));
    getJoinedRuns(tokens).forEach(({ joined, length }) => {
      addTo(index, toJoinedKey(joined, length), position);
    });
  });

  return index;
};

/**
 * 항목의 말이 모두 맞을 수 있는 제품의 자리. 맞는 제품을 빠뜨리지 않고 견줄 것만 줄인다 —
 * 종류·색·군말이 아닌 조각은 하나도 남으면 안 되므로(`isSameEvaluation`) 조각마다 맞을 수 있는 제품의 교집합이다.
 */
const findPossible = (
  { tokens }: ParsedItem,
  index: ProductIndex
): ReadonlySet<number> => {
  const runs = getJoinedRuns(tokens).map(({ start, length, joined }) => ({
    start,
    end: start + length,
    // 한 조각끼리는 붙여 견주지 않는다.
    positions: Array.from({ length: MAX_JOINED_TOKENS }, (_, offset) =>
      length + offset + 1 > 2
        ? Array.from(index.get(toJoinedKey(joined, offset + 1)) ?? [])
        : []
    ).flat(),
  }));
  const required = tokens.flatMap((token, position) => {
    return isKind(
      token,
      CatalogTokenKind.Noun,
      CatalogTokenKind.Filler,
      CatalogTokenKind.Color
    )
      ? []
      : [
          new Set([
            ...getTokenKeys(token).flatMap(key =>
              Array.from(index.get(key) ?? [])
            ),
            ...runs
              .filter(({ start, end }) => start <= position && position < end)
              .flatMap(({ positions }) => positions),
          ]),
        ];
  });

  // 종류만 적은 이름은 붙여 쓴 말로만 맞을 수 있다.
  if (required.length === 0) {
    return new Set(runs.flatMap(({ positions }) => positions));
  }

  const [first, ...others] = required.sort((a, b) => a.size - b.size);

  return new Set(
    Array.from(first).filter(position =>
      others.every(positions => positions.has(position))
    )
  );
};

export interface SameGear<T extends CatalogProduct> {
  readonly product: T;
  // 브랜드·색·사이즈 칸을 빼고 이름까지 같은지. 아니면 제품 이름에 적지 않은 말(`하이백`·`커버`)이 더 있다.
  readonly isSameName: boolean;
}

const toSameGear = <T extends CatalogProduct>(
  item: ParsedItem,
  product: T
): SameGear<T> | null => {
  const evaluation = evaluate(item, product);

  if (!evaluation || !isSameEvaluation(item, evaluation)) {
    return null;
  }

  const { sizeTokens, colorTexts } = getPreparedName(item, product);

  return {
    product,
    isSameName:
      evaluation.itemLeft.length === 0 &&
      evaluation.productLeft.every(token => {
        return sizeTokens.includes(token) || colorTexts.has(token.text);
      }),
  };
};

/**
 * 무게를 모르는 이름에 적힌 말이 모두 맞는 제품들을 찾는 함수를 만든다(GE-12).
 * 제품의 낱말 색인을 한 번만 만들어, 항목마다 모든 제품을 견주지 않는다.
 */
export const createSameGearFinder = <T extends CatalogProduct>(
  products: readonly T[]
): ((name: string) => SameGear<T>[]) => {
  // 항목이 쓴 문자에 따라 견줄 제품 이름이 다르다(`getPreparedName`).
  const indexes = new Map<string, ProductIndex>();
  const byCompany = new Map<string, Set<number>>();

  products.forEach(({ company, companyKorean }, position) => {
    [company, companyKorean].map(toCompactText).forEach(name => {
      if (name !== '') {
        addTo(byCompany, name, position);
      }
    });
  });

  // 표에 없는 브랜드는 제품마다 다르게 떼므로 색인을 쓰지 않고 모두 견준다.
  const findByCompany = ({ brand, text }: ParsedItem): number[] => {
    const positions: number[] = [];

    if (!brand) {
      findRun(toWords(text), joined => {
        positions.push(...(byCompany.get(joined) ?? []));

        return false;
      });
    }

    return positions;
  };

  return name => {
    const item = parseItem(name, 0);
    const indexKey = `${item.hasHangul}/${item.hasKana}`;
    const index = indexes.get(indexKey) ?? indexProducts(item, products);

    indexes.set(indexKey, index);

    return Array.from(
      new Set([...findPossible(item, index), ...findByCompany(item)])
    )
      .sort((a, b) => a - b)
      .flatMap(position => toSameGear(item, products[position]) ?? []);
  };
};
