import { DocumentData } from 'firebase/firestore';
import { toDate } from '../community/CommunityData';
import GearFilter from '../gear/GearFilter';
import PublicTripGear from './PublicTripGear';
import TripExchangeNightsBucket from './TripExchangeNightsBucket';
import TripExchangeSeason from './TripExchangeSeason';
import {
  formatNights,
  formatTripMonth,
  formatTripWeight,
  formatTripYearMonth,
} from './TripExchangeFormat';

// 카테고리별 무게 분해의 한 칸(TX-5) — 배낭 상세 요약(BagDetailSummaryView)과 같은 규칙.
export interface PublicTripCategoryShare {
  readonly category: string;
  readonly percentage: number;
}

// 배낭 상세 요약과 같은 `핵심 장비` 묶음(배낭·텐트·침낭·매트).
export const PUBLIC_TRIP_BASE_KEY = '__base__';
const BASE_CATEGORIES: string[] = [
  GearFilter.Backpack,
  GearFilter.Tent,
  GearFilter.SleepingBag,
  GearFilter.Mat,
];

// 목록 행 구성 줄(TX-4)에서 먼저 고르는 핵심 장비 그룹과 그 순서 — 텐트·침낭·매트·배낭.
const COMPOSITION_CORE_GROUPS: GearFilter[] = [
  GearFilter.Tent,
  GearFilter.SleepingBag,
  GearFilter.Mat,
  GearFilter.Backpack,
];

// 핵심 그룹이면 그 순서, 아니면 그 뒤 한 순위로 묶는다.
const getCompositionRank = (gear: PublicTripGear) => {
  const index = COMPOSITION_CORE_GROUPS.indexOf(gear.getGroupCategory());

  return index === -1 ? COMPOSITION_CORE_GROUPS.length : index;
};

// 일별 날씨 한 칸(DM-39 `weather[]`, TX-1) — 끝난 여행의 실제 날씨. 날짜는 없고 배열 순서가 일차다.
export interface PublicTripWeatherDay {
  readonly code: number;
  readonly tempMin: number;
  readonly tempMax: number;
  readonly precipSum: number | null;
  readonly windSpeedMax: number | null;
}

// 사본에 넣는 최대 일수(DM-39) — 그 이상은 잘못된 값으로 보고 자른다.
// 배열 순서가 곧 일차라, 형식이 어긋난 항목이 하나라도 있으면 일차가 밀리므로 날씨 전체를 버린다.
const WEATHER_MAX_DAYS = 14;

const isFiniteNumber = (value: unknown): value is number => {
  return typeof value === 'number' && Number.isFinite(value);
};

const toWeatherDays = (value: unknown): PublicTripWeatherDay[] => {
  if (!Array.isArray(value)) {
    return [];
  }

  const days: PublicTripWeatherDay[] = [];

  for (const day of value.slice(0, WEATHER_MAX_DAYS)) {
    if (!day || typeof day !== 'object') {
      return [];
    }

    const { code, tempMin, tempMax, precipSum, windSpeedMax } = day as Record<
      string,
      unknown
    >;

    if (!isFiniteNumber(code) || !isFiniteNumber(tempMin) || !isFiniteNumber(tempMax)) {
      return [];
    }

    days.push({
      code,
      tempMin,
      tempMax,
      precipSum: isFiniteNumber(precipSum) ? precipSum : null,
      windSpeedMax: isFiniteNumber(windSpeedMax) ? windSpeedMax : null,
    });
  }

  return days;
};

const toOptionalText = (value: unknown) => {
  return typeof value === 'string' && value !== '' ? value : null;
};

const isEnumValue = <T extends string>(
  values: Record<string, T>,
  value: unknown
): value is T => {
  return Object.values(values).includes(value as T);
};

/**
 * 공개 배낭 사본 한 건(DM-39 `public-trips/{bagId}`). 읽기 전용 — 함수만 쓴다.
 * 정확한 날짜·좌표·메모·사진·코스·예정 여행의 예보는 사본에 없다(TX-1).
 */
class PublicTrip {
  public static from(id: string, data: DocumentData): PublicTrip {
    const gears = Array.isArray(data.gears)
      ? data.gears.flatMap(gear => {
          const parsed = PublicTripGear.from(gear);

          return parsed ? [parsed] : [];
        })
      : [];

    return new PublicTrip(
      id,
      typeof data.ownerId === 'string' ? data.ownerId : '',
      typeof data.ownerName === 'string' ? data.ownerName : '',
      typeof data.name === 'string' ? data.name : '',
      toOptionalText(data.month),
      isEnumValue(TripExchangeSeason, data.season) ? data.season : null,
      typeof data.nights === 'number' ? data.nights : null,
      isEnumValue(TripExchangeNightsBucket, data.nightsBucket)
        ? data.nightsBucket
        : null,
      Number(data.totalWeight) || 0,
      gears,
      toOptionalText(data.campSpotName),
      toOptionalText(
        typeof data.locationName === 'string' ? data.locationName.trim() : null
      ),
      toOptionalText(data.campSpotId),
      toWeatherDays(data.weather),
      isFiniteNumber(data.commentCount) ? Math.max(0, data.commentCount) : 0,
      data.sharedAt ? toDate(data.sharedAt) : null,
      data.hidden === true
    );
  }

