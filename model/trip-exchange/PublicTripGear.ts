import AppLanguage from '../l10n/AppLanguage';
import { getAppLanguage } from '../l10n/L10nRegistry';
import { getGroupForCategory } from '../gear/GearCategoryGroups';
import GearFilter from '../gear/GearFilter';
import { parseGearWeight } from '../gear/GearWeight';

const toText = (value: unknown) => {
  return typeof value === 'string' ? value : '';
};

/**
 * 공개 배낭 사본의 장비 한 개(DM-39 `public-trips/{bagId}.gears[]`).
 *
 * 원본 장비 문서의 표시 필드만 담긴 읽기 전용 값이다 — 메모·사진·사용 기록은 없다(TX-1).
 * 표시 이름·브랜드는 `Gear`와 같은 언어 규칙(L10N-13)을 따른다.
 */
class PublicTripGear {
  public static from(data: unknown): PublicTripGear | null {
    if (typeof data !== 'object' || data === null) {
      return null;
    }

    const record = data as Record<string, unknown>;
    const id = toText(record.id);

    if (!id) {
      return null;
    }

    return new PublicTripGear(
      id,
      toText(record.name),
      toText(record.nameKorean),
      toText(record.company),
      toText(record.companyKorean),
      toText(record.category),
      parseGearWeight(record.weight),
      record.isCustom === true
    );
  }

  private constructor(
    private readonly id: string,
    private readonly name: string,
    private readonly nameKorean: string,
    private readonly company: string,
    private readonly companyKorean: string,
    private readonly category: string,
    private readonly weight: number,
    private readonly custom: boolean
  ) {}

  public getId() {
    return this.id;
  }

  public getName() {
    return this.name;
  }

  public getNameKorean() {
    return this.nameKorean;
  }

  public getCompany() {
    return this.company;
  }

  public getCompanyKorean() {
    return this.companyKorean;
  }

  // ko는 한글 우선, en/ja는 영문 캐논컬 우선(L10N-13 — Gear.getDisplayName과 같은 규칙).
  public getDisplayName() {
    if (getAppLanguage() !== AppLanguage.Korean) {
      return this.name || this.nameKorean;
    }

    return this.nameKorean || this.name;
  }

  public getDisplayCompany() {
    if (getAppLanguage() !== AppLanguage.Korean) {
      return this.company || this.companyKorean;
    }

    return this.companyKorean || this.company;
  }

  public getCategory() {
    return this.category;
  }

  // 세분 카테고리를 1차 그룹으로 묶는다 — 카테고리별 무게 분해용(DM-4).
  public getGroupCategory(): GearFilter {
    return getGroupForCategory(this.category);
  }

  // 그램.
  public getWeight() {
    return this.weight;
  }

  public isCustom() {
    return this.custom;
  }

  /**
   * 복사(TX-9)에서 같은 커스텀 장비인지 가르는 키 — 이름·브랜드·무게. 언어와 무관하게 비교하려고
   * 한글 우선 표시값을 쓴다(커스텀 장비는 name·nameKorean에 같은 값을 넣는다 — CustomGear).
   */
  public getCustomMatchKey() {
    return toCustomMatchKey(
      this.nameKorean || this.name,
      this.companyKorean || this.company,
      this.weight
    );
  }
}

export const toCustomMatchKey = (
  name: string,
  company: string,
  weight: number
) => {
  return `${name.trim()}\u0000${company.trim()}\u0000${weight}`;
};

export default PublicTripGear;
