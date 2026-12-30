import { runTransaction, writeBatch } from '@firebase/firestore';
import dayjs, { Dayjs } from 'dayjs';
import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  CollectionReference,
  deleteField,
  doc,
  DocumentData,
  DocumentReference,
  FieldPath,
  FieldValue,
  getDoc,
  getDocs,
  deleteDoc,
  query,
  QuerySnapshot,
  updateDoc,
  where,
} from 'firebase/firestore';
import Gear, { toGearExtra, toOwnerGearExtra } from '../gear/Gear';
import { getGroupForCategory } from '../gear/GearCategoryGroups';
import GearFilter from '../gear/GearFilter';
import { parseGearWeight } from '../gear/GearWeight';
import Firebase from '../firebase/Firebase';
import { GearData } from './GearStore';
import BagItem from '../bag/BagItem';
import OrderType from '../order/OrderType';
import {
  compareByCodePoint,
  getBagComparator,
} from '../order/BagOrderComparators';
import app from '../app/App';
import { BagLocation } from '../bag-destination/BagLocation';
import { BagActivitySummary } from '../bag/BagActivitySummary';
import { WeatherSnapshot } from '../weather/WeatherTypes';
import GearRole from '../gear-role/GearRole';
import {
  GearRoleChange,
  GearRoleMap,
  parseGearRoles,
  pickGearRoles,
  toGearRolesField,
  toStoredGearRoles,
} from '../gear-role/GearRoles';
import {
  GearQuantityChange,
  GearQuantityMap,
  getGearQuantity,
  parseGearQuantities,
  toGearQuantitiesField,
} from '../gear-quantity/GearQuantities';
import { getWeightSum } from '../weight/WeightBreakdown';
import BagGearField from './BagGearField';
import { readStoredGears } from './BagGearReader';
import {
  getChangedBagWeight,
  getStoredGearsWeight,
  toClearGearFieldUpdates,
  toGearQuantityUpdates,
} from './BagGearUpdates';
import { notifyLateBagSave } from './BagSaveSignal';
import BagWriteQueue from './BagWriteQueue';

// Firestore `in` 쿼리 값 상한(30개). 초과분은 청크로 나눠 조회한다(DM-25).
const IN_QUERY_CHUNK_SIZE = 30;

// 여행 생성 배치 하나에 담는 장비 수 — 여행·사용자 문서 쓰기 2건을 더해도 Firestore 배치 한도(500) 안이다.
const CREATE_GEAR_CHUNK_SIZE = 450;

// `gearRoles` 안의 장비 키만 고치는 `update` 인자. 장비 ID에 점이 있어도 경로가 갈라지지 않게
// 문자열이 아니라 FieldPath로 가리킨다.
const toGearRoleUpdates = (
  changes: readonly GearRoleChange[]
): (FieldPath | FieldValue | GearRole)[] => {
  return changes.flatMap(({ gearId, role }) => [
    new FieldPath(BagGearField.Roles, gearId),
    role ?? deleteField(),
  ]);
};

class BagStore {
  // 담기·빼기와 수량·무게 저장을 여행마다 순서대로 처리한다(GQ-2).
  private readonly writeQueue = new BagWriteQueue(notifyLateBagSave);

  public constructor(private readonly firebase: Firebase) {}

  // order를 넘기지 않으면 기존 동작(최근 여행순)을 유지한다(BAG-6).
  public async getList(
    order: OrderType = OrderType.StartDateDesc
  ): Promise<BagItem[]> {
    try {
      return await this.getListOrThrow(order);
    } catch (e) {
      console.log(e);

      return [];
    }
  }

  // 조회 실패를 빈 목록과 구분해야 하는 호출부용(NT-9 재방문 리마인더 동기화) — 실패 시 throw한다.
  public async getListOrThrow(
    order: OrderType = OrderType.StartDateDesc
  ): Promise<BagItem[]> {
    // 배낭을 만든 적 없는 사용자 문서에는 bags 필드가 없다 — 조회 실패가 아니라 빈 목록이다.
    const bagIDs: string[] =
      (
        await getDoc(doc(this.getStore(), 'users', this.firebase.getUserId()))
      ).data()?.['bags'] ?? [];

    return (await this.getBags(bagIDs)).sort(getBagComparator(order));
  }

  // 내 여행 개수(첫 여행 가이드 대상 판정, OB-1). 사용자 문서 1건만 읽는다 — 조회 실패는 throw해
  // 호출측이 "0개"로 오인하지 않게 한다.
  public async getBagCountOrThrow(): Promise<number> {
    const bagIDs: unknown =
      (
        await getDoc(doc(this.getStore(), 'users', this.firebase.getUserId()))
      ).data()?.['bags'];

    return Array.isArray(bagIDs) ? bagIDs.length : 0;
  }

  public async getSharedBag(id: string, filters: GearFilter[]) {
    const bag = await getDoc(doc(this.getStore(), 'bag', id));
    if (bag.exists()) {
      const {
        name,
        weight,
        editDate,
        startDate,
        endDate,
        shared,
        reviewShared,
        gears,
        userId,
        gearQuantities,
      } = bag.data();

      // 링크 공유(shared) 또는 후기 첨부 공개(reviewShared) 둘 중 하나라도 true면 열람 허용(CS-8, DM-20).
      // 미공유는 호출측(읽기전용 뷰어)이 상태로 안내하므로 여기서 raw alert는 띄우지 않는다.
      if (!shared && !reviewShared) {
        throw new Error('Bag not shared');
      }

      if (gears.length === 0) {
        return {
          name,
          weight,
          editDate,
          startDate,
          endDate,
          gears: [],
          shared,
          reviewShared,
          gearQuantities: parseGearQuantities(gearQuantities),
        };
      } else {
        const warehouseGears = await this.getBagGears(userId, gears, filters);

        return {
          name,
          weight,
          editDate,
          startDate,
          endDate,
          shared,
          reviewShared,
          gearQuantities: parseGearQuantities(gearQuantities),
          gears: warehouseGears.length
            ? warehouseGears.map(gearData => {
                const {
                  id,
                  name,
                  company,
                  weight,
                  category = '',
                  useless,
                  used,
                  bags,
                  isCustom,
                  createDate,
                  color,
                  companyKorean,
                  nameKorean,
                } = gearData;

                return new Gear(
                  id,
                  name,
                  company,
                  weight,
                  true,
                  isCustom,
                  category,
                  useless,
                  used,
                  bags,
                  createDate,
                  color,
                  companyKorean,
                  nameKorean,
                  // **여기를 toOwnerGearExtra로 바꾸면 안 된다.** 공유 배낭은 소유자의
                  // 사용자 문서를 읽지만 **보는 사람은 제3자**(다른 계정·비로그인)라,
                  // 업로더 본인 화면이 아니다 — 사용자 업로드 사진을 읽는 순간 비공개 원칙이
                  // 깨지고 2026-07-28에 우려한 UGC 재유포 경로가 그대로 열린다
                  // (DataModel §1, BD-7). 사용자 문서를 읽는 경로 중 유일한 예외다.
                  toGearExtra(gearData)
                );
              })
            : [],
        };
      }
    } else {
      return null;
    }
  }

