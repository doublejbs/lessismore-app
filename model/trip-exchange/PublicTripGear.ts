import { getAppLanguage } from '../l10n/L10nRegistry';
import { getGearDisplayCompany, getGearDisplayName } from '../gear/GearDisplayName';
import { getGroupForCategory } from '../gear/GearCategoryGroups';
import GearFilter from '../gear/GearFilter';
import { parseGearWeight } from '../gear/GearWeight';
import {
  getGearTotalWeight,
  parseGearQuantity,
} from '../gear-quantity/GearQuantities';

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
      record.isCustom === true,
      // 서버 함수가 아직 싣지 않는 사본에는 없다 — 빈 문자열로 두고 영문 이름으로 떨어진다.
      toText(record.nameJapanese),
      parseGearQuantity(record.quantity)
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
    private readonly custom: boolean,
    private readonly nameJapanese: string,
    private readonly quantity: number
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

  public getNameJapanese() {
    return this.nameJapanese;
  }

  public getCompany() {
    return this.company;
  }

  public getCompanyKorean() {
    return this.companyKorean;
  }

  // Gear.getDisplayName과 같은 규칙(L10N-13).
  public getDisplayName() {
    return getGearDisplayName(
      {
        name: this.name,
        nameKorean: this.nameKorean,
        nameJapanese: this.nameJapanese,
      },
      getAppLanguage()
    );
  }

  public getDisplayCompany() {
    return getGearDisplayCompany(
      { company: this.company, companyKorean: this.companyKorean },
      getAppLanguage()
    );
  }

  public getCategory() {
    return this.category;
  }

  // 세분 카테고리를 1차 그룹으로 묶는다 — 카테고리별 무게 분해용(DM-4).
  public getGroupCategory(): GearFilter {
    return getGroupForCategory(this.category);
  }

  // 한 개 무게(g).
  public getWeight() {
    return this.weight;
  }

  public getQuantity() {
    return this.quantity;
  }

  // 수량을 곱한 무게(g, GQ-7).
  public getTotalWeight() {
    return getGearTotalWeight({ weight: this.weight, quantity: this.quantity });
  }

  public isCustom() {
    return this.custom;
  }

  // `/gear/{id}`를 가리키는 ID. 커스텀 장비는 카탈로그에 없으므로 undefined(TR-6).
  // 카탈로그 장비는 창고에 카탈로그 문서 ID 그대로 담기고 사본도 그 ID를 옮긴다.
  public getCatalogId(): string | undefined {
    return this.custom ? undefined : this.id;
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
