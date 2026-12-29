import AppLanguage from '@/model/l10n/AppLanguage';

// 글자 종류로만 판정한다(TR-2) — 서버를 부르지 않는다. Hermes 버전에 기대지 않게 `\p{Script}` 대신 범위를 쓴다.
const HANGUL_PATTERN = /[\u1100-\u11FF\u3131-\u318E\uA960-\uA97F\uAC00-\uD7FB]/;
// 가운뎃점(U+30FB)·장음(U+30FC)은 한국어·한자 글에도 쓰여 가나로 세지 않는다.
const KANA_PATTERN = /[\u3041-\u3096\u309D-\u309F\u30A1-\u30FA\u30FD-\u30FF\u31F0-\u31FF\uFF66-\uFF9D]/;
const HAN_PATTERN = /[\u3005\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]/;
const LATIN_PATTERN = /[A-Za-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u024F\u1E00-\u1EFF]/;

// ko·ja에서 라틴 문자만 있는 글은 이만큼은 돼야 버튼을 보인다 — `NEMO` 같은 제품명에 붙지 않게(TR-2).
const MIN_LATIN_WORDS = 3;

// 글의 언어. 글자가 없으면(이모지·숫자) null.
export const detectContentLanguage = (text: string): AppLanguage | null => {
  if (HANGUL_PATTERN.test(text)) {
    return AppLanguage.Korean;
  }

  if (KANA_PATTERN.test(text) || HAN_PATTERN.test(text)) {
    return AppLanguage.Japanese;
  }

  return LATIN_PATTERN.test(text) ? AppLanguage.English : null;
};

const countLatinWords = (text: string): number => {
  return text.split(/\s+/).filter(word => LATIN_PATTERN.test(word)).length;
};

// 글이 앱 언어와 다른 언어인지.
export const isForeignText = (text: string, language: AppLanguage): boolean => {
  const contentLanguage = detectContentLanguage(text);

  return contentLanguage !== null && contentLanguage !== language;
};

// 이 글 때문에 `번역 보기`를 보일지(TR-2).
export const shouldOfferTranslation = (
  text: string,
  language: AppLanguage
): boolean => {
  if (!isForeignText(text, language)) {
    return false;
  }

  return (
    detectContentLanguage(text) !== AppLanguage.English ||
    countLatinWords(text) >= MIN_LATIN_WORDS
  );
};