  public async getBagWithAllFilter(id: string) {
    return await this.getBag(id, [GearFilter.All]);
  }

  // `isLatest`가 false면 앞선 저장이 끝나기 전에 읽은 값이다.
  public async getBag(id: string, filters: GearFilter[]) {
    const isLatest = await this.waitForGearSaves(id);

    const bagIDs = (
      await getDoc(doc(this.getStore(), 'users', this.firebase.getUserId()))
    ).data()?.['bags'];

    if (!bagIDs.includes(id)) {
      window.alert('잘못된 접근입니다.'); // l10n-ignore: 웹 내부 잘못된 접근 방어 메시지
      throw new Error('Bag not found');
    }

    const {
      name,
      weight,
      gears,
      editDate,
      startDate,
      endDate,
      shared,
      memo,
      location,
      weather,
      activity,
      tripExchangeExcluded,
      gearRoles,
      gearQuantities,
    } = (await getDoc(doc(this.getStore(), 'bag', id))).data() as {
      name: string;
      weight: string;
      editDate: string;
      startDate: string;
      endDate: string;
      gears: string[];
      shared: boolean;
      memo?: string;
      location?: BagLocation;
      weather?: WeatherSnapshot;
      activity?: BagActivitySummary;
      tripExchangeExcluded?: boolean;
      gearRoles?: unknown;
      gearQuantities?: unknown;
    };

    if (gears.length === 0) {
      return {
        name,
        weight,
        editDate,
        startDate,
        endDate,
        gears: [],
        shared,
        memo: memo || '',
        location: location ?? null,
        weather: weather ?? null,
        activity: activity ?? null,
        tripExchangeExcluded: tripExchangeExcluded === true,
        gearRoles: parseGearRoles(gearRoles),
        gearQuantities: parseGearQuantities(gearQuantities),
        isLatest,
      };
    } else {
      const warehouseGears = await this.getBagGears(
        this.getUserID(),
        gears,
        filters
      );

      return {
        name,
        weight,
        editDate,
        startDate,
        endDate,
        shared,
        memo: memo || '',
        location: location ?? null,
        weather: weather ?? null,
        activity: activity ?? null,
        tripExchangeExcluded: tripExchangeExcluded === true,
        gearRoles: parseGearRoles(gearRoles),
        gearQuantities: parseGearQuantities(gearQuantities),
        gears: this.toOwnedGears(warehouseGears),
        isLatest,
      };
    }
  }

  /**
   * 진행 중인 담기·빼기·수량 저장이 끝난 뒤에 읽게 한다 — 여행 상세로 돌아왔을 때 옛 값을 읽지 않는다(GQ-2).
   * 너무 오래 걸려 기다리기를 그만뒀으면 false다.
   */
  public async waitForGearSaves(id: string): Promise<boolean> {
    return this.writeQueue.waitForIdle(id);
  }

  /** 여러 여행의 장비 목록·무게를 함께 고치는 저장을 앞선 저장 뒤에 실행한다(GQ-5). */
  public async runAfterGearSaves<T>(
    ids: readonly string[],
    task: () => Promise<T>
  ): Promise<T> {
    return this.writeQueue.run(ids, task);
  }

  /**
   * 본인 배낭 문서 원본. 사용자 문서의 배낭 목록과 배낭 문서를 병렬로 읽고, 목록에 없거나 문서가 없으면
   * 알럿 없이 `null` — 아래 본인 배낭 읽기들이 함께 쓴다.
   */
  private async readOwnedBagData(id: string): Promise<DocumentData | null> {
    await this.waitForGearSaves(id);

    const [userSnapshot, bagSnapshot] = await Promise.all([
      getDoc(doc(this.getStore(), 'users', this.getUserID())),
      getDoc(doc(this.getStore(), 'bag', id)),
    ]);
    const bagIDs = userSnapshot.data()?.['bags'];
    const bagData = bagSnapshot.data();

    if (!Array.isArray(bagIDs) || !bagIDs.includes(id) || !bagData) {
      return null;
    }

    return bagData;
  }

  /**
   * 배낭 1건과 담긴 장비를 함께 읽는다 (그룹 배낭 스냅샷 빌드용, GRP-5).
   *
   * `getBag`과 두 가지가 다르다.
   * - 접근 거부를 알럿으로 알리지 않고 `null`을 돌려준다. 그룹 스냅샷 동기화는 사용자가
   *   아무것도 누르지 않은 배경 작업이라 모달이 뜨면 안 된다(GRP-5 "조용히 연결 해제").
   * - `bag/{bagId}` 문서를 한 번만 읽는다(사용자 문서 읽기와 병렬).
   */
  public async getOwnedBagWithGears(
    id: string
  ): Promise<{
    bag: BagItem;
    gears: Gear[];
    gearQuantities: GearQuantityMap;
  } | null> {
    const bagData = await this.readOwnedBagData(id);

    if (!bagData) {
      return null;
    }

    const gearIDs: string[] = Array.isArray(bagData.gears) ? bagData.gears : [];
    const gearDataList = await this.getBagGears(this.getUserID(), gearIDs, [
      GearFilter.All,
    ]);

    return {
      bag: this.toBagItem(id, bagData),
      gears: this.toOwnedGears(gearDataList),
      gearQuantities: parseGearQuantities(bagData.gearQuantities),
    };
  }

