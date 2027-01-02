import { SearchRequest, SearchResponse } from './CatalogSearchProtocol';

const CATALOG_SEARCH_URL =
  'https://asia-northeast3-lessismore-7e070.cloudfunctions.net/catalogSearch';

const TIMEOUT_MS = 10000;

// 서버가 받는 검색어 길이(SQ-6). 사용자가 친 말은 부르는 쪽이 더 짧게 자르고, 바꾼 검색어는 그보다 길어질 수 있다.
const MAX_REQUEST_QUERY_LENGTH = 512;

// 기억해 둘 응답 수. 둘러보기가 보유 표시를 맞추려고 받은 쪽을 모두 다시 읽으므로(최대 20쪽) 넉넉히 둔다.
const MAX_CACHED_RESPONSES = 100;

const isSearchResponse = (value: unknown): boolean => {
  const { hits, nbHits, page, nbPages } = (value ?? {}) as Partial<
    SearchResponse<unknown>
  >;

  return (
    Array.isArray(hits) &&
    hits.every(hit => typeof hit?.objectID === 'string') &&
    [nbHits, page, nbPages].every(Number.isFinite)
  );
};

/**
 * 검색 함수를 부른다(SQ-7). 장비 검색과 커뮤니티 검색이 하나를 같이 쓴다.
 *
 * 같은 요청은 앱을 켜 둔 동안 다시 보내지 않고, 받는 중이면 그 응답을 함께 기다린다. 실패는 기억하지 않는다.
 * 기억한 응답에 만료를 두지 않는다 — 쪽마다 다른 시점의 결과가 섞이면 같은 장비가 겹치거나 빠진다.
 */
class CatalogSearchClient {
  // 요청 본문 → 응답 본문. 글자로 두고 부를 때마다 새로 풀어, 받은 쪽이 결과를 고쳐도 다음 결과가 바뀌지 않는다.
  private readonly responses = new Map<string, string>();
  private readonly pending = new Map<string, Promise<string>>();

  public constructor(
    private readonly url: string = CATALOG_SEARCH_URL,
    private readonly timeoutMs: number = TIMEOUT_MS
  ) {}

  /** 첫 검색이 늦지 않게 함수를 깨운다. 결과를 기다리지 않고 실패도 무시한다. */
  public warm() {
    this.fetchText(`${this.url}?warm=1`).catch(() => {});
  }

  /** 결과는 `requests`와 같은 순서다. 시간 초과·서버 오류·모르는 모양의 응답은 던진다. */
  public async search<T>(
    requests: readonly SearchRequest[]
  ): Promise<SearchResponse<T>[]> {
    const body = JSON.stringify({
      // 서버는 긴 검색어를 거절한다. 그대로 보내면 다시 시도해도 늘 실패하므로 앞부분만 찾는다.
      requests: requests.map(request => ({
        ...request,
        query: request.query.slice(0, MAX_REQUEST_QUERY_LENGTH),
      })),
    });
    const text =
      this.takeCached(body) ?? (await this.load(body, requests.length));

    return JSON.parse(text).results;
  }

  // 방금 쓴 응답을 맨 뒤로 옮긴다. 넘칠 때는 오래 쓰지 않은 앞쪽부터 버린다.
  private takeCached(body: string): string | undefined {
    const text = this.responses.get(body);

    if (text !== undefined) {
      this.responses.delete(body);
      this.responses.set(body, text);
    }

    return text;
  }

  private async load(body: string, resultCount: number): Promise<string> {
    const pending = this.pending.get(body);

    if (pending) {
      return pending;
    }

    const loading = this.request(body, resultCount);

    this.pending.set(body, loading);

    try {
      return await loading;
    } finally {
      this.pending.delete(body);
    }
  }

  private async request(body: string, resultCount: number): Promise<string> {
    const text = await this.fetchText(this.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
    });
    const results: unknown = JSON.parse(text)?.results;

    if (
      !Array.isArray(results) ||
      results.length !== resultCount ||
      !results.every(isSearchResponse)
    ) {
      throw new Error('catalogSearch: unexpected response');
    }

    this.save(body, text);

    return text;
  }

  private save(body: string, text: string) {
    this.responses.set(body, text);

    if (this.responses.size > MAX_CACHED_RESPONSES) {
      const [oldest] = this.responses.keys();

      this.responses.delete(oldest);
    }
  }

  // 본문을 다 받을 때까지를 잰다. 취소가 먹지 않는 환경에서도 끝나도록 시간 초과를 따로 겨룬다.
  private async fetchText(url: string, init: RequestInit = {}) {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => {
        reject(new Error('catalogSearch: timeout'));
        controller.abort();
      }, this.timeoutMs);
    });
    const load = async () => {
      const response = await fetch(url, { ...init, signal: controller.signal });

      if (!response.ok) {
        throw new Error(`catalogSearch: ${response.status}`);
      }

      return response.text();
    };

    try {
      return await Promise.race([load(), timeout]);
    } finally {
      clearTimeout(timer);
    }
  }
}

export default CatalogSearchClient;
