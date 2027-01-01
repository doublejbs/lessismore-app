import Gear from '@/model/gear/Gear';
import {
  SearchFallback,
  SearchFilters,
  SearchResult,
} from '@/model/search/SearchResult';
import GearStore from '@/model/store/GearStore';
import SearchStore from '@/model/search/SearchStore';
import app from '@/model/app/App';
import SearchDispatcherType from '@/model/search/SearchDispatcherType';

class SearchDispatcher implements SearchDispatcherType {
  public static new() {
    return new SearchDispatcher(app.getGearStore()!, app.getSearchStore()!);
  }

  private constructor(
    private readonly gearStore: GearStore,
    private readonly searchStore: SearchStore
  ) {}

  public async register(gears: Gear[]): Promise<void> {
    await this.gearStore.register(gears);
  }

  public async registerConfirmed(gear: Gear): Promise<void> {
    await this.gearStore.registerConfirmed(gear);
  }

  public async removeConfirmed(gear: Gear): Promise<void> {
    await this.gearStore.removeConfirmed(gear);
  }

  public async searchList(
    keyword: string,
    index: number,
    filters?: SearchFilters,
    fallback?: SearchFallback | null
  ): Promise<SearchResult> {
    return await this.searchStore.searchList(keyword, index, filters, fallback);
  }

  public async getMyGear(id: string): Promise<Gear | null> {
    return await this.gearStore.getUserGear(id);
  }

  public async getMyGears(): Promise<Gear[]> {
    return await this.searchStore.getMyGears();
  }

  public async getTopSearches(): Promise<string[]> {
    return await this.searchStore.getTopSearches();
  }
}

export default SearchDispatcher;