  /**
   * 배낭 문서 1건만 읽는다 (그룹 만들기 미리 채우기, GRP-13). 장비는 읽지 않는다.
   * `getBag`과 달리 본인 배낭이 아니면 알럿 없이 `null` — 호출측이 빈 폼으로 연다.
   */
  public async getOwnedBag(id: string): Promise<BagItem | null> {
    const bagData = await this.readOwnedBagData(id);

    if (!bagData) {
      return null;
    }

    return this.toBagItem(id, bagData);
  }

  /**
   * 오프라인 저장(OF-1)용 원본 — 배낭 문서와 담긴 장비 문서를 **그대로** 읽는다. 모델로 바꾸지 않는
   * 이유는 스냅샷이 Firestore 문서를 직렬화해 두고 읽을 때 기존 팩토리로 되돌리기 때문이다(§4).
   * 본인 배낭이 아니면(목록에 없음) `null`.
   */
  public async getOfflineSource(
    id: string
  ): Promise<{ bag: DocumentData; gears: GearData[] } | null> {
    const bagData = await this.readOwnedBagData(id);

    if (!bagData) {
      return null;
    }

    const gearIDs: string[] = Array.isArray(bagData.gears) ? bagData.gears : [];
    const gears = await this.getBagGears(this.getUserID(), gearIDs, [
      GearFilter.All,
    ]);

    return { bag: bagData, gears };
  }

  // 오프라인 저장본(OF-5)의 장비 문서를 상세·패킹과 같은 Gear로 되돌린다(§4 — 오프라인용 모델을 따로 두지 않는다).
  public toOwnedGearsFromData(gearDataList: GearData[]): Gear[] {
    return this.toOwnedGears(gearDataList);
  }

  // 본인 배낭의 장비 문서를 Gear로 바꾼다.
  // 본인이 보는 본인 배낭이라 본인이 올린 장비 사진을 읽는다(BD-1, GD-13).
  // 복사돼 남은 카탈로그 크롤 URL은 Storage 경로 판별에서 걸러진다(§1).
  private toOwnedGears(gearDataList: GearData[]): Gear[] {
    return gearDataList.map(gearData => {
      const {
        id,
        name,
        company,
        weight,
        category = '',
        useless,
        used,
        bags,
        isCustom,
        createDate,
        color,
        companyKorean,
        nameKorean,
      } = gearData;

      return new Gear(
        id,
        name,
        company,
        weight,
        true,
        isCustom,
        category,
        useless,
        used,
        bags,
        createDate,
        color,
        companyKorean,
        nameKorean,
        toOwnerGearExtra(gearData, this.getUserID())
      );
    });
  }

  /**
   * 배낭에 담긴 장비를 읽는다. `in` 절 30개 상한(DM-25)을 넘기지 않도록 청크로 나눠
   * 병렬 조회한 뒤 병합하고, 기존 서버 쿼리와 같은 이름 오름차순으로 정렬한다.
   */
  private async getBagGears(
    userId: string,
    gearIDs: string[],
    filters: GearFilter[]
  ): Promise<GearData[]> {
    if (!gearIDs.length) {
      return [];
    }

    // bag.gears에 같은 ID가 중복으로 들어 있어도 장비가 두 번 나오지 않도록 먼저 제거한다.
    const uniqueGearIDs = Array.from(new Set(gearIDs));

    const snapshots = await this.getDocsByIDs(
      collection(this.getStore(), 'users', userId, 'gears'),
      uniqueGearIDs
    );

    const gearDataByID = new Map<string, GearData>();

    snapshots.forEach(snapshot => {
      snapshot.docs.forEach(doc => {
        gearDataByID.set(doc.id, {
          ...(doc.data() as GearData),
          id: doc.id,
        });
      });
    });

    // 세분 카테고리는 그룹으로 매핑해 비교한다(DM-4).
    // (기존 category.includes(filter)는 'tent_acc'.includes('tent') 같은 부분 문자열 오탐이 있었다.)
    const isAllFilter = filters.length === 1 && filters[0] === GearFilter.All;

    // 조회되지 않은 ID(삭제된 장비 참조)는 건너뛴다.
    return uniqueGearIDs
      .map(gearID => gearDataByID.get(gearID))
      .filter((gearData): gearData is GearData => !!gearData)
      .filter(gearData =>
        isAllFilter
          ? true
          : filters.some(
              filter => getGroupForCategory(gearData.category) === filter
            )
      )
      .sort(this.compareByNameAsc);
  }

  // 배낭 장비 표시 순서(배낭 상세·패킹·사용 기록·공유 배낭)는 기존 서버 쿼리의
  // orderBy('name','asc')를 그대로 유지한다. 청크 분할 후에는 청크마다 정렬이 따로 적용돼
  // 서버 정렬을 쓸 수 없으므로 병합 후 클라이언트에서 정렬한다(DM-25).
  // 비교는 Firestore 문자열 정렬(코드포인트 순)과 결과를 맞추기 위해 compareByCodePoint를 쓴다 —
  // localeCompare는 한글 로케일 규칙을 적용해 Firestore와 순서가 갈린다.
  // name이 없거나 빈 문자열인 문서는 뒤로 보낸다. 기존 orderBy('name')은 이런 문서를
  // 결과에서 아예 제외했지만, 목록에서 사라지는 것보다 뒤에 붙는 편이 낫다는 판단이다.
  private compareByNameAsc = (a: GearData, b: GearData): number => {
    const aName = a.name || '';
    const bName = b.name || '';

    if (!aName && !bName) {
      return 0;
    }

    if (!aName) {
      return 1;
    }

    if (!bName) {
      return -1;
    }

    const nameOrder = compareByCodePoint(aName, bName);

    // 이름이 같으면 Firestore orderBy 동률 규칙과 같이 문서 ID 오름차순으로 타이브레이크한다(DM-25).
    return nameOrder !== 0 ? nameOrder : compareByCodePoint(a.id, b.id);
  };

  // `in` 절 값 상한(DM-25)을 넘기지 않도록 ID를 청크로 나눠 병렬 조회한다.
  // 병합·가공은 호출측에서 한다.
  private async getDocsByIDs(
    collectionRef: CollectionReference<DocumentData, DocumentData>,
    ids: string[]
  ): Promise<QuerySnapshot<DocumentData, DocumentData>[]> {
    const chunks: string[][] = [];

    for (let i = 0; i < ids.length; i += IN_QUERY_CHUNK_SIZE) {
      chunks.push(ids.slice(i, i + IN_QUERY_CHUNK_SIZE));
    }

    return await Promise.all(
      chunks.map(chunk =>
        getDocs(query(collectionRef, where('__name__', 'in', chunk)))
      )
    );
  }

