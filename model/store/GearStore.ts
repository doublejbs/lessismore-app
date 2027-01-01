import {
  collection,
  doc,
  DocumentReference,
  DocumentSnapshot,
  type FirestoreError,
  getDoc,
  getDocs,
  getDocsFromServer,
  limit,
  query,
  runTransaction,
} from 'firebase/firestore';
import Firebase from '../firebase/Firebase';
import Gear, { toGearExtra, toOwnerGearExtra } from '../gear/Gear';
import { getGroupMembers } from '../gear/GearCategoryGroups';
import {
  addDoc,
  arrayRemove,
  deleteDoc,
  deleteField,
  orderBy,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  increment,
} from '@firebase/firestore';
import GearFilter from '../gear/GearFilter';
import { GearOfficialLinks } from '../gear/OfficialLink';
import OfficialRegion from '../gear/OfficialRegion';
import OrderType from '../order/OrderType';
import { moveUnweightedLast } from '../order/WeightOrder';
import { applyManualGearOrder } from '../order/ManualGearOrder';
import { toBrandKey } from './BrandKey';
import { ReviewCache } from '../review/ReviewTypes';
import { getChangedBagWeight } from './BagGearUpdates';
import type BagStore from './BagStore';
import { runWithWriteDeadline } from './WriteDeadline';
import {
  getGearQuantity,
  getGearTotalWeight,
  parseGearQuantities,
} from '../gear-quantity/GearQuantities';

export interface GearData {
  id: string;
  name: string;
  company: string;
  weight: string;
  isCustom: boolean;
  category: string;
  useless: string[];
  used: string[];
  bags: string[];
  createDate: number;
  color: string;
  companyKorean: string;
  nameKorean: string;
  // 일본 공식 표기를 확인한 카탈로그 장비와 그 사용자 사본에만 있다(DM-3, L10N-13).
  nameJapanese?: string;
  // 문서 경로에 따라 의미가 다르다(DM-3): 사용자 문서는 본인 업로드 사진, 카탈로그는 크롤 이미지.
  imageUrl?: string;
  coupangUrl?: string;
  // 브랜드 공식몰 상품 페이지(DM-3). 카탈로그에만 있고 사용자 사본엔 복사하지 않는다.
  productUrl?: string;
  // productUrl 페이지의 og:image(브랜드 CDN 절대 URL, DM-3). 미리보기 카드(GD-5a) 전용.
  // 처음 그 장비를 연 클라이언트가 채운다 — 백필로 미리 모아두지 않는다.
  productImageUrl?: string;
  // 나라별 공식 제품 페이지(DM-3). 카탈로그에만 있고 영어·일본어 화면만 쓴다(GD-5b).
  officialLinks?: GearOfficialLinks;
  colorKorean?: string;
  size?: string;
  sizeKorean?: string;
  groupId?: string;
  specs?: Record<string, string | number | boolean>;
}

/** 카탈로그 장비의 외부 링크 묶음(GD-5). 값이 없으면 키를 생략한다. */
export interface GearExternalLinks {
  coupangUrl?: string;
  productUrl?: string;
  /** 미리보기 카드용 og:image(GD-5a). 아직 수집 전이면 없다. */
  productImageUrl?: string;
  /** 나라별 공식 제품 페이지(GD-5b). 저장된 그대로라 형태는 `selectOfficialLink`가 확인한다. */
  officialLinks?: GearOfficialLinks;
  /** 카탈로그 문서의 브랜드 슬러그. 문서가 없으면 비어 공식 홈도 나오지 않는다(GD-5b). */
  company?: string;
}

// 화면이 쓰는 주소는 정규화된 값이라 저장된 원문도 같은 방식으로 바꿔 비교한다.
const isSameUrl = (stored: unknown, url: string): boolean => {
  try {
    return new URL(String(stored)).href === url;
  } catch {
    return false;
  }
};

// 장비 등록 배치 하나에 담는 장비 수 — 장비당 쓰기 최대 3건 × 150 = 450 < Firestore 배치 한도 500.
const REGISTER_CHUNK_SIZE = 150;

// 불러온 커스텀 장비 배치 크기(GE-10) — 장비당 쓰기 1건(< Firestore 배치 한도 500).
const CUSTOM_IMPORT_CHUNK_SIZE = 450;

// 불러온 카탈로그 장비 트랜잭션 크기(GE-10) — 장비당 읽기 1건·쓰기 최대 3건.
const CATALOG_IMPORT_CHUNK_SIZE = 50;

/** 메모를 함께 저장할 장비(GE-10). 메모가 없으면 빈 문자열. */
export interface GearWithMemo {
  gear: Gear;
  memo: string;
}

// 나눠 쓰는 동안 묶음 하나가 저장될 때마다 그 장비 id를 받는다. 뒤 묶음이 실패해도 앞 묶음은 남는다.
export type OnGearsSaved = (gearIds: string[]) => void;

