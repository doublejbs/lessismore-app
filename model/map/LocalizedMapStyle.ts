import AppLanguage from '@/model/l10n/AppLanguage';
import { localizeMapStyle, MapStyleJson } from './MapStyleLabels';
import { MAP_STYLE_URL } from './MapStyle';

// 스타일을 기다리는 동안 지도가 비어 있으므로 상한을 둔다. 넘기면 원본 URL로 그린다.
const STYLE_TIMEOUT_MS = 5000;

// 받는 중인 요청을 여러 지도가 함께 쓴다. 실패하면 비워 다음 지도가 다시 받는다.
let request: Promise<MapStyleJson> | null = null;

// 언어별로 바꿔 둔 스타일(JSON 문자열). 문자열이라 다시 그려도 지도가 스타일을 새로 싣지 않는다.
const localizedStyles = new Map<AppLanguage, string>();

const isMapStyleJson = (value: unknown): value is MapStyleJson =>
  typeof value === 'object' &&
  value !== null &&
  Array.isArray((value as { layers?: unknown }).layers);

const downloadStyle = async (signal: AbortSignal): Promise<MapStyleJson> => {
  const response = await fetch(MAP_STYLE_URL, { signal });

  if (!response.ok) {
    throw new Error(`지도 스타일 응답 ${response.status}`); // l10n-ignore: 개발자 예외 메시지
  }

  const style: unknown = await response.json();

  if (!isMapStyleJson(style)) {
    throw new Error('지도 스타일 형식 오류'); // l10n-ignore: 개발자 예외 메시지
  }

  return style;
};

const fetchStyle = async (): Promise<MapStyleJson> => {
  const controller = new AbortController();
  const timer: { id: ReturnType<typeof setTimeout> | null } = { id: null };
  const timeout = new Promise<never>((_resolve, reject) => {
    timer.id = setTimeout(() => {
      reject(new Error('지도 스타일 시간 초과')); // l10n-ignore: 개발자 예외 메시지
      controller.abort();
    }, STYLE_TIMEOUT_MS);
  });

  try {
    return await Promise.race([downloadStyle(controller.signal), timeout]);
  } finally {
    if (timer.id !== null) {
      clearTimeout(timer.id);
    }
  }
};

// 이미 바꿔 둔 스타일. 없으면 `null` — `loadLocalizedMapStyle`로 받는다.
export const getLoadedMapStyle = (language: AppLanguage): string | null =>
  localizedStyles.get(language) ?? null;

/**
 * 라벨을 앱 언어로 바꾼 지도 스타일(L10N-15). 앱을 켠 동안 원본은 한 번만 받는다.
 * 받지 못하면 원본 URL을 돌려주고 그 결과는 저장하지 않는다. 오프라인 팩·정적 썸네일·3D 리플레이는 이 함수를
 * 쓰지 않고 URL 그대로다(팩이 URL에 묶여 있다 — MAP-1).
 */
export const loadLocalizedMapStyle = async (
  language: AppLanguage
): Promise<string> => {
  const loaded = getLoadedMapStyle(language);

  if (loaded) {
    return loaded;
  }

  try {
    request ??= fetchStyle();

    const localized = JSON.stringify(
      localizeMapStyle(await request, language)
    );

    localizedStyles.set(language, localized);

    return localized;
  } catch (error) {
    request = null;
    console.warn('지도 스타일을 앱 언어로 바꾸지 못함:', error); // l10n-ignore: 개발자 로그

    return MAP_STYLE_URL;
  }
};