  private toBagItem(id: string, data: DocumentData): BagItem {
    const {
      name,
      weight,
      editDate,
      startDate,
      endDate,
      gears,
      packedGears,
      location,
      weather,
      activity,
      createdAt,
    } = data;

    return new BagItem(
      id,
      name,
      weight,
      dayjs(editDate),
      // 날짜 필드가 없으면 invalid Dayjs로 만들어 "날짜 없음"을 구분한다(GD-10 정렬·표시).
      startDate ? dayjs(startDate) : dayjs(''),
      endDate ? dayjs(endDate) : dayjs(''),
      gears ?? [],
      packedGears ?? [],
      location ?? null,
      weather ?? null,
      activity ?? null,
      createdAt ? dayjs(createdAt) : null
    );
  }

  public async add(name: string, startDate: Dayjs, endDate: Dayjs) {
    const docRef = await addDoc(collection(this.getStore(), 'bag'), {
      name,
      weight: 0,
      gears: [],
      editDate: new Date().toISOString(),
      // 생성 시 1회만 쓰고 갱신하지 않는다 — `최근 추가순` 정렬 기준(BAG-6, DM-5).
      createdAt: new Date().toISOString(),
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
      shared: false,
      userId: this.getUserID(),
    });

    await updateDoc(doc(this.getStore(), 'users', this.getUserID()), {
      bags: arrayUnion(docRef.id),
    });

    void app
      .getNotificationManager()
      ?.scheduleBagReminders(docRef.id, name, startDate, endDate);

    return docRef.id;
  }

  public async copy(
    id: string,
    name: string,
    startDate: Dayjs,
    endDate: Dayjs
  ) {
    await this.waitForGearSaves(id);

    const sourceRef = doc(this.getStore(), 'bag', id);
    const sourceSnap = await getDoc(sourceRef);

    if (!sourceSnap.exists()) {
      throw new Error('Bag document does not exist!');
    }

    const sourceData = sourceSnap.data();
    const gears: string[] = sourceData.gears || [];
    const weight = sourceData.weight ?? 0;

    const batch = writeBatch(this.getStore());
    const newBagRef = doc(collection(this.getStore(), 'bag'));

    batch.set(newBagRef, {
      name,
      weight,
      gears,
      // 장비 구분과 수량도 옮긴다(BW-4, GQ-5).
      ...toGearRolesField(
        pickGearRoles(parseGearRoles(sourceData.gearRoles), gears)
      ),
      ...toGearQuantitiesField(
        parseGearQuantities(sourceData.gearQuantities),
        gears
      ),
      editDate: new Date().toISOString(),
      // 복사도 새로 만든 배낭이므로 생성 시각을 남긴다(BAG-6).
      createdAt: new Date().toISOString(),
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
      shared: false,
      userId: this.getUserID(),
    });

    for (const gearId of gears) {
      const gearRef = doc(
        this.getStore(),
        'users',
        this.getUserID(),
        'gears',
        gearId
      );
      batch.update(gearRef, {
        bags: arrayUnion(newBagRef.id),
      });
    }

    batch.update(doc(this.getStore(), 'users', this.getUserID()), {
      bags: arrayUnion(newBagRef.id),
    });

    await batch.commit();

    void app
      .getNotificationManager()
      ?.scheduleBagReminders(newBagRef.id, name, startDate, endDate);

    return newBagRef.id;
  }

  /**
   * 남의 공유 배낭을 복사해 새 여행을 만든다(TX-9). 장비는 호출측이 이미 내 창고에 마련해 둔 id다.
   *
   * - 날짜는 호출측이 정한다(다가오는 토요일 + 원본 박수). 메모·`tripExchangeExcluded`는 쓰지 않는다.
   * - 장비 문서를 먼저 읽어 **실제로 있는 것만** 담는다 — 창고 등록이 일부 실패해도 없는 문서를
   *   갱신하다 배치 전체가 실패하지 않게(템플릿으로 만들기와 같은 방어). 담을 장비가 하나도 없으면
   *   여행을 만들지 않고 실패로 던진다(빈 여행을 남기지 않는다).
   * - 배낭 문서·장비 `bags`·사용자 `bags`를 한 배치로 쓴다(BD-8 복사와 같은 쓰기 범위).
   * - 만든 뒤 새 여행 만들기(`add`)·복사(`copy`)와 같이 출발 알림을 예약한다.
   * - `gearRoles`는 LighterPack 불러오기(BW-5)만 넘긴다. 남의 여행 담기는 기본값으로 시작한다(BW-4).
   * - `gearQuantities`는 둘 다 넘긴다(GQ-5·GQ-6).
   */
  public async createFromGears(
    name: string,
    gearIDs: string[],
    startDate: Dayjs,
    endDate: Dayjs,
    gearRoles: GearRoleMap = new Map(),
    gearQuantities: GearQuantityMap = new Map()
  ) {
    const userId = this.getUserID();
    const uniqueGearIDs = Array.from(new Set(gearIDs));
    const gearRefs = uniqueGearIDs.map(gearID =>
      doc(this.getStore(), 'users', userId, 'gears', gearID)
    );
    const gearSnapshots = await Promise.all(
      gearRefs.map(gearRef => getDoc(gearRef))
    );
    const existing = gearSnapshots.flatMap((snapshot, index) =>
      snapshot.exists()
        ? [
            {
              id: uniqueGearIDs[index],
              ref: gearRefs[index],
              weight: parseGearWeight(snapshot.data().weight),
              quantity: getGearQuantity(gearQuantities, uniqueGearIDs[index]),
              category: String(snapshot.data().category ?? ''),
            },
          ]
        : []
    );

    if (uniqueGearIDs.length > 0 && existing.length === 0) {
      throw new Error('No gear was copied to the warehouse');
    }

    const now = new Date().toISOString();
    const bagRef = doc(collection(this.getStore(), 'bag'));

    // 한 배치에 못 담는 장비는 여행 문서보다 먼저 연결한다 — 중간에 실패해도 장비가 덜 연결된 여행이 남지 않는다.
    const overflowRefs = existing
      .slice(CREATE_GEAR_CHUNK_SIZE)
      .map(gear => gear.ref);

    const batch = writeBatch(this.getStore());

    batch.set(bagRef, {
      name,
      weight: getWeightSum(existing),
      gears: existing.map(gear => gear.id),
      ...toGearRolesField(toStoredGearRoles(gearRoles, existing)),
      ...toGearQuantitiesField(
        gearQuantities,
        existing.map(gear => gear.id)
      ),
      editDate: now,
      // 생성 시각(BAG-6 `최근 추가순`).
      createdAt: now,
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
      shared: false,
      userId,
    });

    existing.slice(0, CREATE_GEAR_CHUNK_SIZE).forEach(gear => {
      batch.update(gear.ref, { bags: arrayUnion(bagRef.id) });
    });

    batch.update(doc(this.getStore(), 'users', userId), {
      bags: arrayUnion(bagRef.id),
    });

    try {
      await this.linkGearsToBag(overflowRefs, bagRef.id);
      await batch.commit();
    } catch (error) {
      this.unlinkGearsFromBag(overflowRefs, bagRef.id);

      throw error;
    }

    void app
      .getNotificationManager()
      ?.scheduleBagReminders(bagRef.id, name, startDate, endDate);

    return { bagId: bagRef.id, gearIDs: existing.map(gear => gear.id) };
  }

