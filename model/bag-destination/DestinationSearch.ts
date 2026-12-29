import { makeAutoObservable, runInAction } from 'mobx';
import DestinationSearchStatus from './DestinationSearchStatus';
import { GeocodeResult } from './GeocodeResult';
import PlaceSearchService, {
  DEFAULT_PLACE_ATTRIBUTION,
} from './PlaceSearchService';
import { PlaceSearchResult } from './PlaceSearchResult';

/**
 * 해외판 여행지 이름 검색(L10N-15).
 * 제공자 정책이 자동완성을 금지하므로 `submit`·`retry`에서만 조회하고, 입력 중에는 아무것도 보내지 않는다.
 */
class DestinationSearch {
  public static new(service: PlaceSearchService) {
    return new DestinationSearch(service);
  }

  private query = '';
  private places: GeocodeResult[] = [];
  private status = DestinationSearchStatus.Idle;
  private attribution = DEFAULT_PLACE_ATTRIBUTION;
  // 가장 최근 요청의 번호. 번호가 바뀐 뒤 온 응답은 버린다(호출형 함수는 취소할 수 없다).
  private requestId = 0;

  private constructor(private readonly service: PlaceSearchService) {
    makeAutoObservable<DestinationSearch, 'service' | 'requestId'>(this, {
      service: false,
      requestId: false,
    });
  }

  public getQuery() {
    return this.query;
  }

  public getPlaces() {
    return this.places;
  }

  public getStatus() {
    return this.status;
  }

  public getAttribution() {
    return this.attribution;
  }

  public changeQuery(value: string) {
    const isSameKeyword = value.trim() === this.query.trim();

    this.query = value;

    // 앞뒤 공백만 바뀌면 결과와 진행 중인 조회를 그대로 둔다.
    if (isSameKeyword) {
      return;
    }

    this.cancel();
    this.places = [];
    this.status = value.trim()
      ? DestinationSearchStatus.NotSearched
      : DestinationSearchStatus.Idle;
  }

  // 조회 중이거나 이미 결과를 받은 검색어는 다시 조회하지 않는다.
  public submit() {
    if (
      this.status === DestinationSearchStatus.NotSearched ||
      this.status === DestinationSearchStatus.Failed
    ) {
      void this.search();
    }
  }

  public retry() {
    if (this.status === DestinationSearchStatus.Failed) {
      void this.search();
    }
  }

  // 진행 중인 요청의 응답을 버린다. 화면이 닫힐 때도 부른다.
  public cancel() {
    this.requestId += 1;
  }

  private async search() {
    this.cancel();
    this.status = DestinationSearchStatus.Searching;

    const requestId = this.requestId;

    try {
      const result = await this.service.search(this.query.trim());

      this.finish(requestId, DestinationSearchStatus.Loaded, result);
    } catch (error) {
      console.warn('해외 여행지 검색 실패:', error); // l10n-ignore: 개발자 로그
      this.finish(requestId, DestinationSearchStatus.Failed, null);
    }
  }

  private finish(
    requestId: number,
    status: DestinationSearchStatus,
    result: PlaceSearchResult | null
  ) {
    // 그 사이 입력이 바뀌었거나 화면이 닫혔으면 버린다.
    if (this.requestId !== requestId) {
      return;
    }

    runInAction(() => {
      this.status = status;
      this.places = result?.places ?? [];

      if (result) {
        this.attribution = result.attribution;
      }
    });
  }
}

export default DestinationSearch;
