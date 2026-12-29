import DestinationNameKind from './DestinationNameKind';
import { Coordinate, getDistanceInMeters } from './GeoDistance';

// 이 안이면 아는 장소의 이름을 그대로 쓴다.
const SAME_PLACE_METERS = 500;
// 이 안이면 `{장소} 부근`이다.
const NEAR_PLACE_METERS = 30000;
// 이름이 이미 `부근`인 여행지는 이 안에서만 — 다시 저장할 때마다 원래 장소에서 멀어지지 않게.
const NEAR_NAME_METERS = 5000;
// 아는 장소가 없는데 이보다 넓게 보고 있으면 핀이 어디를 가리키는지 알 수 없다.
const MIN_SAVE_ZOOM = 8;
const COORDINATE_DIGITS = 3;
const COORDINATE_NAME_PATTERN = /^-?\d{1,2}\.\d{3}, -?\d{1,3}\.\d{3}$/;
// `부근` 문구에서 장소가 들어가는 자리.
const PLACE_TOKEN = '{{place}}';

// 이름을 아는 장소 — 고른 검색 결과와 저장된 여행지.
export interface DestinationAnchor extends Coordinate {
  name: string;
}

export interface DestinationDescription {
  kind: DestinationNameKind;
  name: string;
  // 이름의 근거가 된 장소. 좌표로 정했으면 `null`.
  anchor: DestinationAnchor | null;
  // 저장을 막고 검색·확대를 안내해야 하는지.
  isTooWide: boolean;
}

interface Params {
  target: Coordinate;
  zoom: number;
  // 앞에 있을수록 먼저 고른다(거리가 같을 때).
  anchors: readonly DestinationAnchor[];
  // 앱 언어의 `{장소} 부근` 문구.
  formatNear: (place: string) => string;
  // 모든 언어의 `{{place}} 부근` 문구 — 저장된 이름이 이미 부근인지 알아본다.
  nearTemplates: readonly string[];
}

const formatDegrees = (degrees: number): string => {
  const text = degrees.toFixed(COORDINATE_DIGITS);

  return Number(text) === 0 ? (0).toFixed(COORDINATE_DIGITS) : text;
};

export const formatCoordinate = ({ latitude, longitude }: Coordinate): string =>
  `${formatDegrees(latitude)}, ${formatDegrees(longitude)}`;

// 날짜 변경선을 넘겨 지도를 밀면 경도가 ±180을 벗어날 수 있다. 저장 전에 되돌린다.
export const normalizeCoordinate = ({
  latitude,
  longitude,
}: Coordinate): Coordinate => ({
  latitude,
  longitude:
    Math.abs(longitude) <= 180
      ? longitude
      : ((((longitude + 180) % 360) + 360) % 360) - 180,
});

// 이름이 `{장소} 부근`이면 장소만 꺼내고, 아니면 null.
const extractNearPlace = (
  name: string,
  nearTemplates: readonly string[]
): string | null => {
  for (const template of nearTemplates) {
    const [prefix = '', suffix = ''] = template.split(PLACE_TOKEN);

    if (
      name.length > prefix.length + suffix.length &&
      name.startsWith(prefix) &&
      name.endsWith(suffix)
    ) {
      return name.slice(prefix.length, name.length - suffix.length);
    }
  }

  return null;
};

const findNearest = (
  target: Coordinate,
  anchors: readonly DestinationAnchor[],
  getMaxMeters: (anchor: DestinationAnchor) => number
): DestinationAnchor | null => {
  let nearest: DestinationAnchor | null = null;
  let nearestMeters = Infinity;

  anchors.forEach(anchor => {
    const meters = getDistanceInMeters(target, anchor);

    if (meters <= getMaxMeters(anchor) && meters < nearestMeters) {
      nearest = anchor;
      nearestMeters = meters;
    }
  });

  return nearest;
};

// 해외판 여행지 이름(L10N-15) — 서버에 묻지 않고 이미 아는 장소와의 거리로만 정한다.
export const describeDestination = ({
  target,
  zoom,
  anchors,
  formatNear,
  nearTemplates,
}: Params): DestinationDescription => {
  const exact = findNearest(target, anchors, () => SAME_PLACE_METERS);

  if (exact) {
    return {
      kind: DestinationNameKind.Exact,
      name: exact.name,
      anchor: exact,
      isTooWide: false,
    };
  }

  // 좌표가 이름인 여행지는 `35.123, 139.456 부근`이 되므로 근거로 쓰지 않는다.
  const near = findNearest(
    target,
    anchors.filter(anchor => !COORDINATE_NAME_PATTERN.test(anchor.name)),
    anchor =>
      extractNearPlace(anchor.name, nearTemplates) === null
        ? NEAR_PLACE_METERS
        : NEAR_NAME_METERS
  );

  if (near) {
    return {
      kind: DestinationNameKind.Near,
      name: formatNear(
        extractNearPlace(near.name, nearTemplates) ?? near.name
      ),
      anchor: near,
      isTooWide: false,
    };
  }

  return {
    kind: DestinationNameKind.Coordinates,
    name: formatCoordinate(target),
    anchor: null,
    isTooWide: zoom < MIN_SAVE_ZOOM,
  };
};