  private async linkGearsToBag(gearRefs: DocumentReference[], bagId: string) {
    for (
      let index = 0;
      index < gearRefs.length;
      index += CREATE_GEAR_CHUNK_SIZE
    ) {
      const batch = writeBatch(this.getStore());

      gearRefs.slice(index, index + CREATE_GEAR_CHUNK_SIZE).forEach(gearRef => {
        batch.update(gearRef, { bags: arrayUnion(bagId) });
      });

      await batch.commit();
    }
  }

  // 만들지 못한 여행 id를 장비에서 걷어낸다. 원래 오류를 바로 알리도록 기다리지 않는다.
  // 배치로 묶지 않는다 — 그새 지워진 장비 하나 때문에 나머지까지 되돌리지 못하면 안 된다.
  private unlinkGearsFromBag(gearRefs: DocumentReference[], bagId: string) {
    gearRefs.forEach(gearRef => {
      updateDoc(gearRef, { bags: arrayRemove(bagId) }).catch(error => {
        console.warn('실패한 여행의 장비 연결 되돌리기 실패:', error); // l10n-ignore: 개발자 로그
      });
    });
  }

  // 여행별로 둘러보기 공유에서 빼거나 되돌린다(TX-6, DM-39 `bag.tripExchangeExcluded`).
  public async updateTripExchangeExcluded(id: string, excluded: boolean) {
    await updateDoc(doc(this.getStore(), 'bag', id), {
      tripExchangeExcluded: excluded,
    });
  }

  /**
   * 바뀐 장비의 구분만 저장한다(BW-3). 다른 기기에서 바꾼 다른 장비는 덮어쓰지 않고, 그새 여행에서
   * 빠진 장비는 건너뛴다. `updateDoc`은 연결이 없으면 끝나지 않으므로 바로 실패하는 트랜잭션으로 쓴다.
   */
  public async updateGearRoles(id: string, changes: readonly GearRoleChange[]) {
    const bagRef = doc(this.getStore(), 'bag', id);

    await runTransaction(this.getStore(), async transaction => {
      const bagSnap = await transaction.get(bagRef);

      if (!bagSnap.exists()) {
        throw new Error('Bag document does not exist!');
      }

      const gearIDs = new Set<string>(bagSnap.data().gears ?? []);
      const [field, value, ...rest] = toGearRoleUpdates(
        changes.filter(({ gearId }) => gearIDs.has(gearId))
      );

      if (field instanceof FieldPath) {
        transaction.update(bagRef, field, value, ...rest);
      }
    });
  }

  /**
   * 바뀐 장비의 수량과 총 무게만 저장하고, 저장한 장비 ID를 돌려준다(GQ-2). 여행에 없는 장비는 건너뛴다.
   * `allGears`는 화면이 아는 장비다 — 문서에만 있는 장비의 무게는 따로 읽는다.
   */
  public async updateGearQuantities(
    id: string,
    changes: readonly GearQuantityChange[],
    allGears: readonly Gear[]
  ): Promise<string[]> {
    return this.writeQueue.run(id, async () => {
      const bagRef = doc(this.getStore(), 'bag', id);

      return runTransaction(this.getStore(), async transaction => {
        const bagSnap = await transaction.get(bagRef);

        if (!bagSnap.exists()) {
          throw new Error('Bag document does not exist!');
        }

        const { gears, gearQuantities } = bagSnap.data();
        const gearIDs = new Set<string>(gears ?? []);
        const includedChanges = changes.filter(({ gearId }) =>
          gearIDs.has(gearId)
        );

        if (includedChanges.length === 0) {
          return [];
        }

        const storedGears = await readStoredGears(
          transaction,
          gearIDs,
          allGears,
          gearId => this.getGearRef(gearId)
        );

        transaction.update(
          bagRef,
          'weight',
          getStoredGearsWeight(storedGears, gearQuantities, includedChanges),
          ...toGearQuantityUpdates(gearQuantities, includedChanges)
        );

        return includedChanges.map(({ gearId }) => gearId);
      });
    });
  }

  public async save(
    id: string,
    toAddGears: Gear[],
    toRemoveGears: Gear[],
    allGears: Gear[]
  ) {
    await this.writeQueue.run(id, () =>
      this.saveGears(id, toAddGears, toRemoveGears, allGears)
    );
  }

