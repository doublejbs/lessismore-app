import Gear from '../gear/Gear';
import SearchFallbackKind from './SearchFallbackKind';

/** 원래 검색어 대신 찾은 말(SR-16·SR-17). */
export interface SearchFallback {
  readonly kind: SearchFallbackKind;
  // 안내에 보이는, 실제로 찾은 말.
  readonly text: string;
  // 요청에 넣은 검색어. 다음 페이지도 같은 요청으로 받아야 순서가 이어진다.
  readonly query: string;
}

export interface SearchFilters {
  category?: string;
  brands?: string[];
}

export interface SearchResult {
  readonly gears: Gear[];
  readonly hasMore: boolean;
  // null이면 원래 검색어로 찾은 결과다.
  readonly fallback: SearchFallback | null;
}
