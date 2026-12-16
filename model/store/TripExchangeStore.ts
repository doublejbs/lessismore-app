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
  public constructor(private readonly firebase: Firebase) {}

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