class GearStore {
  // 외부 링크(coupangUrl·productUrl)는 /gear 문서에만 있어 카드 마운트마다 getDoc이 반복된다.
  // 동일 id 재요청 시 Firestore를 다시 읽지 않도록 결과와 in-flight Promise를 캐시한다.
  // **두 링크를 한 번의 읽기로 함께 가져온다**(GD-5) — 링크가 늘었다고 조회가 늘면 안 된다.
  private readonly externalLinksCache = new Map<string, GearExternalLinks>();

  private readonly externalLinksInFlight = new Map<
    string,
    Promise<GearExternalLinks>
  >();

  public constructor(
    private readonly firebase: Firebase,
    private readonly bagStore: Pick<BagStore, 'runAfterGearSaves'>
  ) {}

  public async getGear(id: string): Promise<Gear> {
    const userGear = await this.getUserGear(id);

    if (userGear) {
      return userGear;
    } else {
      const docData = await getDoc(doc(this.getStore(), 'gear', id));

      if (docData.exists()) {
        const data = docData.data() as GearData;
        const {
          name,
          company,
          weight,
          isCustom,
          category,
          useless,
          used,
          bags,
          createDate,
          color,
          companyKorean,
          nameKorean,
        } = data;
        const isAdded = await this.hasGear(id);

        return new Gear(
          id,
          name,
          company,
          weight,
          isAdded,
          isCustom,
          category,
          useless,
          used,
          bags,
          isAdded ? createDate : Date.now(),
          color,
          companyKorean,
          nameKorean,
          // 카탈로그(`gear/{id}`) 문서라 imageUrl은 크롤 이미지다 — 읽지 않는다(DataModel §1, DM-3).
          toGearExtra(data)
        );
      } else {
        throw Error('No Gear data found.');
      }
    }
  }

  // 카탈로그 경로(`/gear/{id}`)만 조회한다. 운영자 콘텐츠의 참조 조인은 사용자 창고
  // 사본보다 카탈로그 원본을 우선해야 하므로 `getGear`와 분리한다(Home HM-12).
  public async getCatalogGear(id: string): Promise<Gear | null> {
    const snapshot = await getDoc(doc(this.getStore(), 'gear', id));

    if (!snapshot.exists()) {
      return null;
    }

    const data = snapshot.data() as GearData;
    const {
      name,
      company,
      weight,
      isCustom,
      category,
      useless,
      used,
      bags,
      createDate,
      color,
      companyKorean,
      nameKorean,
    } = data;
    const isAdded = await this.hasGear(id);

    return new Gear(
      id,
      name,
      company,
      weight,
      isAdded,
      isCustom,
      category,
      useless,
      used,
      bags,
      isAdded ? createDate : Date.now(),
      color,
      companyKorean,
      nameKorean,
      toGearExtra(data)
    );
  }

