import {
  collection,
  doc,
  DocumentData,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  Query,
  QueryConstraint,
  QueryDocumentSnapshot,
  startAfter,
  where,
} from 'firebase/firestore';
import Firebase from '../firebase/Firebase';
import PublicTrip from '../trip-exchange/PublicTrip';
import TripExchangeFilterValue from '../trip-exchange/TripExchangeFilterValue';
import {
  PUBLIC_TRIPS_COLLECTION,
  TRIP_EXCHANGE_PAGE_SIZE,
  TRIP_EXCHANGE_PREVIEW_QUERY_LIMIT,
} from '../trip-exchange/TripExchangeConstants';

// 다음 페이지를 읽을 커서 — 직전 페이지의 마지막 문서(startAfter).
export type PublicTripCursor = QueryDocumentSnapshot<DocumentData>;

export interface PublicTripPage {
  readonly trips: PublicTrip[];
  readonly cursor: PublicTripCursor | null;
  readonly hasMore: boolean;
}

/**
 * 공개 배낭 사본 읽기(DM-39 `public-trips`). **읽기만 한다** — 쓰기는 함수 몫이다(TX-8).
 *
 * 쿼리 모양은 DM-39에 적힌 복합 색인과 정확히 같아야 한다. `hidden`은 조건에 넣지 않고 호출측이
 * 거른다(숨김은 드물다).
 */
class TripExchangeStore {
  // 미리 보기(TX-12) 조회 결과 — 홈 섹션과 둘러보기가 앱 세션 동안 같은 결과를 나눠 쓴다.
  // 진행 중인 요청도 이 약속 하나라 동시에 불러도 한 번만 읽는다. 실패하면 비워 다음에 다시 읽는다.
  private previewRequest: Promise<PublicTrip[]> | null = null;
  // 미리 보기 잠금 카드의 전체 공유 여행 수(TX-12) — 같은 방식으로 앱 세션 동안 한 번만 센다.
  private totalCountRequest: Promise<number> | null = null;

  public constructor(private readonly firebase: Firebase) {}

  /**
   * 미리 보기(TX-12) — 최근 공유순 원본(거르기 전). 거르기(숨김·내 여행·차단)는 로그인·차단 목록이
   * 바뀔 때마다 달라지므로 호출측이 한다. `refresh`면 캐시를 버리고 새로 읽는다(당겨서 새로고침).
   */
  public async getPreviewTrips(refresh = false): Promise<PublicTrip[]> {
    if (refresh || !this.previewRequest) {
      const request = this.readPreview();

      this.previewRequest = request;
      request.catch(() => {
        if (this.previewRequest === request) {
          this.previewRequest = null;
        }
      });
    }

    return await this.previewRequest;
  }

  /**
   * 조건 없는 전체 공유 여행 수(TX-12 잠금 카드). 숨김·내 여행·차단 사용자까지 센 서버 값이라
   * 근사치다. 앱 세션 동안 캐시하고, 실패하면 비워 다음에 다시 센다.
   */
  public async getTotalTripCount(): Promise<number> {
    if (!this.totalCountRequest) {
      const request = this.countTrips({
        season: null,
        nightsBucket: null,
        maxWeight: null,
      });

      this.totalCountRequest = request;
      request.catch(() => {
        if (this.totalCountRequest === request) {
          this.totalCountRequest = null;
        }
      });
    }

    return await this.totalCountRequest;
  }

  // 목록(TX-4) — 무게 조건이 있으면 가벼운 순, 없으면 최근 공유순.
  public async getPage(
    filter: TripExchangeFilterValue,
    cursor: PublicTripCursor | null
  ): Promise<PublicTripPage> {
    return await this.readPage(this.getListConstraints(filter), cursor);
  }

  // 목록 위 요약의 개수(TX-4). 숨김·내 여행·차단 사용자까지 센 서버 값이다.
  public async countTrips(filter: TripExchangeFilterValue): Promise<number> {
    return await this.count(this.getListConstraints(filter));
  }

