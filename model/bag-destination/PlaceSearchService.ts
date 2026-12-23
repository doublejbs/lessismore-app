import { Functions, getFunctions, httpsCallable } from 'firebase/functions';
import Firebase from '@/model/firebase/Firebase';
import AppLanguage from '@/model/l10n/AppLanguage';
import { getAppLanguage } from '@/model/l10n/L10nRegistry';
import NetworkStatus from '@/model/offline/NetworkStatus';
import { GeocodeResult } from './GeocodeResult';
import { PlaceSearchAttribution, PlaceSearchResult } from './PlaceSearchResult';

// 함수가 사는 곳(DM-41 — 서울 리전).
const FUNCTION_REGION = 'asia-northeast3';
const FUNCTION_NAME = 'searchPlaces';
// 콜드 스타트 + 서버가 제공자 호출을 한 줄로 세우는 시간을 기다린다.
const PLACE_SEARCH_TIMEOUT_MS = 20000;
// SDK 타임아웃은 로그인 토큰을 받아 온 뒤부터 센다 — 앱 타임아웃이 전체를 묶고, 이 값은 버려진 요청을 정리한다.
const CALLABLE_TIMEOUT_MS = PLACE_SEARCH_TIMEOUT_MS + 2000;
// 서버가 받는 검색어 길이 상한(DM-41).
export const PLACE_QUERY_MAX_LENGTH = 100;

// 응답 전이거나 응답의 출처가 깨졌을 때 쓰는 기본 출처. ODbL이 요구하는 고정 표기라 번역하지 않는다.
export const DEFAULT_PLACE_ATTRIBUTION: PlaceSearchAttribution = {
  text: '© OpenStreetMap contributors',
  url: 'https://www.openstreetmap.org/copyright',
};

interface SearchPlacesRequest {
  query: string;
  lang: AppLanguage.English | AppLanguage.Japanese;
}

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

const isCoordinate = (value: unknown, limit: number): value is number => {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    Math.abs(value) <= limit
  );
};

const toText = (value: unknown): string => {
  return typeof value === 'string' ? value.trim() : '';
};

const toPlace = (value: unknown): GeocodeResult | null => {
  if (!isRecord(value)) {
    return null;
  }

  const { latitude, longitude } = value;
  const name = toText(value.name);
  const subtitle = toText(value.subtitle);

  if (!name || !isCoordinate(latitude, 90) || !isCoordinate(longitude, 180)) {
    return null;
  }

  return { name, latitude, longitude, ...(subtitle ? { subtitle } : {}) };
};

const toAttribution = (value: unknown): PlaceSearchAttribution => {
  if (!isRecord(value)) {
    return DEFAULT_PLACE_ATTRIBUTION;
  }

  const text = toText(value.text);
  const url = toText(value.url);

  // 앱 밖으로 여는 링크라 https만 받는다.
  if (!text || !/^https:\/\/[^\s/]+\S*$/i.test(url)) {
    return DEFAULT_PLACE_ATTRIBUTION;
  }

  return { text, url };
};

// 모양이 틀린 장소는 건너뛴다. 하나도 쓸 수 없으면 "결과 없음"으로 속이지 않고 실패로 본다.
const toResult = (data: unknown): PlaceSearchResult => {
  if (!isRecord(data) || !Array.isArray(data.places)) {
    throw new Error('여행지 검색 응답 형식 오류'); // l10n-ignore: 개발자 API 예외 메시지
  }

  const places = data.places
    .map(toPlace)
    .filter((place): place is GeocodeResult => place !== null);

  if (data.places.length > 0 && places.length === 0) {
    throw new Error('여행지 검색 응답에 쓸 수 있는 장소가 없음'); // l10n-ignore: 개발자 API 예외 메시지
  }

  return { places, attribution: toAttribution(data.attribution) };
};

/**
 * 해외판 여행지 이름 검색(L10N-15) — Firebase 호출형 함수 `searchPlaces`(DM-41)를 부른다.
 * 실패(오프라인·한도 초과·제공자 오류·시간 초과·깨진 응답)는 던진다.
 * 호출형 함수는 취소할 수 없으므로 늦게 온 응답은 부르는 쪽이 버린다.
 */
class PlaceSearchService {
  // 처음 부를 때 만든다 — Firebase 초기화가 끝난 뒤여야 한다.
  private functions: Functions | null = null;

  public static new(firebase: Firebase, networkStatus: NetworkStatus) {
    return new PlaceSearchService(firebase, networkStatus);
  }

  private constructor(
    private readonly firebase: Firebase,
    private readonly networkStatus: NetworkStatus
  ) {}

  public async search(query: string): Promise<PlaceSearchResult> {
    if (this.networkStatus.isOffline()) {
      throw new Error('오프라인이라 여행지를 검색할 수 없음'); // l10n-ignore: 개발자 예외 메시지
    }

    return PlaceSearchService.withTimeout(this.request(query));
  }

  private async request(query: string): Promise<PlaceSearchResult> {
    const callable = httpsCallable<SearchPlacesRequest, unknown>(
      this.getFunctions(),
      FUNCTION_NAME,
      { timeout: CALLABLE_TIMEOUT_MS }
    );
    const response = await callable({
      query,
      lang:
        getAppLanguage() === AppLanguage.Japanese
          ? AppLanguage.Japanese
          : AppLanguage.English,
    });

    return toResult(response.data);
  }

  private static async withTimeout(
    request: Promise<PlaceSearchResult>
  ): Promise<PlaceSearchResult> {
    const timer: { id: ReturnType<typeof setTimeout> | null } = { id: null };
    const timeout = new Promise<never>((_resolve, reject) => {
      timer.id = setTimeout(() => {
        reject(new Error('여행지 검색 시간 초과')); // l10n-ignore: 개발자 예외 메시지
      }, PLACE_SEARCH_TIMEOUT_MS);
    });

    try {
      return await Promise.race([request, timeout]);
    } finally {
      if (timer.id !== null) {
        clearTimeout(timer.id);
      }
    }
  }

  private getFunctions(): Functions {
    if (!this.functions) {
      const firebaseApp = this.firebase.getFirebaseApp();

      if (!firebaseApp) {
        throw new Error('Firebase가 초기화되지 않음'); // l10n-ignore: 개발자 예외 메시지
      }

      this.functions = getFunctions(firebaseApp, FUNCTION_REGION);
    }

    return this.functions;
  }
}

export default PlaceSearchService;
