import CatalogSearchClient from './CatalogSearchClient';
import { MAX_QUERY_LENGTH } from './CatalogSearchQuery';

class CommunitySearchStore {
  public constructor(private readonly searchClient: CatalogSearchClient) {}

  public async searchPosts(
    query: string,
    page: number
  ): Promise<{ postIds: string[]; hasMore: boolean; totalHits: number }> {
    const [response] = await this.searchClient.search<object>([
      {
        indexName: 'useless-community-posts',
        query: query.slice(0, MAX_QUERY_LENGTH),
        page,
        hitsPerPage: 20,
        filters: 'status:published',
      },
    ]);

    return {
      postIds: response.hits.map(hit => hit.objectID),
      hasMore: response.page + 1 < response.nbPages,
      totalHits: response.nbHits,
    };
  }
}

export default CommunitySearchStore;