  private constructor(
    private readonly id: string,
    private readonly ownerId: string,
    private readonly ownerName: string,
    private readonly name: string,
    private readonly month: string | null,
    private readonly season: TripExchangeSeason | null,
    private readonly nights: number | null,
    private readonly nightsBucket: TripExchangeNightsBucket | null,
    private readonly totalWeight: number,
    private readonly gears: PublicTripGear[],
    private readonly campSpotName: string | null,
    // 동의 버전 2 이상 소유자의 여행에만 있다(TX-1) — 버전 1 사본은 null·빈 배열.
    private readonly locationName: string | null,
    private readonly campSpotId: string | null,
    private readonly weather: PublicTripWeatherDay[],
    // 삭제되지 않은 댓글·답글 수(TX-13) — 함수만 쓴다.
    private readonly commentCount: number,
    private readonly sharedAt: Date | null,
    private readonly hidden: boolean
  ) {}

  // 원본 배낭 id와 같다(DM-39 문서 id).
  public getId() {
    return this.id;
  }

  public getOwnerId() {
    return this.ownerId;
  }

  public getOwnerName() {
    return this.ownerName;
  }

  public getName() {
    return this.name;
  }

  public getSeason() {
    return this.season;
  }

  // 박 수(0 = 당일). 사본에 값이 없으면 null(TX-9 복사는 1박으로 둔다).
  public getNights(): number | null {
    return this.nights;
  }

  public getNightsBucket() {
    return this.nightsBucket;
  }

  public getCampSpotName() {
    return this.campSpotName;
  }

  public getCampSpotId() {
    return this.campSpotId;
  }

  // 여행지 표시 이름(TX-5) — 버전 2 사본의 `locationName`, 없으면 버전 1의 등록 박지 이름.
  public getLocationName() {
    return this.locationName ?? this.campSpotName;
  }

  // 일차 순서 날씨(TX-1) — 끝난 여행만. 없으면 빈 배열.
  public getWeatherDays() {
    return this.weather;
  }

  public getCommentCount() {
    return this.commentCount;
  }

  public getSharedAt() {
    return this.sharedAt;
  }

  public isHidden() {
    return this.hidden;
  }

  public getGears() {
    return this.gears;
  }

  public getGearCount() {
    return this.gears.length;
  }

  // 그램.
  public getTotalWeight() {
    return this.totalWeight;
  }

  public getWeightLabel() {
    return formatTripWeight(this.totalWeight);
  }

  public getNightsLabel() {
    return formatNights(this.nights);
  }

  /**
   * 목록 카드 메타(TX-4) — `1박 2일 · 1월 · 닉네임`. 무게는 카드가 따로 수치로 보인다.
   * 값이 없는 조각은 붙이지 않는다.
   */
  public getListMetaParts(): string[] {
    return [
      this.getNightsLabel(),
      formatTripMonth(this.month),
      this.ownerName,
    ].filter(Boolean);
  }

  // 상세 부제(TX-1) — `2026년 1월 · 1박 2일 · 닉네임`.
  public getDetailMetaParts(): string[] {
    return [
      formatTripYearMonth(this.month),
      this.getNightsLabel(),
      this.ownerName,
    ].filter(Boolean);
  }

  /**
   * 목록 카드(TX-4)의 주요 장비 — 핵심 장비(텐트·침낭·매트·배낭, 세분 카테고리는
   * 1차 그룹으로 묶는다) 먼저, 같은 순위 안에서는 무거운 순으로 최대 `limit`개.
   * 표시 이름이 비어 있는 장비는 고르지 않는다.
   */
  public getCompositionGears(limit: number): PublicTripGear[] {
    return this.getNamedGears()
      .map((gear, index) => ({ gear, index, rank: getCompositionRank(gear) }))
      .sort((left, right) => {
        if (left.rank !== right.rank) {
          return left.rank - right.rank;
        }

        if (left.gear.getWeight() !== right.gear.getWeight()) {
          return right.gear.getWeight() - left.gear.getWeight();
        }

        return left.index - right.index;
      })
      .slice(0, Math.max(0, limit))
      .map(entry => entry.gear);
  }

  // 목록 카드의 `외 N개` — 전체 장비 수에서 이름을 보인 장비를 뺀 나머지(TX-4).
  public getCompositionRemainingCount(limit: number): number {
    const shownCount = Math.min(
      Math.max(0, limit),
      this.getNamedGears().length
    );

    return this.gears.length - shownCount;
  }

  private getNamedGears(): PublicTripGear[] {
    return this.gears.filter(gear => gear.getDisplayName().trim() !== '');
  }

  // 카테고리별 무게 분해 — 보는 쪽이 장비 목록으로 계산한다(TX-1).
  public getCategoryShares(): PublicTripCategoryShare[] {
    const weights = new Map<string, number>();
    let total = 0;

    this.gears.forEach(gear => {
      const category: string = gear.getGroupCategory();
      const key = BASE_CATEGORIES.includes(category)
        ? PUBLIC_TRIP_BASE_KEY
        : category;

      weights.set(key, (weights.get(key) ?? 0) + gear.getWeight());
      total += gear.getWeight();
    });

    return Array.from(weights.entries())
      .map(([category, weight]) => ({
        category,
        percentage: total > 0 ? (weight / total) * 100 : 0,
      }))
      .sort((left, right) => right.percentage - left.percentage);
  }
}

export default PublicTrip;
