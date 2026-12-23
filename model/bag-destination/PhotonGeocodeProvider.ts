import AppLanguage from '../l10n/AppLanguage';
import { getAppLanguage } from '../l10n/L10nRegistry';
import { GeocodeResult } from './GeocodeResult';
import { PhotonFeature, toRankedPlaces } from './PhotonPlaceRank';

// 해외판 여행지 검색 제공자(L10N-15) — OpenStreetMap 기반 Photon 공개 서버.
const PHOTON_URL = 'https://photon.komoot.io/api/';
const REQUEST_TIMEOUT_MS = 10000;
// 정렬·중복 제거로 줄어드는 만큼 넉넉히 받는다.
const REQUEST_LIMIT = 20;
const RESULT_LIMIT = 12;

// Photon은 ja를 지원하지 않는다 — default가 현지 표기(일본 지명은 일본어)를 준다.
const getPhotonLanguage = (): string => {
  return getAppLanguage() === AppLanguage.Japanese ? 'default' : 'en';
};

export const searchPhotonPlaces = async (
  name: string,
  signal: AbortSignal
): Promise<GeocodeResult[]> => {
  const controller = new AbortController();
  const handleAbort = () => controller.abort();
  const timer = setTimeout(handleAbort, REQUEST_TIMEOUT_MS);

  if (signal.aborted) {
    controller.abort();
  }

  signal.addEventListener('abort', handleAbort);

  try {
    const url = `${PHOTON_URL}?q=${encodeURIComponent(name)}&limit=${REQUEST_LIMIT}&lang=${getPhotonLanguage()}`;
    const res = await fetch(url, { signal: controller.signal });

    if (!res.ok) {
      throw new Error(`Photon 검색 실패: ${res.status}`); // l10n-ignore: 개발자 API 예외 메시지
    }

    const json = (await res.json()) as { features?: PhotonFeature[] } | null;

    if (!Array.isArray(json?.features)) {
      throw new Error('Photon 응답 형식 오류'); // l10n-ignore: 개발자 API 예외 메시지
    }

    return toRankedPlaces(json.features, RESULT_LIMIT);
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', handleAbort);
  }
};
