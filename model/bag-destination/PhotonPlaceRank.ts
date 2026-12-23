import { GeocodeResult } from './GeocodeResult';
import { getDistanceInMeters } from './GeoDistance';

// Photon 응답을 여행지 후보 목록으로 바꾸는 순수 함수(L10N-15 여행지 검색).

export interface PhotonProperties {
  name?: string;
  osm_key?: string;
  osm_value?: string;
  city?: string;
  county?: string;
  state?: string;
  country?: string;
}

export interface PhotonFeature {
  geometry?: { coordinates?: number[] };
  properties?: PhotonProperties;
}

interface Candidate {
  result: GeocodeResult;
  properties: PhotonProperties;
  rank: number;
}

// 이름이 같고 이 거리 안이면 같은 곳으로 본다 — 계곡이 자연 지형·지명으로 두 번 오거나
// 도로 하나가 구간마다 따로 오는 경우를 합친다.
const SAME_PLACE_METERS = 3000;

// 산·자연 지형·보호구역·트레일·산장·마을. 이 안에서는 Photon의 관련도 순서를 지킨다.
const RANK_DESTINATION = 0;
// 산길(track·path) — 등산로가 OSM 경로가 아니라 길로만 등록된 경우가 있어 시내 도로보다 위에 둔다.
const RANK_TRAIL_WAY = 1;
const RANK_OTHER = 2;
// 도로·건물·정류장·상점.
const RANK_URBAN = 3;

const SETTLEMENTS = new Set([
  'city',
  'town',
  'village',
  'hamlet',
  'municipality',
  'island',
  'region',
  'state',
]);
const TRAIL_WAYS = new Set(['path', 'track', 'footway', 'bridleway']);
const OUTDOOR_LEISURE = new Set(['nature_reserve', 'park']);
const OUTDOOR_TOURISM = new Set(['alpine_hut', 'wilderness_hut', 'camp_site']);
const OUTDOOR_BOUNDARIES = new Set(['national_park', 'protected_area']);
const OUTDOOR_WATERWAYS = new Set(['river', 'waterfall']);
const URBAN_KEYS = new Set([
  'highway',
  'building',
  'railway',
  'public_transport',
  'aeroway',
  'amenity',
  'shop',
  'office',
  'craft',
  'tourism',
]);

const getRank = ({
  osm_key: key = '',
  osm_value: value = '',
}: PhotonProperties): number => {
  if (
    key === 'natural' ||
    key === 'route' ||
    (key === 'place' && SETTLEMENTS.has(value)) ||
    (key === 'leisure' && OUTDOOR_LEISURE.has(value)) ||
    (key === 'tourism' && OUTDOOR_TOURISM.has(value)) ||
    (key === 'boundary' && OUTDOOR_BOUNDARIES.has(value)) ||
    (key === 'waterway' && OUTDOOR_WATERWAYS.has(value))
  ) {
    return RANK_DESTINATION;
  }

  if (key === 'highway' && TRAIL_WAYS.has(value)) {
    return RANK_TRAIL_WAY;
  }

  return URBAN_KEYS.has(key) ? RANK_URBAN : RANK_OTHER;
};

const joinRegion = (name: string, parts: (string | undefined)[]): string => {
  const unique = parts.filter(
    (part, index): part is string =>
      !!part && part !== name && parts.indexOf(part) === index
  );

  return unique.join(', ');
};

// 메타 한 줄은 주·나라. 주가 없는 나라(아이슬란드 등)는 군·시로 채운다.
const getRegion = (name: string, properties: PhotonProperties): string => {
  const { state, county, city, country } = properties;

  return joinRegion(name, [state || county || city, country]);
};

const getDetailedRegion = (
  name: string,
  { state, county, city, country }: PhotonProperties
): string => {
  return joinRegion(name, [city || county, state, country]);
};

const toCandidate = (feature: PhotonFeature): Candidate | null => {
  const properties = feature.properties ?? {};
  const name = properties.name?.trim();
  const [longitude, latitude] = feature.geometry?.coordinates ?? [];

  if (!name || !Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return null;
  }

  return {
    result: { name, latitude, longitude },
    properties,
    rank: getRank(properties),
  };
};

// 같은 시·군의 동명 도로는 구간이 멀어도 하나로 본다 — 목록에서 구분할 정보가 없다.
const isSamePlace = (a: Candidate, b: Candidate): boolean => {
  if (a.result.name.toLowerCase() !== b.result.name.toLowerCase()) {
    return false;
  }

  if (getDistanceInMeters(a.result, b.result) <= SAME_PLACE_METERS) {
    return true;
  }

  return (
    a.properties.osm_key === 'highway' &&
    b.properties.osm_key === 'highway' &&
    getDetailedRegion(a.result.name, a.properties) ===
      getDetailedRegion(b.result.name, b.properties)
  );
};

export const toRankedPlaces = (
  features: PhotonFeature[],
  limit: number
): GeocodeResult[] => {
  const places = features
    .map(toCandidate)
    .filter((candidate): candidate is Candidate => candidate !== null)
    // 정렬이 안정적이라 같은 등급 안에서는 Photon 관련도 순서가 남는다.
    .sort((a, b) => a.rank - b.rank)
    // 앞선(등급이 높은) 쪽을 남긴다.
    .filter(
      (candidate, index, sorted) =>
        !sorted
          .slice(0, index)
          .some(previous => isSamePlace(previous, candidate))
    )
    .slice(0, limit);

  const getKey = ({ result, properties }: Candidate): string =>
    `${result.name.toLowerCase()}|${getRegion(result.name, properties)}`;

  const counts = new Map<string, number>();

  places.forEach(place => {
    counts.set(getKey(place), (counts.get(getKey(place)) ?? 0) + 1);
  });

  return places.map(place => {
    const { result, properties } = place;
    // 주·나라까지 같은 동명 장소는 시·군을 더해 구분한다.
    const subtitle =
      (counts.get(getKey(place)) ?? 0) > 1
        ? getDetailedRegion(result.name, properties)
        : getRegion(result.name, properties);

    return subtitle ? { ...result, subtitle } : result;
  });
};
