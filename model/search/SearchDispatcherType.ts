import Gear from '@/model/gear/Gear';
import {
  SearchFallback,
  SearchFilters,
  SearchResult,
} from '@/model/search/SearchResult';

interface SearchDispatcherType {
  register(gears: Gear[]): Promise<void>;
  // 저장이 확인돼야 끝나고, 실패하면 던진다.
  registerConfirmed(gear: Gear): Promise<void>;
  removeConfirmed(gear: Gear): Promise<void>;
  searchList(
    keyword: string,
    index: number,
    filters?: SearchFilters,
    fallback?: SearchFallback | null
  ): Promise<SearchResult>;
  // 창고에 있는 같은 장비. 없으면 null.
  getMyGear(id: string): Promise<Gear | null>;
  // 서버에서 읽은 창고 전체. 연결이 없으면 던진다.
  getMyGears(): Promise<Gear[]>;
  getTopSearches(): Promise<string[]>;
}

export default SearchDispatcherType;
