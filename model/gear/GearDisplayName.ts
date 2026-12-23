import AppLanguage from '../l10n/AppLanguage';

export interface GearNames {
  name?: string | undefined;
  nameKorean?: string | undefined;
  nameJapanese?: string | undefined;
}

export interface GearCompanies {
  company?: string | undefined;
  companyKorean?: string | undefined;
}

/**
 * 언어별 장비 표시 이름(L10N-13) — 표시 규칙의 단일 지점.
 * ko는 한글, en은 영문 캐논컬, ja는 일본어 이름을 우선하고 없으면 영문·한글로 떨어진다.
 */
export const getGearDisplayName = (
  { name, nameKorean, nameJapanese }: GearNames,
  language: AppLanguage
): string => {
  if (language === AppLanguage.Korean) {
    return (nameKorean || name) ?? '';
  }

  if (language === AppLanguage.Japanese) {
    return (nameJapanese || name || nameKorean) ?? '';
  }

  return (name || nameKorean) ?? '';
};

// 언어별 브랜드 표시 — ko는 한글, 그 밖은 영문 우선(L10N-13).
export const getGearDisplayCompany = (
  { company, companyKorean }: GearCompanies,
  language: AppLanguage
): string => {
  if (language === AppLanguage.Korean) {
    return (companyKorean || company) ?? '';
  }

  return (company || companyKorean) ?? '';
};