  private async saveGears(
    id: string,
    toAddGears: Gear[],
    toRemoveGears: Gear[],
    allGears: Gear[]
  ) {
    const bagRef = doc(this.getStore(), 'bag', id);

    try {
      await runTransaction(this.getStore(), async transaction => {
        // 1. 모든 읽기 작업을 먼저 수행
        const bagSnap = await transaction.get(bagRef);
        if (!bagSnap.exists()) {
          throw new Error('Bag document does not exist!');
        }

        // toAddGears 문서 읽기
        const addGearSnapPromises = toAddGears.map(gear => {
          const gearRef = doc(
            this.getStore(),
            'users',
            this.getUserID(),
            'gears',
            gear.getId()
          );
          return transaction.get(gearRef);
        });
        const addGearSnaps = await Promise.all(addGearSnapPromises);

        // toRemoveGears 문서 읽기
        const removeGearSnapPromises = toRemoveGears.map(gear => {
          const gearRef = doc(
            this.getStore(),
            'users',
            this.getUserID(),
            'gears',
            gear.getId()
          );
          return transaction.get(gearRef);
        });
        const removeGearSnaps = await Promise.all(removeGearSnapPromises);

        // 2. 데이터 처리
        const gears: string[] = bagSnap.data()?.gears || [];
        const gearsSet = new Set(gears);
        toAddGears.forEach(gear => gearsSet.add(gear.getId()));
        toRemoveGears.forEach(gear => gearsSet.delete(gear.getId()));

        // 뺀 장비의 구분과 수량을 지운다. 새로 담는 장비에 남은 옛 값(창고에서 지웠다 다시 담은 장비)도
        // 지워 기본값과 1개로 시작하게 한다(BW-4, GQ-5).
        const { gearRoles, gearQuantities } = bagSnap.data();
        const resetGearIds = [
          ...toRemoveGears.map(gear => gear.getId()),
          ...toAddGears
            .map(gear => gear.getId())
            .filter(gearId => !gears.includes(gearId)),
        ];

        // 화면이 모르는 장비의 무게까지 읽은 뒤에 쓴다.
        const storedGears = await readStoredGears(
          transaction,
          gearsSet,
          allGears,
          gearId => this.getGearRef(gearId)
        );

        // 3. 모든 쓰기 작업 수행
        // Update bag document
        transaction.update(
          bagRef,
          'gears',
          Array.from(gearsSet),
          'weight',
          getStoredGearsWeight(
            storedGears,
            gearQuantities,
            resetGearIds.map(gearId => ({ gearId, quantity: 1 }))
          ),
          ...toClearGearFieldUpdates(
            BagGearField.Roles,
            gearRoles,
            resetGearIds
          ),
          ...toClearGearFieldUpdates(
            BagGearField.Quantities,
            gearQuantities,
            resetGearIds
          )
        );

        // Update toAddGears documents
        addGearSnaps.forEach((gearSnap, index) => {
          if (gearSnap.exists()) {
            const gear = toAddGears[index];
            const gearRef = doc(
              this.getStore(),
              'users',
              this.getUserID(),
              'gears',
              gear.getId()
            );
            transaction.update(gearRef, {
              bags: arrayUnion(id),
            });
          }
        });

        // Update toRemoveGears documents
        removeGearSnaps.forEach((gearSnap, index) => {
          if (gearSnap.exists()) {
            const gear = toRemoveGears[index];
            const gearRef = doc(
              this.getStore(),
              'users',
              this.getUserID(),
              'gears',
              gear.getId()
            );
            transaction.update(gearRef, {
              bags: arrayRemove(id),
              used: arrayRemove(id),
              useless: arrayRemove(id),
            });
          }
        });
      });
    } catch (e) {
      console.error('Transaction failed:', e);
      throw e;
    }
  }

  public async delete(id: string) {
    try {
      const bagRef = doc(this.getStore(), 'bag', id);
      const bagSnap = await getDoc(bagRef);

      if (bagSnap.exists()) {
        const bagData = bagSnap.data();
        const gears: string[] = bagData.gears || [];

        if (gears.length > 0) {
          const batch = writeBatch(this.getStore());

          for (const gearId of gears) {
            const gearRef = doc(
              this.getStore(),
              'users',
              this.getUserID(),
              'gears',
              gearId
            );
            batch.update(gearRef, {
              bags: arrayRemove(id),
              useless: arrayRemove(id),
              used: arrayRemove(id),
            });
          }
          await batch.commit();
        }
      }
      await deleteDoc(bagRef);
      await updateDoc(doc(this.getStore(), 'users', this.getUserID()), {
        bags: arrayRemove(id),
      });

      void app.getNotificationManager()?.cancelBagReminders(id);
      // 배낭을 지우면 오프라인 저장본(스냅샷·GPX·매니페스트 항목)도 함께 지운다(OF-2).
      void app.getOfflineTripStore()?.remove(id);
    } catch (e) {
      console.error('배낭 삭제 중 오류 발생:', e); // l10n-ignore: 개발자 로그
      throw e;
    }
  }

  public async addGear(bagId: string, gear: Gear) {
    await this.writeQueue.run(bagId, () => this.addGearToBag(bagId, gear));
  }

  private async addGearToBag(bagId: string, gear: Gear) {
    const bagRef = doc(this.getStore(), 'bag', bagId);
    const gearRef = doc(
      this.getStore(),
      'users',
      this.getUserID(),
      'gears',
      gear.getId()
    );

    try {
      await runTransaction(this.getStore(), async transaction => {
        const bagSnap = await transaction.get(bagRef);
        const gearSnap = await transaction.get(gearRef);

        if (!bagSnap.exists()) {
          throw new Error('Bag document does not exist!');
        }

        if (!gearSnap.exists()) {
          throw new Error('Gear document does not exist!');
        }

        const {
          weight: currentWeight,
          gears,
          gearRoles,
          gearQuantities,
        } = bagSnap.data();
        // 이미 담긴 장비면 목록도 무게도 그대로다.
        const isIncluded = (gears ?? []).includes(gear.getId());
        const resetGearIds = isIncluded ? [] : [gear.getId()];

        transaction.update(
          bagRef,
          'gears',
          arrayUnion(gear.getId()),
          'weight',
          getChangedBagWeight(
            currentWeight,
            isIncluded ? 0 : parseGearWeight(gear.getWeight())
          ),
          // `save`와 같이 새로 담는 장비에 남은 옛 구분과 수량을 지운다(BW-4, GQ-5).
          ...toClearGearFieldUpdates(
            BagGearField.Roles,
            gearRoles,
            resetGearIds
          ),
          ...toClearGearFieldUpdates(
            BagGearField.Quantities,
            gearQuantities,
            resetGearIds
          )
        );

        transaction.update(gearRef, {
          bags: arrayUnion(bagId),
        });
      });
    } catch (e) {
      console.error('배낭에 장비 추가 실패:', e); // l10n-ignore: 개발자 로그
      throw e;
    }
  }

  private getStore() {
    return this.firebase.getStore();
  }

  private getGearRef(gearId: string) {
    return doc(this.getStore(), 'users', this.getUserID(), 'gears', gearId);
  }

