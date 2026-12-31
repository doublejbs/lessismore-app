import {
  OFFICIAL_BRAND_ALIASES,
  OFFICIAL_BRANDS,
  OfficialBrand,
} from '../../constants/OfficialBrands';
import AppLanguage from '../l10n/AppLanguage';
import OfficialLinkKind from './OfficialLinkKind';
import OfficialLinkSource from './OfficialLinkSource';
import OfficialRegion from './OfficialRegion';

/**
 * 나라별 공식 링크 고르기(GD-5b).
 *
 * `app`을 import하지 않는 순수 모듈이다. 카탈로그 값은 크롤·스크립트가 쓴 것이라 형태를 믿지 않고
 * 전부 확인한 뒤 쓴다 — 잘못된 값은 후보에서 빠질 뿐 예외를 던지지 않는다.
 */

/** 카탈로그 `officialLinks`의 한 칸(DM-3). */
export interface OfficialLinkEntry {
  url: string;
  imageUrl?: string;
}

export type GearOfficialLinks = Partial<
  Record<OfficialRegion, OfficialLinkEntry>
>;

/** 이미지를 저장할 자리. `officialLinks`일 때만 나라 칸이 있다. */
export type OfficialLinkImageTarget =
  | { source: OfficialLinkSource.ProductUrl }
  | { source: OfficialLinkSource.OfficialLinks; region: OfficialRegion }
  | { source: OfficialLinkSource.None };

export interface OfficialLink {
  url: string;
  imageUrl?: string;
  kind: OfficialLinkKind;
  imageTarget: OfficialLinkImageTarget;
}

export interface OfficialLinkInput {
  language: AppLanguage;
  company: unknown;
  productUrl: unknown;
  productImageUrl: unknown;
  officialLinks: unknown;
}

// 제품 페이지와 공식 홈 모두 이 차례로 찾는다.
const REGION_ORDER: Readonly<
  Record<AppLanguage.English | AppLanguage.Japanese, readonly OfficialRegion[]>
> = {
  [AppLanguage.English]: [
    OfficialRegion.Us,
    OfficialRegion.Hq,
    OfficialRegion.Jp,
  ],
  [AppLanguage.Japanese]: [
    OfficialRegion.Jp,
    OfficialRegion.Hq,
    OfficialRegion.Us,
  ],
};

const RAB_HOST = 'rab.equipment';
const RAB_KOREAN_PATH = /^\/kr(\/|$)/i;

const MONTBELL_BRAND_KEY = 'montbell';
const MONTBELL_GLOBAL_HOST = 'montbell.com';
const MONTBELL_PRODUCT_PATH = /\/products\/detail\/(\d+)\/?$/;
const MONTBELL_PRODUCT_URL =
  'https://webshop.montbell.jp/goods/disp.php?product_id=';
// 2로 시작하는 품번은 해외 전용이라 일본 공식몰에 없다.
const MONTBELL_OVERSEAS_PREFIX = '2';

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null;
};

const toText = (value: unknown): string | undefined => {
  return typeof value === 'string' && value ? value : undefined;
};

const parseWebUrl = (value: unknown): URL | null => {
  if (typeof value !== 'string') {
    return null;
  }

  try {
    const parsed = new URL(value);

    const isWeb = ['https:', 'http:'].includes(parsed.protocol);

    // 계정 정보가 붙은 주소는 진짜 호스트를 가리는 데 쓰인다.
    return isWeb && !parsed.username && !parsed.password ? parsed : null;
  } catch {
    return null;
  }
};

/** 호스트가 같거나 그 하위 도메인인지. `evilrab.equipment`는 `rab.equipment`가 아니다. */
const matchesHost = (hostname: string, host: string): boolean => {
  // `rab.equipment.`처럼 끝에 점을 붙여도 같은 호스트다.
  const name = hostname.replace(/\.+$/, '');

  return name === host || name.endsWith(`.${host}`);
};

// `constructor` 같은 슬러그가 프로토타입 값을 집어 오지 않게 표의 고유 키만 본다.
const hasOwnKey = (table: object, key: string): boolean => {
  return Object.prototype.hasOwnProperty.call(table, key);
};

const getBrandKey = (company: unknown): string => {
  if (typeof company !== 'string') {
    return '';
  }

  const slug = company.toLowerCase().replace(/[^a-z0-9]/g, '');

  return hasOwnKey(OFFICIAL_BRAND_ALIASES, slug)
    ? (OFFICIAL_BRAND_ALIASES[slug] ?? slug)
    : slug;
};

const getBrand = (brandKey: string): OfficialBrand | undefined => {
  return hasOwnKey(OFFICIAL_BRANDS, brandKey)
    ? OFFICIAL_BRANDS[brandKey]
    : undefined;
};

