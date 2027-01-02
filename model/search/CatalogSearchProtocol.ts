/**
 * `catalogSearch` 함수와 주고받는 값(SQ-6). 여기 없는 필드를 보내면 서버가 요청 전체를 거절한다.
 * 모양은 바꾸기 전 검색 서버(Algolia)의 것을 따른다.
 */
export interface SearchRequest {
  readonly indexName: string;
  readonly query: string;
  readonly page?: number;
  // 0이면 장비 없이 건수(`nbHits`)만 받는다.
  readonly hitsPerPage?: number;
  // 안쪽 배열끼리는 OR, 바깥은 AND.
  readonly facetFilters?: readonly (readonly string[])[];
  readonly numericFilters?: readonly string[];
  readonly filters?: string;
  readonly optionalWords?: readonly string[];
  readonly queryType?: 'prefixNone';
  readonly minWordSizefor1Typo?: number;
  readonly minWordSizefor2Typos?: number;
  readonly ignorePlurals?: false | readonly 'en'[];
  readonly advancedSyntax?: boolean;
  readonly advancedSyntaxFeatures?: readonly 'exactPhrase'[];
  readonly removeWordsIfNoResults?: 'lastWords';
}

export type SearchHit<T> = T & { readonly objectID: string };

export interface SearchResponse<T> {
  readonly hits: SearchHit<T>[];
  readonly nbHits: number;
  readonly page: number;
  readonly nbPages: number;
  // `removeWordsIfNoResults`로 말을 뺐을 때만 온다.
  readonly queryAfterRemoval?: string;
}