  private getUserID() {
    return this.firebase.getUserId();
  }

  // 배낭은 `in` 쿼리가 아니라 문서마다 getDoc으로 병렬 조회한다(DM-37).
  // 주인 조건이 걸린 list 규칙은 문서마다 평가돼서, 없는 ID가 하나라도 섞이거나 한 쿼리의
  // 문서 접근이 20을 넘으면 쿼리 전체가 거부된다. getDoc은 문서 하나씩 판정되므로 둘 다 해당하지 않는다.
  // 없는 문서는 건너뛰고, 그 밖의 실패(권한 거부 등)는 기존 쿼리처럼 호출 전체를 reject한다.
  // 결과는 입력 ID 순서를 따른다 — 정렬은 호출측이 한다(getListOrThrow의 getBagComparator).
  public async getBags(bagIDs: string[]): Promise<BagItem[]> {
    if (!bagIDs.length) {
      return [];
    }

    // 기존 `in` 쿼리처럼 같은 ID가 두 번 들어 있어도 배낭은 한 번만 나오게 한다.
    const uniqueBagIDs = Array.from(new Set(bagIDs));

    const snapshots = await Promise.all(
      uniqueBagIDs.map(bagID => getDoc(doc(this.getStore(), 'bag', bagID)))
    );

    return snapshots.flatMap(snapshot =>
      snapshot.exists() ? [this.toBagItem(snapshot.id, snapshot.data())] : []
    );
  }

  /**
   * 창고에서 고친 한 개 무게의 차이를 담긴 여행의 총 무게에 `차이 × 수량`으로 반영한다(GE-5, GQ-5).
   *
   * 여행 전부를 트랜잭션 하나로 고친다 — 일부만 반영되면 다시 저장할 때 그 여행에 차이가 두 번 더해진다.
   * 주인 없는 옛 여행도 고칠 수 있게 `weight`만 쓴다.
   */
  public async updateBagsWeight(
    bags: string[],
    gearId: string,
    weightDiff: number
  ) {
    await this.runAfterGearSaves(bags, async () => {
      // 없는 여행을 트랜잭션에서 읽으면 커밋이 규칙에 막힐 수 있어, 장비가 담긴 여행만 먼저 추린다.
      const bagSnaps = await Promise.all(
        Array.from(new Set(bags), bagId =>
          getDoc(doc(this.getStore(), 'bag', bagId))
        )
      );
      const bagRefs = bagSnaps
        .filter(bagSnap => (bagSnap.data()?.gears ?? []).includes(gearId))
        .map(bagSnap => bagSnap.ref);

      if (bagRefs.length === 0) {
        return;
      }

      // 여행 ID → 직전 시도가 쓴 무게. 커밋된 뒤 응답만 끊겨 다시 시도해도 두 번 더하지 않는다.
      const attemptedWeights = new Map<string, number>();

      await runTransaction(this.getStore(), async transaction => {
        const currentSnaps = await Promise.all(
          bagRefs.map(bagRef => transaction.get(bagRef))
        );

        currentSnaps.forEach(bagSnap => {
          const bagData = bagSnap.data();

          if (!bagData || !(bagData.gears ?? []).includes(gearId)) {
            return;
          }

          const quantity = getGearQuantity(
            parseGearQuantities(bagData.gearQuantities),
            gearId
          );
          const isApplied = attemptedWeights.get(bagSnap.id) === bagData.weight;
          const weight = getChangedBagWeight(
            bagData.weight,
            isApplied ? 0 : weightDiff * quantity
          );

          attemptedWeights.set(bagSnap.id, weight);
          transaction.update(bagSnap.ref, { weight });
        });
      });
    });
  }

  public async updateShared(id: string, userId: string, shared: boolean) {
    await updateDoc(doc(this.getStore(), 'bag', id), { shared, userId });
  }

  // 박지 후기 첨부 공개 플래그(CS-8, DM-20). 링크 공유 shared와 별개.
  public async updateReviewShared(
    id: string,
    userId: string,
    reviewShared: boolean
  ) {
    await updateDoc(doc(this.getStore(), 'bag', id), { reviewShared, userId });
  }

  public async updateName(id: string, name: string) {
    await updateDoc(doc(this.getStore(), 'bag', id), { name });
  }

  public async updateDates(id: string, startDate: string, endDate: string) {
    await updateDoc(doc(this.getStore(), 'bag', id), {
      startDate,
      endDate,
    });

    const bagSnap = await getDoc(doc(this.getStore(), 'bag', id));
    const name = bagSnap.data()?.name;

    if (typeof name === 'string') {
      void app
        .getNotificationManager()
        ?.scheduleBagReminders(id, name, dayjs(startDate), dayjs(endDate));
    }
  }

  public async updateMemo(id: string, memo: string) {
    await updateDoc(doc(this.getStore(), 'bag', id), { memo });
  }

  // 날씨 화면용 경량 조회: 문서 1회 읽기로 날짜·위치·날씨만.
  public async getBagWeatherData(id: string) {
    const data = (await getDoc(doc(this.getStore(), 'bag', id))).data() as
      | {
          startDate?: string;
          endDate?: string;
          location?: BagLocation;
          weather?: WeatherSnapshot;
        }
      | undefined;

    return {
      startDate: data?.startDate ?? null,
      endDate: data?.endDate ?? null,
      location: data?.location ?? null,
      weather: data?.weather ?? null,
    };
  }

  // 코스 그리기 기본 이름(RouteDraw RD-3)용 경량 조회 — 배낭 이름과 여행지 이름만 읽는다.
  public async getBagNaming(id: string) {
    const data = (await getDoc(doc(this.getStore(), 'bag', id))).data() as
      { name?: string; location?: BagLocation } | undefined;

    return {
      name: data?.name ?? null,
      locationName: data?.location?.name ?? null,
      // 코스 그리기 시작 카메라(RD-9 #2)가 여행지 좌표를 쓴다.
      location: data?.location ?? null,
    };
  }

