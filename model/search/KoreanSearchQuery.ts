import { MAX_QUERY_LENGTH } from './CatalogSearchQuery';
import { findKoreanBrandName } from './KoreanBrandName';
import { KOREAN_MODEL_NAMES } from './KoreanModelNames';

// 뒤에 붙은 숫자·종류(`제너두2`)는 그대로 둔다.
const MODEL_PATTERNS = KOREAN_MODEL_NAMES.map(([from, to]) => {
  return [new RegExp(`(^|\\s)${from}`, 'g'), `$1${to}`] as const;
});

/**
 * 다르게 적은 한글 브랜드·모델 이름을 카탈로그 표기로 고친 검색어(SR-16). 고칠 것이 없으면 null이다.
 *
 * 원래 검색어가 0건일 때만 쓴다.
 */
export const toKoreanSearchQuery = (value: string): string | null => {
  const text = value.normalize('NFC').trim().replace(/\s+/g, ' ');

  if (text.length > MAX_QUERY_LENGTH) {
    return null;
  }

  // 모델 이름을 먼저 고친다 — 표에 있는 말을 브랜드로 짐작하지 않는다.
  const modelText = MODEL_PATTERNS.reduce((result, [pattern, to]) => {
    return result.replace(pattern, to);
  }, text);
  const brand = findKoreanBrandName(modelText);
  const corrected = brand?.isCorrected
    ? `${brand.name} ${brand.rest}`.trim()
    : modelText;

  return corrected === text ? null : corrected;
};
