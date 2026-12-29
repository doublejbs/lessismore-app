import Gear from '@/model/gear/Gear';
import { parseGearWeight } from '@/model/gear/GearWeight';
import { GearData } from '@/model/store/GearStore';
import { formatCatalogBrandName } from './CatalogBrandName';
import { CatalogProduct } from './CatalogGearMatcher';

/** 견줄 값과 저장할 카탈로그 장비 한 쌍(GE-10). */
export interface CatalogCandidate extends CatalogProduct {
  readonly gear: Gear;
}

export const toCatalogCandidate = (gear: Gear): CatalogCandidate => {
  return {
    id: gear.getId(),
    // `2.5`처럼 숫자로 저장된 이름이 있다.
    name: String(gear.getName() ?? ''),
    nameKorean: String(gear.getNameKorean()),
    nameJapanese: gear.getNameJapanese(),
    company: gear.getCompany(),
    companyKorean: gear.getCompanyKorean(),
    color: gear.getColor(),
    size: gear.getSize(),
    category: gear.getCategory(),
    weight: parseGearWeight(gear.getWeight()),
    gear,
  };
};

export const toWarehouseProduct = (gear: GearData): CatalogProduct => {
  return {
    id: gear.id,
    name: String(gear.name ?? ''),
    nameKorean: String(gear.nameKorean ?? ''),
    nameJapanese: gear.nameJapanese,
    company: gear.company ?? '',
    companyKorean: gear.companyKorean,
    color: gear.color,
    size: gear.size,
    category: gear.category,
    weight: parseGearWeight(gear.weight),
  };
};

/** 화면에 보일 `{브랜드} {제품명}`. */
export const getCandidateLabel = ({ gear }: CatalogCandidate): string => {
  return [
    formatCatalogBrandName(gear.getDisplayCompany()),
    gear.getDisplayName(),
  ]
    .filter(Boolean)
    .join(' ');
};

/** 카탈로그에서 담은 것과 같은 모양의 창고 장비. 무게와 추가한 때만 바꾼다(GE-10). */
export const toLinkedGear = (
  { gear }: CatalogCandidate,
  weight: number,
  createDate: number
): Gear => {
  return new Gear(
    gear.getId(),
    gear.getName(),
    gear.getCompany(),
    String(weight),
    true,
    false,
    gear.getCategory(),
    [],
    [],
    [],
    createDate,
    gear.getColor(),
    gear.getCompanyKorean(),
    gear.getNameKorean(),
    gear.getExtra()
  );
};