  // 운동 기록 화면용 경량 조회(HA-3/HA-4): 문서 1회 읽기로 후보 조회에 필요한
  // 기간·여행지, 현재 연결 상태, 그리고 상세에서 "이 무게로 이만큼 걸었다"를 잇는 데
  // 쓰는 총 무게(g)를 가져온다. 배낭 상세 전체를 로드하지 않기 위한 경량 경로다.
  public async getBagActivityData(id: string) {
    const data = (await getDoc(doc(this.getStore(), 'bag', id))).data() as
      | {
          startDate?: string;
          endDate?: string;
          location?: BagLocation;
          weight?: number;
          activity?: BagActivitySummary;
        }
      | undefined;

    return {
      startDate: data?.startDate ?? null,
      endDate: data?.endDate ?? null,
      location: data?.location ?? null,
      weight: data?.weight ?? null,
      activity: data?.activity ?? null,
    };
  }

  // 운동 기록 연결(DM-22). 저장하는 건 허브 식별자와 표시용 요약뿐이며
  // 심박·경로 같은 원본 시계열은 절대 올리지 않는다(HA-5).
  public async updateActivity(id: string, activity: BagActivitySummary) {
    await updateDoc(doc(this.getStore(), 'bag', id), { activity });
  }

  // 연결 해제(HA-3). 빈 객체를 남기면 "연결됨"과 구분되지 않으므로 필드를 지운다.
  public async removeActivity(id: string) {
    await updateDoc(doc(this.getStore(), 'bag', id), {
      activity: deleteField(),
    });
  }

  // 여행지 저장(DST-6). 기존 문서를 먼저 읽어 좌표 변경 여부를 판단하고 한 번의 쓰기로 끝낸다.
  // 반환값은 호출자가 좌표 변경 여부와 저장 후 weather를 로컬 상태에 그대로 반영할 수 있게 한다.
  public async updateLocation(
    id: string,
    location: BagLocation
  ): Promise<{
    coordinatesChanged: boolean;
    weather: WeatherSnapshot | null;
  }> {
    const ref = doc(this.getStore(), 'bag', id);

    return await runTransaction(this.getStore(), async transaction => {
      const snapshot = await transaction.get(ref);
      const data = snapshot.data() as
        { location?: BagLocation; weather?: WeatherSnapshot } | undefined;

      // location/weather가 없는 기존 문서도 그대로 통과한다(좌표 변경 취급 → 아래 분기).
      const previousLocation = data?.location ?? null;
      const previousWeather = data?.weather ?? null;

      const coordinatesChanged =
        previousLocation === null ||
        previousLocation.latitude !== location.latitude ||
        previousLocation.longitude !== location.longitude;

      if (coordinatesChanged) {
        // 이전 위치의 날씨가 새 여행지 날씨처럼 보이지 않도록 location 저장과 캐시 제거를 같은 쓰기로 처리한다.
        // frozen 스냅샷도 예외 없이 제거하며 새 조회 결과가 저장되기 전까지 표시하지 않는다.
        transaction.update(ref, { location, weather: deleteField() });

        return { coordinatesChanged, weather: null };
      }

      if (previousWeather && previousWeather.locationName !== location.name) {
        const weather = {
          ...previousWeather,
          locationName: location.name,
        };

        // 좌표가 같으면 일별 캐시는 유지하고 표시명만 여행지 스냅샷과 동기화한다.
        transaction.update(ref, {
          location,
          'weather.locationName': location.name,
        });

        return { coordinatesChanged, weather };
      }

      // 박지 참조만 바뀌었거나 같은 여행지를 다시 선택한 경우에도 location 객체 전체를 교체해
      // 자유 위치의 campSpotId 제거와 동일 박지의 최신 이름·좌표 스냅샷 갱신을 보장한다.
      transaction.update(ref, { location });

      return { coordinatesChanged, weather: previousWeather };
    });
  }

  // 여행지 삭제(L10N-15). 좌표가 없어지면 날씨도 근거를 잃으므로 한 번의 쓰기로 함께 지운다(DST-6과 같은 원칙).
  // `updateDoc`은 연결이 없으면 끝나지 않아 화면이 저장 중에 갇힌다 — 연결이 없으면 실패하는 트랜잭션으로 쓴다.
  public async removeLocation(id: string) {
    const ref = doc(this.getStore(), 'bag', id);

    await runTransaction(this.getStore(), async transaction => {
      transaction.update(ref, {
        location: deleteField(),
        weather: deleteField(),
      });
    });
  }

  public async updateWeather(
    id: string,
    location: BagLocation,
    weather: WeatherSnapshot
  ): Promise<boolean> {
    const ref = doc(this.getStore(), 'bag', id);

    return await runTransaction(this.getStore(), async transaction => {
      const snapshot = await transaction.get(ref);
      const currentLocation = snapshot.data()?.location as
        BagLocation | undefined;

      if (
        !currentLocation ||
        currentLocation.latitude !== location.latitude ||
        currentLocation.longitude !== location.longitude ||
        currentLocation.name !== location.name
      ) {
        return false;
      }

      transaction.update(ref, { weather });

      return true;
    });
  }

  // 패킹 상태 필드(packedGears/packingStartedAt/packingCompletedAt)만 조회한다.
  public async getPackingState(id: string) {
    const bagSnap = await getDoc(doc(this.getStore(), 'bag', id));
    const data = bagSnap.data() as
      | {
          packedGears?: string[];
          packingStartedAt?: string;
          packingCompletedAt?: string;
        }
      | undefined;

    return {
      packedGears: data?.packedGears ?? [],
      packingStartedAt: data?.packingStartedAt,
      packingCompletedAt: data?.packingCompletedAt,
    };
  }

  // 패킹 진행 상태를 저장한다. packedGears 배열은 통째로 갱신하고,
  // 옵셔널 필드는 exactOptionalPropertyTypes를 위해 조건부 스프레드로만 넣는다.
  // packingCompletedAt 제거는 undefined 대입이 아니라 deleteField()로 처리한다.
  public async savePacking(
    id: string,
    packedGears: string[],
    options: {
      packingStartedAt?: string;
      packingCompletedAt?: string;
      removePackingCompletedAt?: boolean;
    } = {}
  ) {
    const { packingStartedAt, packingCompletedAt, removePackingCompletedAt } =
      options;

    await updateDoc(doc(this.getStore(), 'bag', id), {
      packedGears,
      ...(packingStartedAt !== undefined ? { packingStartedAt } : {}),
      ...(packingCompletedAt !== undefined ? { packingCompletedAt } : {}),
      ...(removePackingCompletedAt
        ? { packingCompletedAt: deleteField() }
        : {}),
    });
  }
}

export default BagStore;