  public async getUserGear(id: string) {
    if (this.getUserId()) {
      const docData = await getDoc(
        doc(this.getStore(), 'users', this.getUserId(), 'gears', id)
      );

      if (docData.exists()) {
        const data = docData.data() as GearData;
        const {
          name,
          company,
          weight,
          isCustom,
          category,
          useless,
          used,
          bags,
          createDate,
          color,
          companyKorean,
          nameKorean,
        } = data;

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
          // 본인이 보는 본인 창고 문서다 — imageUrl을 읽는다(GD-13). 단 사용자 문서라는
          // 사실만으로는 본인 사진임이 보장되지 않아 Storage 경로로 한 번 더 거른다(§1).
          toOwnerGearExtra(data, this.getUserId())
        );
      } else {
        return null;
      }
    } else {
      return null;
    }
  }

  public async hasGear(id: string): Promise<boolean> {
    if (this.getUserId()) {
      const docData = await getDoc(
        doc(this.getStore(), 'users', this.getUserId(), 'gears', id)
      );
      return docData.exists();
    } else {
      return false;
    }
  }

  // 창고에 장비가 하나라도 있는지(BD-13) — 1건만 읽어 존재만 본다.
  public async hasAnyGear(): Promise<boolean> {
    if (!this.getUserId()) {
      return false;
    }

    const snapshot = await getDocs(
      query(
        collection(this.getStore(), 'users', this.getUserId(), 'gears'),
        limit(1)
      )
    );

    return !snapshot.empty;
  }

  public async getList(
    filters: GearFilter[],
    order: OrderType
  ): Promise<Gear[]> {
    // 그룹 필터는 세분 카테고리 멤버 배열로 확장해 쿼리한다(DM-4 — 레거시 그룹 키 포함).
    const categoryKeys = filters.flatMap(filter => getGroupMembers(filter));

    const filterQuery =
      filters.length === 1 && filters[0] === GearFilter.All
        ? query(
            collection(this.getStore(), 'users', this.getUserId(), 'gears'),
            this.getOrderQuery(order)
          )
        : query(
            collection(this.getStore(), 'users', this.getUserId(), 'gears'),
            where('category', 'in', categoryKeys),
            this.getOrderQuery(order)
          );
    const gears = (await getDocs(filterQuery)).docs.map(doc => {
      const data = doc.data();
      const {
        id,
        name,
        company,
        weight,
        isCustom,
        category,
        useless,
        used,
        bags,
        createDate,
        color,
        companyKorean,
        nameKorean,
      } = data;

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
        // 본인이 보는 본인 창고 목록이라 imageUrl을 읽는다 — 창고 행 썸네일(WH-1, GD-13).
        // 크롤 URL이 복사돼 남은 문서는 Storage 경로 판별에서 걸러진다(§1).
        toOwnerGearExtra(data, this.getUserId())
      );
    });

    // WH-9 직접 정렬은 createDate desc로 읽은 뒤 gearOrder 순으로 다시 늘어놓는다(0g 분할 대상 아님).
    if (order === OrderType.Manual) {
      const gearOrder = await this.getGearOrder();

      return applyManualGearOrder(gears, gearOrder, gear => gear.getId());
    }

    return moveUnweightedLast(gears, order, gear => gear.getWeight());
  }

  /**
   * WH-9 창고 직접 정렬 순서(`users/{uid}.gearOrder`, DM-2). 없거나 형식이 틀리면 빈 배열.
   */
  public async getGearOrder(): Promise<string[]> {
    if (!this.getUserId()) {
      return [];
    }

    const snapshot = await getDoc(
      doc(this.getStore(), 'users', this.getUserId())
    );
    const gearOrder: unknown = snapshot.exists()
      ? snapshot.data()?.gearOrder
      : undefined;

    if (!Array.isArray(gearOrder)) {
      return [];
    }

    return gearOrder.filter((id): id is string => typeof id === 'string');
  }

  /**
   * WH-9 사용자 장비 ID 전체 — 정렬 없이 읽는다. `orderBy`가 걸린 쿼리는 그 필드가 없는 문서를
   * 빠뜨리므로(예: weight 없는 장비), 직접 정렬 기준 목록에서 빠진 장비를 채우는 데 쓴다.
   */
  public async getAllGearIds(): Promise<string[]> {
    if (!this.getUserId()) {
      return [];
    }

    const snapshot = await getDocs(
      collection(this.getStore(), 'users', this.getUserId(), 'gears')
    );

    return snapshot.docs.map(gearDoc => gearDoc.id);
  }

  /**
   * 창고 장비 문서 전체(정렬 없음). 남의 배낭 복사(TX-9)가 같은 장비가 이미 창고에 있는지 한 번에 가른다.
   * 문서 id를 `id`로 채운다 — 옛 문서에 `id` 필드가 비어 있을 수 있다.
   *
   * 중복 판정에 쓰므로 **서버에서만** 읽고, 연결이 없으면 던진다 — `getDocs`는 재연결 전에 빈 캐시를
   * 정상 결과로 돌려줘 이미 있는 장비를 또 만들게 된다(TX-9, GE-10).
   */
  public async getWarehouseGearData(): Promise<GearData[]> {
    if (!this.getUserId()) {
      return [];
    }

    const snapshot = await getDocsFromServer(
      collection(this.getStore(), 'users', this.getUserId(), 'gears')
    );

    return snapshot.docs.map(gearDoc => ({
      ...(gearDoc.data() as GearData),
      id: gearDoc.id,
    }));
  }

  /**
   * WH-9 창고 직접 정렬 순서 저장 — 놓을 때마다 장비 ID 배열 전체를 덮어쓴다(DM-2).
   */
  public async saveGearOrder(ids: string[]): Promise<void> {
    await setDoc(
      doc(this.getStore(), 'users', this.getUserId()),
      { gearOrder: ids },
      { merge: true }
    );
  }

  private getOrderQuery(order: OrderType) {
    switch (order) {
      case OrderType.NameAsc:
        return orderBy('name', 'asc');
      case OrderType.NameDesc:
        return orderBy('name', 'desc');
      case OrderType.WeightAsc:
        return orderBy('weight', 'asc');
      case OrderType.WeightDesc:
        return orderBy('weight', 'desc');
      case OrderType.CreatedAsc:
        return orderBy('createDate', 'asc');
      case OrderType.CreatedDesc:
      // WH-9 직접 정렬은 최근 추가순으로 읽어 클라이언트에서 재배치한다.
      case OrderType.Manual:
        return orderBy('createDate', 'desc');
      default:
        return orderBy('name', 'asc');
    }
  }

  public async register(value: Gear[]) {
    try {
      await this.registerStrict(value);
    } catch (e) {
      console.log(e);
    }
  }

  /**
   * `register`와 같은 쓰기를 하되 **실패를 삼키지 않는다** — 남의 배낭 복사(TX-9)가 실패를 알려야 한다.
   * 장비 하나가 쓰기 최대 3건(장비·gear-rank·brand-rank)이라 Firestore 배치 한도(500)를 넘지 않게
   * 장비 `REGISTER_CHUNK_SIZE`개씩 나눠 커밋한다(배치 사이 원자성은 없다 — 창고 장비라 남아도 무해).
   */
  public async registerStrict(value: Gear[]) {
    for (let index = 0; index < value.length; index += REGISTER_CHUNK_SIZE) {
      await this.registerChunk(value.slice(index, index + REGISTER_CHUNK_SIZE));
    }
  }

  private async registerChunk(chunk: Gear[]) {
    const batch = writeBatch(this.getStore());

    for (const gear of chunk) {
      const gearRef = doc(
        this.getStore(),
        'users',
        this.getUserId(),
        'gears',
        gear.getId()
      );

      const gearExists = (await getDoc(gearRef)).exists();

      if (gearExists) {
        // 이미 존재하면 스킵
      } else {
        // 사용자 gears에 추가
        batch.set(gearRef, gear.getData());

        // isCustom이 false인 경우 gear-rank 업데이트
        if (!gear.getIsCustom()) {
          const gearRankRef = doc(this.getStore(), 'gear-rank', gear.getId());
          const gearRankDoc = await getDoc(gearRankRef);

          if (gearRankDoc.exists()) {
            // 이미 존재하면 count만 증가
            batch.update(gearRankRef, {
              count: increment(1),
              updatedAt: new Date(),
            });
          } else {
            // 존재하지 않으면 새로 생성 — gear-rank.category는 GearFilter 값 계약(DM-6)이라
            // 세분 카테고리를 그룹 키로 정규화해 저장한다.
            batch.set(gearRankRef, {
              id: gear.getId(),
              count: 1,
              category: gear.getGroupCategory(),
              updatedAt: new Date(),
            });
          }

          // brand-rank ownerCount 업데이트
          const companyKorean = gear.getCompanyKorean();
          const company = gear.getCompany();
          const brandKey = toBrandKey(companyKorean, company);

          if (brandKey) {
            const brandRankRef = doc(this.getStore(), 'brand-rank', brandKey);
            const brandRankDoc = await getDoc(brandRankRef);

            if (brandRankDoc.exists()) {
              batch.update(brandRankRef, {
                ownerCount: increment(1),
                updatedAt: new Date(),
              });
            } else {
              batch.set(brandRankRef, {
                brandKey,
                companyKorean,
                company,
                ownerCount: 1,
                updatedAt: new Date(),
              });
            }
          }
        }
      }
    }

    await batch.commit();
  }

  /**
   * 새 id로 만든 커스텀 장비를 메모와 함께 한꺼번에 저장한다(GE-10). 실패는 던진다.
   *
   * 커스텀 장비라 `gear-rank`·`brand-rank`는 건드리지 않는다(GE-3). 새 id뿐이라 존재 확인 읽기도 없다.
   * 메모는 `Gear.getData()`에 없는 필드라(DM-3) 장비 생성과 같은 쓰기에 따로 더한다.
   */
  public async registerCustomGearsWithMemo(
    entries: GearWithMemo[],
    onSaved?: OnGearsSaved
  ): Promise<void> {
    if (entries.some(({ gear }) => !gear.getIsCustom())) {
      throw new Error('Only custom gear can be imported');
    }

    for (
      let index = 0;
      index < entries.length;
      index += CUSTOM_IMPORT_CHUNK_SIZE
    ) {
      const batch = writeBatch(this.getStore());
      const chunk = entries.slice(index, index + CUSTOM_IMPORT_CHUNK_SIZE);

      chunk.forEach(({ gear, memo }) => {
        batch.set(this.getUserGearRef(gear.getId()), {
          ...gear.getData(),
          ...(memo ? { memo } : {}),
        });
      });

      await batch.commit();
      onSaved?.(chunk.map(({ gear }) => gear.getId()));
    }
  }

  /**
   * 카탈로그 장비를 메모와 함께 한꺼번에 저장한다(GE-10). 실패는 던진다.
   *
   * 집계(`gear-rank`·`brand-rank`) 결과는 `registerStrict`와 같다. 창고 확인과 쓰기를 한 트랜잭션에
   * 묶어, 다시 시도해도 이미 저장된 장비를 덮어쓰거나 집계를 두 번 올리지 않는다.
   */
  public async registerCatalogGearsWithMemo(
    entries: GearWithMemo[],
    onSaved?: OnGearsSaved
  ): Promise<void> {
    if (entries.some(({ gear }) => gear.getIsCustom())) {
      throw new Error('Only catalog gear can be linked');
    }

    for (
      let index = 0;
      index < entries.length;
      index += CATALOG_IMPORT_CHUNK_SIZE
    ) {
      const chunk = entries.slice(index, index + CATALOG_IMPORT_CHUNK_SIZE);

      await this.registerInTransaction(chunk);
      onSaved?.(chunk.map(({ gear }) => gear.getId()));
    }
  }

  private async registerInTransaction(
    chunk: GearWithMemo[],
    assertInTime?: () => void
  ): Promise<void> {
    // 집계 문서는 여러 사용자가 함께 올린다. 트랜잭션 안에서 읽으면 남의 쓰기와 부딪혀 재시도가 늘어
    // 있는지만 먼저 읽고, 증가는 `increment`에 맡긴다.
    const [rankIds, brandKeys] = await Promise.all([
      this.getExistingIds(
        'gear-rank',
        chunk.map(({ gear }) => gear.getId())
      ),
      this.getExistingIds(
        'brand-rank',
        chunk.map(({ gear }) => this.getBrandKey(gear)).filter(Boolean)
      ),
    ]);

    await runTransaction(this.getStore(), async transaction => {
      const snapshots = await Promise.all(
        chunk.map(({ gear }) =>
          transaction.get(this.getUserGearRef(gear.getId()))
        )
      );

      assertInTime?.();

      const added = chunk.filter((_, index) => !snapshots[index]?.exists());
      const updatedAt = new Date();
      // 같은 브랜드가 여럿이면 문서 하나에 합쳐 올린다.
      const gearsByBrand = new Map<string, Gear[]>();

      added.forEach(({ gear, memo }) => {
        const id = gear.getId();
        const brandKey = this.getBrandKey(gear);

        transaction.set(this.getUserGearRef(id), {
          ...gear.getData(),
          ...(memo ? { memo } : {}),
        });

        // 커스텀 장비는 집계하지 않는다(GE-3).
        if (gear.getIsCustom()) {
          return;
        }

        transaction.set(
          doc(this.getStore(), 'gear-rank', id),
          {
            ...(rankIds.has(id)
              ? {}
              : { id, category: gear.getGroupCategory() }),
            count: increment(1),
            updatedAt,
          },
          { merge: true }
        );

        if (brandKey) {
          gearsByBrand.set(brandKey, [
            ...(gearsByBrand.get(brandKey) ?? []),
            gear,
          ]);
        }
      });

      gearsByBrand.forEach((gears, brandKey) => {
        transaction.set(
          doc(this.getStore(), 'brand-rank', brandKey),
          {
            ...(brandKeys.has(brandKey)
              ? {}
              : {
                  brandKey,
                  companyKorean: gears[0]?.getCompanyKorean() ?? '',
                  company: gears[0]?.getCompany() ?? '',
                }),
            ownerCount: increment(gears.length),
            updatedAt,
          },
          { merge: true }
        );
      });
    });
  }

  /**
   * 장비 하나를 창고에 담고 실패를 던진다(SR-3). 집계 결과는 `registerStrict`와 같다.
   *
   * 배치는 연결이 없으면 대기열에 남아 끝나지 않고, 그사이 다시 누르면 집계가 두 번 오른다. 트랜잭션은
   * 연결이 없으면 실패하고, 창고에 이미 있으면 아무것도 쓰지 않아 다시 눌러도 된다.
   */
  public async registerConfirmed(gear: Gear): Promise<void> {
    await runWithWriteDeadline(assertInTime =>
      this.registerInTransaction([{ gear, memo: '' }], assertInTime)
    );
  }

  // 문서 id로 쓸 수 없는 브랜드(`/` 포함)는 집계하지 않는다.
  private getBrandKey(gear: Gear): string {
    const brandKey = toBrandKey(gear.getCompanyKorean(), gear.getCompany());

    return brandKey.includes('/') ? '' : brandKey;
  }

  private async getExistingIds(
    collectionName: string,
    ids: string[]
  ): Promise<Set<string>> {
    const snapshots = await Promise.all(
      Array.from(new Set(ids)).map(id =>
        getDoc(doc(this.getStore(), collectionName, id))
      )
    );

    return new Set(
      snapshots
        .filter(snapshot => snapshot.exists())
        .map(snapshot => snapshot.id)
    );
  }

  // `clearNameJapanese`: 사용자가 이름을 고쳤을 때 일본어 이름을 지운다(GE-4, L10N-13). merge 쓰기에서
  // 키 누락은 삭제가 아니라 옛 값이 남아 고친 이름을 가리므로 `deleteField()`로 명시한다(DM-11).
  public async update(gear: Gear, clearNameJapanese = false) {
    try {
      const gearRef = doc(
        this.getStore(),
        'users',
        this.getUserId(),
        'gears',
        gear.getId()
      );
      // 부분 갱신(merge)으로 쓴다 — 전체 덮어쓰기는 `Gear.getData()` 페이로드에 없는 필드를
      // 전부 지운다. 실제로 이 경로로 imageUrl이 유실됐고, 크롤 파이프라인이 넣는
      // specs·groupId 등 앱이 모델에 담지 않는 필드도 같은 위험에 있다(DM-11).
      await setDoc(
        gearRef,
        {
          ...gear.getData(),
          ...(clearNameJapanese ? { nameJapanese: deleteField() } : {}),
        },
        { merge: true }
      );
    } catch (error) {
      console.error('Error updating gear:', error);
    }
  }

  /**
   * 장비 사진 URL 저장 (GD-13). Storage 업로드가 성공한 뒤에만 호출한다.
   * 부분 갱신이라 다른 필드는 건드리지 않는다(DM-11).
   * 실패는 삼키지 않는다 — 호출부가 토스트로 알리고 기존 상태를 유지해야 한다.
   */
  public async saveImageUrl(gearId: string, imageUrl: string): Promise<void> {
    await updateDoc(this.getUserGearRef(gearId), { imageUrl });
  }

  /**
   * 장비 사진 제거 (GD-13).
   * merge 쓰기에서 **키 누락은 삭제가 아니므로** `deleteField()`로 명시 제거해야 한다 —
   * `Gear.getData()`는 값이 없으면 키를 빼기만 해 문서의 옛 값이 남는다(DM-11).
   * 이전 Storage 파일 삭제(DM-9)는 호출부가 GearImageStorage와 조합한다.
   */
  public async removeImageUrl(gearId: string): Promise<void> {
    await updateDoc(this.getUserGearRef(gearId), { imageUrl: deleteField() });
  }

  /**
   * 장비 메모 저장 (GE-9). 사용자 장비 문서에만 쓰고 `Gear.getData()` 경로로는 쓰지 않는다(DM-3).
   * 빈 값이면 `deleteField()`로 필드를 지운다 — merge 쓰기에서 키 누락은 삭제가 아니다(DM-11).
   */
  public async saveMemo(gearId: string, memo: string): Promise<void> {
    await updateDoc(this.getUserGearRef(gearId), {
      memo: memo === '' ? deleteField() : memo,
    });
  }

  // 사용자 문서 참조를 만드는 단일 지점. userId가 비면 Firestore는 `users//gears/{id}`라는
  // 잘못된 경로로 조용히 실패하므로(빈 세그먼트) 여기서 명확한 에러로 끊는다 —
  // `GearImageStorage.uploadImage`의 로그인 가드와 같은 기준이다(GD-13).
  private getUserGearRef(gearId: string) {
    const userId = this.getUserId();

    if (!userId) {
      throw new Error('로그인해야 장비 사진을 저장할 수 있습니다.'); // l10n-ignore: 호출부가 공통 번역 토스트로 치환
    }

    return doc(this.getStore(), 'users', userId, 'gears', gearId);
  }

  public async updateGears(gears: Gear[]) {
    const batch = writeBatch(this.getStore());
    for (const gear of gears) {
      const gearRef = doc(
        this.getStore(),
        'users',
        this.getUserId(),
        'gears',
        gear.getId()
      );
      batch.update(gearRef, gear.getData());
    }
    await batch.commit();
  }

  public async remove(gear: Gear) {
    try {
      const gearRef = doc(
        this.getStore(),
        'users',
        this.getUserId(),
        'gears',
        gear.getId()
      );
      const gearSnap = await getDoc(gearRef);

      if (!gearSnap.exists()) {
        console.error('Gear does not exist:', gear.getId());
        return;
      }

      const { bags } = gearSnap.data() as GearData;

      // 담긴 여행의 앞선 저장이 끝난 뒤에 지운다 — 서로의 총 무게를 덮지 않게(GQ-5).
      await this.bagStore.runAfterGearSaves(bags ?? [], () =>
        this.removeWithBags(gear, gearRef)
      );
    } catch (error) {
      console.error('Error deleting gear:', error);
    }
  }

  /**
   * 장비 하나를 담긴 여행과 창고에서 빼고 실패를 던진다(SR-3). 결과는 `remove`와 같다.
   *
   * 여행·집계·장비 삭제를 한 트랜잭션에 묶는다. 연결이 없으면 실패하고, 이미 지워졌으면 아무것도 쓰지 않아
   * 다시 눌러도 집계가 두 번 내려가지 않는다.
   */
  public async removeConfirmed(gear: Gear): Promise<void> {
    await runWithWriteDeadline(async assertInTime => {
      const gearRef = this.getUserGearRef(gear.getId());
      const gearSnap = await getDoc(gearRef);
      const { bags } = (gearSnap.data() ?? {}) as Partial<GearData>;

      await this.bagStore.runAfterGearSaves(bags ?? [], async () => {
        // 앞선 저장을 기다리다 상한을 넘겼으면 시작하지 않는다.
        assertInTime();
        await this.removeInTransaction(gear, gearRef, assertInTime);
      });
    });
  }

  // 읽을 권한이 없는 배낭(남의 배낭)은 없는 배낭으로 보고 null을 준다. 연결 오류는 그대로 던진다.
  private async getReadableBag(
    bagId: string
  ): Promise<DocumentSnapshot | null> {
    try {
      return await getDoc(doc(this.getStore(), 'bag', bagId));
    } catch (error) {
      // SDK가 오류의 프로토타입을 바꿔 `instanceof FirestoreError`로는 가려지지 않는다.
      if ((error as Partial<FirestoreError>)?.code === 'permission-denied') {
        return null;
      }

      throw error;
    }
  }

  private async removeInTransaction(
    gear: Gear,
    gearRef: DocumentReference,
    assertInTime: () => void
  ): Promise<void> {
    const currentSnap = await getDoc(gearRef);
    const currentBags = (currentSnap.data()?.bags ?? []) as string[];
    const brandKey = this.getBrandKey(gear);
    const isCustom = gear.getIsCustom();
    // 없는 여행을 트랜잭션에서 읽으면 커밋이 규칙에 막힐 수 있어, 있는 여행만 먼저 추린다. 집계 문서는 남의
    // 쓰기와 부딪히지 않게 트랜잭션 밖에서 읽는다.
    const [bagSnaps, gearRankSnap, brandRankSnap] = await Promise.all([
      Promise.all(
        Array.from(new Set(currentBags), bagId => this.getReadableBag(bagId))
      ),
      isCustom
        ? null
        : getDoc(doc(this.getStore(), 'gear-rank', gear.getId())),
      isCustom || !brandKey
        ? null
        : getDoc(doc(this.getStore(), 'brand-rank', brandKey)),
    ]);
    // 남의 배낭은 고칠 수 없어 섞이면 전체가 거부된다. 주인이 적히지 않은 옛 배낭은 고칠 수 있다.
    const bagRefs = bagSnaps.flatMap(bagSnap => {
      const bagData = bagSnap?.data();
      const isWritable =
        bagData && (!bagData.userId || bagData.userId === this.getUserId());

      return bagSnap && isWritable ? [bagSnap.ref] : [];
    });

    await runTransaction(this.getStore(), async transaction => {
      const gearSnap = await transaction.get(gearRef);
      const latestBagSnaps = await Promise.all(
        bagRefs.map(bagRef => transaction.get(bagRef))
      );

      assertInTime();

      if (!gearSnap.exists()) {
        return;
      }

      const { weight } = gearSnap.data() as GearData;

      latestBagSnaps.forEach(bagSnap => {
        const bagData = bagSnap.data();

        if (!bagData || !(bagData.gears ?? []).includes(gear.getId())) {
          return;
        }

        // 여러 개 담은 여행이면 그만큼 뺀다. 남은 수량 값은 읽을 때 무시한다(GQ-5).
        const gearWeight = getGearTotalWeight({
          weight,
          quantity: getGearQuantity(
            parseGearQuantities(bagData.gearQuantities),
            gear.getId()
          ),
        });

        transaction.update(bagSnap.ref, {
          weight: getChangedBagWeight(bagData.weight, -gearWeight),
          gears: arrayRemove(gear.getId()),
        });
      });

      if (gearRankSnap?.exists()) {
        if ((gearRankSnap.data().count || 0) <= 1) {
          transaction.delete(gearRankSnap.ref);
        } else {
          transaction.update(gearRankSnap.ref, {
            count: increment(-1),
            updatedAt: new Date(),
          });
        }
      }

      if (brandRankSnap?.exists()) {
        if ((brandRankSnap.data().ownerCount || 0) <= 1) {
          transaction.delete(brandRankSnap.ref);
        } else {
          transaction.update(brandRankSnap.ref, {
            ownerCount: increment(-1),
            updatedAt: new Date(),
          });
        }
      }

      transaction.delete(gearRef);
    });
  }

  // 여행·집계와 장비 삭제. 앞선 저장이 `bags`를 바꿨을 수 있어 장비 문서를 다시 읽는다.
  private async removeWithBags(gear: Gear, gearRef: DocumentReference) {
    const gearSnap = await getDoc(gearRef);

    if (!gearSnap.exists()) {
      return;
    }

    const { bags, weight } = gearSnap.data() as GearData;
    const batch = writeBatch(this.getStore());

    for (const bagId of bags ?? []) {
      const bagRef = doc(this.getStore(), 'bag', bagId);
      const bagSnap = await getDoc(bagRef);

      if (bagSnap.exists()) {
        const bagData = bagSnap.data();
        // 여러 개 담은 여행이면 그만큼 뺀다. 남은 수량 값은 읽을 때 무시한다(GQ-5).
        const gearWeight = getGearTotalWeight({
          weight,
          quantity: getGearQuantity(
            parseGearQuantities(bagData.gearQuantities),
            gear.getId()
          ),
        });

        batch.update(bagRef, {
          weight: getChangedBagWeight(bagData.weight, -gearWeight),
          gears: arrayRemove(gear.getId()),
        });
      }
    }

    // isCustom이 false인 경우 gear-rank 업데이트
    if (!gear.getIsCustom()) {
      const gearRankRef = doc(this.getStore(), 'gear-rank', gear.getId());
      const gearRankDoc = await getDoc(gearRankRef);

      if (gearRankDoc.exists()) {
        const currentCount = gearRankDoc.data().count || 0;

        if (currentCount <= 1) {
          // count가 1 이하면 문서 삭제
          batch.delete(gearRankRef);
        } else {
          // count 감소
          batch.update(gearRankRef, {
            count: increment(-1),
            updatedAt: new Date(),
          });
        }
      }

      // brand-rank ownerCount 업데이트
      const brandKey = toBrandKey(gear.getCompanyKorean(), gear.getCompany());

      if (brandKey) {
        const brandRankRef = doc(this.getStore(), 'brand-rank', brandKey);
        const brandRankDoc = await getDoc(brandRankRef);

        if (brandRankDoc.exists()) {
          const currentOwnerCount = brandRankDoc.data().ownerCount || 0;

          if (currentOwnerCount <= 1) {
            batch.delete(brandRankRef);
          } else {
            batch.update(brandRankRef, {
              ownerCount: increment(-1),
              updatedAt: new Date(),
            });
          }
        }
      }
    }

    await batch.commit();
    await deleteDoc(gearRef);
  }

  public async getExternalLinks(id: string): Promise<GearExternalLinks> {
    const cached = this.externalLinksCache.get(id);

    if (cached) {
      return cached;
    }

    const inFlight = this.externalLinksInFlight.get(id);

    if (inFlight) {
      return inFlight;
    }

    const request = this.fetchExternalLinks(id);

    this.externalLinksInFlight.set(id, request);

    try {
      const links = await request;

      this.externalLinksCache.set(id, links);

      return links;
    } finally {
      this.externalLinksInFlight.delete(id);
    }
  }

  /**
   * 처음 수집한 미리보기 이미지 URL을 카탈로그 문서에 남긴다(GD-5a).
   *
   * 다음 조회부터는 `getExternalLinks`에 함께 실려 와 추가 요청이 사라진다.
   * 실패는 조용히 무시한다 — 화면은 이미 이미지를 그린 뒤다.
   */
  public async saveProductImageUrl(id: string, productImageUrl: string) {
    try {
      await updateDoc(doc(this.getStore(), 'gear', id), { productImageUrl });

      const cached = this.externalLinksCache.get(id);

      if (cached) {
        this.externalLinksCache.set(id, { ...cached, productImageUrl });
      }
    } catch {
      // 권한·네트워크 실패는 무시한다. 다음 진입에서 다시 시도된다.
    }
  }

  /**
   * 나라별 공식 링크의 미리보기 이미지를 남긴다(GD-5b).
   *
   * 저장된 항목이면 `imageUrl`만, 몽벨 규칙처럼 아직 없는 주소면 주소와 함께 그 나라 칸만 쓴다.
   * 그 사이 칸이 다른 주소로 채워졌으면 쓰지 않는다 — 이미지가 남의 주소에 붙는다.
   * 다른 나라 칸은 건드리지 않는다. 실패는 `saveProductImageUrl`처럼 무시한다.
   */
  public async saveOfficialLinkImage(
    id: string,
    region: OfficialRegion,
    url: string,
    imageUrl: string
  ) {
    const ref = doc(this.getStore(), 'gear', id);

    try {
      const isSaved = await runTransaction(this.getStore(), async transaction => {
        const snapshot = await transaction.get(ref);
        const entry = (snapshot.data() as GearData | undefined)
          ?.officialLinks?.[region];

        if (!snapshot.exists() || (entry && !isSameUrl(entry.url, url))) {
          return false;
        }

        transaction.update(
          ref,
          entry
            ? { [`officialLinks.${region}.imageUrl`]: imageUrl }
            : { [`officialLinks.${region}`]: { url, imageUrl } }
        );

        return true;
      });
      const cached = this.externalLinksCache.get(id);

      if (isSaved && cached) {
        this.externalLinksCache.set(id, {
          ...cached,
          officialLinks: {
            ...cached.officialLinks,
            [region]: { url, imageUrl },
          },
        });
      }
    } catch {
      // 권한·네트워크 실패는 무시한다. 다음 실행에서 다시 시도된다.
    }
  }

  private async fetchExternalLinks(id: string): Promise<GearExternalLinks> {
    try {
      const docData = await getDoc(doc(this.getStore(), 'gear', id));

      if (!docData.exists()) {
        return {};
      }

      const { coupangUrl, productUrl, productImageUrl, officialLinks, company } =
        docData.data() as GearData;

      // 빈 문자열은 값이 없는 것으로 본다 — 크롤 문서에 ''가 섞여 있으면 빈 행이 그려진다.
      return {
        ...(coupangUrl ? { coupangUrl } : {}),
        ...(productUrl ? { productUrl } : {}),
        ...(productImageUrl ? { productImageUrl } : {}),
        ...(officialLinks ? { officialLinks } : {}),
        ...(company ? { company } : {}),
      };
    } catch {
      return {};
    }
  }

  // 장비 외부 후기 공유 캐시 조회 (GearDetail GD-6, DataModel DM-19). 문서가 없으면 null.
  // `cacheId`는 언어별 문서 id다(`getGearReviewCacheId`).
  public async getReviewCache(cacheId: string): Promise<ReviewCache | null> {
    const snapshot = await getDoc(doc(this.getStore(), 'gear-review', cacheId));

    if (!snapshot.exists()) {
      return null;
    }

    return snapshot.data() as ReviewCache;
  }

  // 장비 외부 후기 공유 캐시 갱신 (DM-19). 문서 통째 덮어쓰기 —
  // 유튜브 조회에 성공한 결과만 저장해야 한다(실패로 캐시를 오염시키지 않기, 호출측 책임).
  public async saveReviewCache(
    cacheId: string,
    cache: ReviewCache
  ): Promise<void> {
    await setDoc(doc(this.getStore(), 'gear-review', cacheId), cache);
  }

  private getStore() {
    return this.firebase.getStore();
  }

  private getUserId() {
    return this.firebase.getUserId();
  }

  public async add(value: Gear) {
    await addDoc(collection(this.getStore(), 'gear'), value.getData());
  }
}

export default GearStore;