  // 장비별 여행(TX-10) — 이 장비가 담긴 공유 여행, 최근 공유순.
  public async getGearPage(
    gearId: string,
    cursor: PublicTripCursor | null
  ): Promise<PublicTripPage> {
    return await this.readPage(this.getGearConstraints(gearId), cursor);
  }

  // 여행 상세(TX-5). 사본이 없으면 null.
  public async getTrip(bagId: string): Promise<PublicTrip | null> {
    const snapshot = await getDoc(
      doc(this.firebase.getStore(), PUBLIC_TRIPS_COLLECTION, bagId)
    );

    if (!snapshot.exists()) {
      return null;
    }

    return PublicTrip.from(snapshot.id, snapshot.data());
  }

  // DM-39 / TX-12: `orderBy sharedAt desc limit 10` — 단일 필드 색인으로 충분하다.
  private async readPreview(): Promise<PublicTrip[]> {
    const snapshot = await getDocs(
      query(
        this.getCollection(),
        orderBy('sharedAt', 'desc'),
        limit(TRIP_EXCHANGE_PREVIEW_QUERY_LIMIT)
      )
    );

    // 오프라인이면 빈 캐시 스냅샷으로 끝날 수 있다 — 실패로 던져 세션 캐시에 남기지 않는다.
    if (snapshot.metadata.fromCache) {
      throw new Error('trip exchange preview served from cache');
    }

    return snapshot.docs.map(tripDoc =>
      PublicTrip.from(tripDoc.id, tripDoc.data())
    );
  }

  // DM-39: `[season ==] [nightsBucket ==] orderBy sharedAt desc` /
  //        `[season ==] [nightsBucket ==] totalWeight <= X orderBy totalWeight asc`
  private getListConstraints(filter: TripExchangeFilterValue) {
    const constraints: QueryConstraint[] = [];

    if (filter.season) {
      constraints.push(where('season', '==', filter.season));
    }

    if (filter.nightsBucket) {
      constraints.push(where('nightsBucket', '==', filter.nightsBucket));
    }

    if (filter.maxWeight !== null) {
      constraints.push(where('totalWeight', '<=', filter.maxWeight));
      constraints.push(orderBy('totalWeight', 'asc'));
    } else {
      constraints.push(orderBy('sharedAt', 'desc'));
    }

    return constraints;
  }

  // DM-39: `gearIds array-contains {id} orderBy sharedAt desc`
  private getGearConstraints(gearId: string): QueryConstraint[] {
    return [
      where('gearIds', 'array-contains', gearId),
      orderBy('sharedAt', 'desc'),
    ];
  }

  private async readPage(
    constraints: QueryConstraint[],
    cursor: PublicTripCursor | null
  ): Promise<PublicTripPage> {
    const pageQuery = query(
      this.getCollection(),
      ...constraints,
      ...(cursor ? [startAfter(cursor)] : []),
      limit(TRIP_EXCHANGE_PAGE_SIZE)
    );
    const snapshot = await getDocs(pageQuery);
    const docs = snapshot.docs;

    return {
      trips: docs.map(tripDoc => PublicTrip.from(tripDoc.id, tripDoc.data())),
      cursor: docs.length > 0 ? docs[docs.length - 1] : cursor,
      hasMore: docs.length === TRIP_EXCHANGE_PAGE_SIZE,
    };
  }

  private async count(constraints: QueryConstraint[]): Promise<number> {
    const countQuery: Query<DocumentData> = query(
      this.getCollection(),
      ...constraints
    );
    const snapshot = await getCountFromServer(countQuery);

    return snapshot.data().count;
  }

  private getCollection() {
    return collection(this.firebase.getStore(), PUBLIC_TRIPS_COLLECTION);
  }
}

export default TripExchangeStore;
