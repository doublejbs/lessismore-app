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
  serverTimestamp,
  setDoc,
  startAfter,
  updateDoc,
  where,
} from 'firebase/firestore';
import Firebase from '../firebase/Firebase';
import CommunityComment from '../community/CommunityComment';
import CommunityCommentDeletedReason from '../community/CommunityCommentDeletedReason';
import { toCommunityCommentData } from '../community/CommunityCommentParser';
import CommunityContentStatus from '../community/CommunityContentStatus';
import CommunityError from '../community/CommunityError';
import CommunityValidationError from '../community/CommunityValidationError';
import CommunityValidator from '../community/CommunityValidator';
import { CommunityReplyTarget } from '../community/CommunityData';
import PublicTrip from '../trip-exchange/PublicTrip';
import TripExchangeFilterValue from '../trip-exchange/TripExchangeFilterValue';
import {
  PUBLIC_TRIP_COMMENTS_COLLECTION,
  PUBLIC_TRIPS_COLLECTION,
  TRIP_EXCHANGE_COMMENT_PAGE_SIZE,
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

export interface PublicTripCommentPage {
  readonly comments: CommunityComment[];
  readonly cursor: PublicTripCursor | null;
  readonly hasMore: boolean;
}

/**
 * 공개 배낭 사본 읽기(DM-39 `public-trips`). 사본은 **읽기만 한다** — 쓰기는 함수 몫이다(TX-8).
 * 예외는 하위 `comments`(TX-13)다: 로그인 사용자가 질문·댓글을 쓰고 본인 것을 소프트 삭제한다.
 * `commentCount`는 함수가 관리하므로 여기서 건드리지 않는다.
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
   * 미리 보기(TX-12) — 최근 공유순 원본(거르기 전). 거르기(숨김·차단)는 로그인·차단 목록이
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
   * 조건 없는 전체 공유 여행 수(TX-12 잠금 카드). 숨김·차단 사용자까지 센 서버 값이라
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

  // 목록 위 요약의 개수(TX-4). 숨김·차단 사용자까지 센 서버 값이다.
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

  /**
   * 질문·댓글(TX-13) — 오래된 순 20개씩. 커뮤니티 댓글(CM-7)과 같은 쿼리 모양이다
   * (`status in [published, deleted]` + `createdAt asc`).
   */
  public async getCommentsPage(
    bagId: string,
    cursor: PublicTripCursor | null
  ): Promise<PublicTripCommentPage> {
    const pageSize = TRIP_EXCHANGE_COMMENT_PAGE_SIZE;
    const snapshot = await getDocs(
      query(
        this.getCommentsCollection(bagId),
        where('status', 'in', [
          CommunityContentStatus.Published,
          CommunityContentStatus.Deleted,
        ]),
        orderBy('createdAt', 'asc'),
        ...(cursor ? [startAfter(cursor)] : []),
        limit(pageSize + 1)
      )
    );
    const hasMore = snapshot.docs.length > pageSize;
    const visibleDocs = hasMore ? snapshot.docs.slice(0, pageSize) : snapshot.docs;

    return {
      comments: visibleDocs.map(item =>
        CommunityComment.from(toCommunityCommentData(item.id, item.data()))
      ),
      cursor: hasMore ? visibleDocs[visibleDocs.length - 1] : null,
      hasMore,
    };
  }

  /**
   * 질문·답글 작성(TX-13). 답글은 한 단계 — 답글에 답하면 같은 최상위 댓글의 답글로 저장한다(CM-7).
   * `authorName`은 규칙이 `users/{uid}.nickname`과 같기를 요구한다(커뮤니티와 같다).
   * 만든 댓글 id와 실제로 저장한 최상위 댓글 id를 돌려준다.
   */
  public async createComment(
    bagId: string,
    body: string,
    replyTarget: CommunityReplyTarget | null
  ): Promise<{ commentId: string; parentId: string | null }> {
    const userId = this.requireUserId();

    CommunityValidator.validateComment(body);

    let parentId: string | null = null;

    if (replyTarget) {
      const parentSnapshot = await getDoc(
        doc(this.getCommentsCollection(bagId), replyTarget.parentId)
      );

      if (!parentSnapshot.exists()) {
        throw new CommunityError(CommunityValidationError.CommentNotFound);
      }

      const parentData = parentSnapshot.data();

      parentId =
        typeof parentData.parentId === 'string' && parentData.parentId
          ? parentData.parentId
          : parentSnapshot.id;
    }

    const commentRef = doc(this.getCommentsCollection(bagId));
    const commentData: Record<string, unknown> = {
      status: CommunityContentStatus.Published,
      authorId: userId,
      authorName: this.firebase.getNickname(),
      body: body.trim(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    if (parentId && replyTarget) {
      commentData.parentId = parentId;
      commentData.mentionedUserId = replyTarget.mentionedUserId;
      commentData.mentionedUserName = replyTarget.mentionedUserName;
    }

    await setDoc(commentRef, commentData);

    return { commentId: commentRef.id, parentId };
  }

  // 본인 질문·답글 소프트 삭제(TX-13) — 작성자 표시·본문을 지운 자리표시로 바꾼다(CM-7).
  public async deleteComment(bagId: string, commentId: string) {
    this.requireUserId();

    await updateDoc(doc(this.getCommentsCollection(bagId), commentId), {
      status: CommunityContentStatus.Deleted,
      deletedReason: CommunityCommentDeletedReason.Author,
      body: '',
      authorName: '',
      updatedAt: serverTimestamp(),
    });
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

  private getCommentsCollection(bagId: string) {
    return collection(
      this.firebase.getStore(),
      PUBLIC_TRIPS_COLLECTION,
      bagId,
      PUBLIC_TRIP_COMMENTS_COLLECTION
    );
  }

  private requireUserId() {
    const userId = this.firebase.getUserId();

    if (!userId) {
      throw new CommunityError(CommunityValidationError.NotLoggedIn);
    }

    return userId;
  }
}

export default TripExchangeStore;
