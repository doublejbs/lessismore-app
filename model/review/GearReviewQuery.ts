import { getGearDisplayName } from '../gear/GearDisplayName';
import AppLanguage from '../l10n/AppLanguage';
import {
  buildBrandTokens,
  buildNameRequiredTokens,
  buildOverseasNameRequiredTokens,
  buildSearchPhrase,
} from './ReviewRelevance';
import { getReviewWord } from './ReviewSearchLocale';

export interface GearReviewSource {
  name: string;
  nameKorean: string;
  nameJapanese: string;
  company: string;
  companyKorean: string;
}

export interface GearReviewQuery {
  // 유튜브 검색어.
  videoQuery: string;
  // 구글 검색어.
  webQuery: string;
  requiredTokens: string[];
}

// 타입은 string이지만 Firestore 문서를 캐스팅으로 받으므로 undefined·숫자가 올 수 있다.
const toText = (value: unknown): string => {
  return typeof value === 'string' ? value.trim() : '';
};

const joinQuery = (parts: string[]): string => {
  return parts.filter(part => Boolean(part)).join(' ');
};

/**
 * 장비 외부 후기 검색어·필수 토큰(GD-6). **언어를 인자로 받는다** — 조회 도중 앱 언어가 바뀌어도
 * 한 조회의 검색어·토큰·캐시 문서가 같은 언어로 남는다.
 */
export const buildGearReviewQuery = (
  source: GearReviewSource,
  language: AppLanguage
): GearReviewQuery => {
  const company = toText(source.company);
  const companyKorean = toText(source.companyKorean);
  const name = toText(source.name);
  const displayName = getGearDisplayName(
    {
      name,
      nameKorean: toText(source.nameKorean),
      nameJapanese: toText(source.nameJapanese),
    },
    language
  );
  // 사이즈·성별까지 넣으면 검색이 과하게 좁아져 후보 자체가 사라진다(GD-6 실측). 판정에는 원본 이름을 쓴다.
  const searchName = buildSearchPhrase(displayName);
  const reviewWord = getReviewWord(language);
  const isKorean = language === AppLanguage.Korean;
  const brand = isKorean ? companyKorean || company : company || companyKorean;
  // 후기 낱말만 남은 검색어는 이 장비와 무관하다 — 이름·브랜드가 모두 비면 검색어도 비운다.
  const subject = joinQuery([brand, searchName]);
  const webQuery = subject ? joinQuery([subject, reviewWord]) : '';

  // ko 유튜브에는 `후기`를 넣지 않는다 — `추천 Top10 ... 후기 비교` 류 리스티클이 여러 장비에 공통으로
  // 붙는다. 한글 제조사가 아무도 쓰지 않는 음차인 경우가 많아 영문 제조사를 함께 넣는다(GD-6).
  const videoQuery = isKorean
    ? joinQuery([brand, company !== brand ? company : '', searchName])
    : webQuery;

  // 브랜드만 맞고 제품이 다른 결과를 막으려고 이름 토큰만 쓴다. 영문 이름을 함께 넘겨 어느 표기로 적힌
  // 제목이든 통과시킨다. 이름 토큰이 전부 비면 제조사 토큰으로 물러난다(GD-6).
  const names = [displayName, name];
  const nameTokens = isKorean
    ? buildNameRequiredTokens(names)
    : buildOverseasNameRequiredTokens(names);
  const requiredTokens =
    nameTokens.length > 0
      ? nameTokens
      : buildBrandTokens(isKorean ? [brand, company] : [brand]);

  return { videoQuery, webQuery, requiredTokens };
};
