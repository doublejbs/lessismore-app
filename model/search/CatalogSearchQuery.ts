import { CatalogBrand } from '../gear-import/CatalogBrand';

/** 사용자가 친 말을 카탈로그 표기로 바꿔 함께 찾는 검색어(SR-14·SR-15). */
export interface CatalogSearchQuery {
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

// 장비 이름으로 보기 어려운 긴 글은 바꾸지 않는다.
export const MAX_QUERY_LENGTH = 100;

// 브랜드는 따옴표로 묶어 적힌 그대로만 찾는다. 함께 친 영문은 앞부분·오타까지 봐주는데, 그 말을 빼고
// 찾을 때 `hoka`가 `Hoja`를 데려오지 않게 한다.
export const getBrandText = ({ key, searchText }: CatalogBrand): string => {
  return searchText ?? `"${key}"`;
};

// 따옴표로 묶은 브랜드는 한 말로 센다.
export const splitSearchWords = (text: string): readonly string[] => {
  return text.match(/"[^"]+"|\S+/g) ?? [];
};