/**
 * 주소가 그 브랜드의 공식 제품 사이트면 나라를 돌려준다.
 *
 * 가장 긴 호스트가 이긴다 — `us.scarpa.com`은 `scarpa.com`(본사)이 아니라 미국이다.
 */
const getProductRegion = (
  brand: OfficialBrand,
  url: URL
): OfficialRegion | undefined => {
  const hostname = url.hostname.toLowerCase();

  // Rab의 한국어 페이지는 어느 언어에서도 후보가 아니다.
  if (matchesHost(hostname, RAB_HOST) && RAB_KOREAN_PATH.test(url.pathname)) {
    return undefined;
  }

  const [longest] = Object.entries(brand.productHosts)
    .filter(([host]) => matchesHost(hostname, host))
    .sort(([a], [b]) => b.length - a.length);

  return longest?.[1];
};

const getStoredLink = (
  brand: OfficialBrand,
  officialLinks: unknown,
  region: OfficialRegion,
  productLink: OfficialLink | undefined
): OfficialLink | undefined => {
  const entry = isRecord(officialLinks) ? officialLinks[region] : undefined;

  if (!isRecord(entry)) {
    return undefined;
  }

  const parsed = parseWebUrl(entry.url);

  if (parsed?.protocol !== 'https:' || !getProductRegion(brand, parsed)) {
    return undefined;
  }

  // 검사한 주소를 그대로 연다. 원문을 쓰면 `\@`가 든 주소를 iOS가 다른 호스트로 읽는다.
  const url = parsed.href;
  const imageUrl =
    toText(entry.imageUrl) ??
    (productLink?.url === url ? productLink.imageUrl : undefined);

  return {
    url,
    ...(imageUrl ? { imageUrl } : {}),
    kind: OfficialLinkKind.ProductPage,
    imageTarget: { source: OfficialLinkSource.OfficialLinks, region },
  };
};

const getProductUrlLink = (
  productUrl: unknown,
  productImageUrl: unknown
): OfficialLink | undefined => {
  const url = toText(productUrl);

  if (!url) {
    return undefined;
  }

  const imageUrl = toText(productImageUrl);

  return {
    url,
    ...(imageUrl ? { imageUrl } : {}),
    kind: OfficialLinkKind.ProductPage,
    imageTarget: { source: OfficialLinkSource.ProductUrl },
  };
};

/** 몽벨 품번 규칙 — 닫혀 있는 `montbell.com` 대신 일본 공식몰의 같은 품번 페이지로 보낸다. */
const getMontbellLink = (
  brandKey: string,
  productUrl: unknown
): OfficialLink | undefined => {
  const parsed = parseWebUrl(productUrl);

  if (
    brandKey !== MONTBELL_BRAND_KEY ||
    !parsed ||
    !matchesHost(parsed.hostname.toLowerCase(), MONTBELL_GLOBAL_HOST)
  ) {
    return undefined;
  }

  const productId = MONTBELL_PRODUCT_PATH.exec(parsed.pathname)?.[1];

  if (!productId || productId.startsWith(MONTBELL_OVERSEAS_PREFIX)) {
    return undefined;
  }

  return {
    url: `${MONTBELL_PRODUCT_URL}${productId}`,
    kind: OfficialLinkKind.ProductPage,
    imageTarget: {
      source: OfficialLinkSource.OfficialLinks,
      region: OfficialRegion.Jp,
    },
  };
};

/** 화면 언어에 맞는 공식 링크. 보여 줄 것이 없으면 undefined — 브랜드 행을 숨긴다. */
export const selectOfficialLink = ({
  language,
  company,
  productUrl,
  productImageUrl,
  officialLinks,
}: OfficialLinkInput): OfficialLink | undefined => {
  if (language === AppLanguage.Korean) {
    return getProductUrlLink(productUrl, productImageUrl);
  }

  const brandKey = getBrandKey(company);
  const brand = getBrand(brandKey);

  if (!brand) {
    return undefined;
  }

  const regions = REGION_ORDER[language];
  const parsedProductUrl = parseWebUrl(productUrl);
  const productRegion = parsedProductUrl
    ? getProductRegion(brand, parsedProductUrl)
    : undefined;
  const productLink = getProductUrlLink(
    parsedProductUrl?.href,
    productImageUrl
  );

  for (const region of regions) {
    const link =
      getStoredLink(brand, officialLinks, region, productLink) ??
      (productRegion === region ? productLink : undefined) ??
      (region === OfficialRegion.Jp
        ? getMontbellLink(brandKey, productUrl)
        : undefined);

    if (link) {
      return link;
    }
  }

  const homeUrl = regions
    .map(region => brand.home[region])
    .find(url => Boolean(url));

  return homeUrl
    ? {
        url: homeUrl,
        kind: OfficialLinkKind.BrandHome,
        imageTarget: { source: OfficialLinkSource.None },
      }
    : undefined;
};
