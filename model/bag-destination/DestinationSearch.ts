import { makeAutoObservable, runInAction } from 'mobx';
import DestinationSearchStatus from './DestinationSearchStatus';
import { GeocodeResult } from './GeocodeResult';
import geocodeService, {
  GEOCODE_DEBOUNCE_MS,
  GEOCODE_MIN_QUERY_LENGTH,
} from './GeocodeService';

/**
 * 해외판 여행지 이름 검색(L10N-15).
 * 입력이 멈춘 뒤 400ms에 조회하고, 새 입력이 오면 이전 요청을 취소하며 늦게 온 응답은 버린다.
 */
class DestinationSearch {
  public static new() {
    return new DestinationSearch();
  }

  private query = '';
  private places: GeocodeResult[] = [];
  private status = DestinationSearchStatus.Idle;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private controller: AbortController | null = null;

  private constructor() {
    makeAutoObservable<DestinationSearch, 'timer' | 'controller'>(this, {
      timer: false,
      controller: false,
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

  public changeQuery(value: string) {
    const isSameKeyword = value.trim() === this.query.trim();

    this.query = value;

    // 앞뒤 공백만 바뀌면 다시 조회하지 않는다.
    if (isSameKeyword) {
      return;
    }

    this.cancel();
    this.places = [];

    if (value.trim().length < GEOCODE_MIN_QUERY_LENGTH) {
      this.status = DestinationSearchStatus.Idle;

      return;
    }

    this.status = DestinationSearchStatus.Searching;
    this.timer = setTimeout(() => {
      void this.search();
    }, GEOCODE_DEBOUNCE_MS);
  }

  public retry() {
    if (this.status !== DestinationSearchStatus.Failed) {
      return;
    }

    this.status = DestinationSearchStatus.Searching;
    void this.search();
  }

  // 대기 중인 조회와 진행 중인 요청을 모두 취소한다. 화면이 닫힐 때도 부른다.
  public cancel() {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }

    this.controller?.abort();
    this.controller = null;
  }

  private async search() {
    this.cancel();

    const controller = new AbortController();

    this.controller = controller;

    try {
      const places = await geocodeService.searchOverseasPlaces(
        this.query,
        controller.signal
      );

      this.finish(controller, DestinationSearchStatus.Loaded, places);
    } catch (error) {
      if (!controller.signal.aborted) {
        console.warn('해외 여행지 검색 실패:', error); // l10n-ignore: 개발자 로그
      }

      this.finish(controller, DestinationSearchStatus.Failed, []);
    }
  }

  private finish(
    controller: AbortController,
    status: DestinationSearchStatus,
    places: GeocodeResult[]
  ) {
    // 그 사이 입력이 바뀌었거나 화면이 닫혔으면 버린다.
    if (this.controller !== controller) {
      return;
    }

    runInAction(() => {
      this.controller = null;
      this.places = places;
      this.status = status;
    });
  }
}

export default DestinationSearch;
