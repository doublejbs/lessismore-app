import { FirestoreError, collection, documentId, getDocsFromServer, query, where } from 'firebase/firestore';
import { makeAutoObservable, observable } from 'mobx';
import Firebase from '@/model/firebase/Firebase';
import AppLanguage from '@/model/l10n/AppLanguage';
import L10n from '@/model/l10n/L10n';
import NetworkStatus from '@/model/offline/NetworkStatus';
import {
  GearCompanies,
  GearNames,
  getGearDisplayCompany,
  getGearDisplayName,
} from './GearDisplayName';

// Firestore `in` 조건의 최대 값 수.
const QUERY_CHUNK_SIZE = 30;

type CatalogGearName = GearNames & GearCompanies;

const toText = (value: unknown) => {
  return typeof value === 'string' ? value.trim() : '';
};

// 문서 ID로 쓸 수 없는 값이 하나라도 섞이면 묶음 조회 전체가 던진다.
const isDocumentId = (id: string) => {
  return id !== '' && !id.includes('/');
};

/**
 * 공유 콘텐츠(패킹 스냅샷·둘러보기 여행)에 저장된 장비 이름을 카탈로그(`/gear/{id}`) 이름으로 덮는다(TR-6).
 *
 * **표시에만 쓴다** — 복사(TX-9)·저장·비교는 원본 값을 쓴다. 한국어에서는 조회하지도 덮지도 않는다.
 * 두 표기를 그대로 담아 두므로 en ↔ ja 전환에는 다시 조회하지 않는다. 세션 동안 메모리뿐이다.
 */
class CatalogGearNameStore {
  public static new(
    firebase: Firebase,
    networkStatus: NetworkStatus,
    l10n: L10n
  ) {
    return new CatalogGearNameStore(firebase, networkStatus, l10n);
  }

  // null은 카탈로그에 없는 장비다 — 다시 조회하지 않는다. 실패한 조회는 담지 않는다.
  private readonly names = observable.map<string, CatalogGearName | null>(
    {},
    { deep: false }
  );
  // 다음 묶음 조회를 기다리거나 조회 중인 ID — 같은 장비를 두 번 묻지 않는다.
  private readonly requestedIds = new Set<string>();
  private queue: string[] = [];

  private constructor(
    private readonly firebase: Firebase,
    private readonly networkStatus: NetworkStatus,
    private readonly l10n: L10n
  ) {
    makeAutoObservable<
      CatalogGearNameStore,
      'firebase' | 'networkStatus' | 'l10n' | 'requestedIds' | 'queue'
    >(this, {
      firebase: false,
      networkStatus: false,
      l10n: false,
      requestedIds: false,
      queue: false,
    });
  }

  // 렌더 중이 아니라 effect에서 부른다(`useCatalogGearNames`). 같은 틱에 부른 카드들은 한 조회로 묶인다.
  public request(ids: string[]) {
    if (!this.isEnabled() || this.networkStatus.isOffline()) {
      return;
    }

    const isQueueEmpty = this.queue.length === 0;

    ids.forEach(id => {
      if (!isDocumentId(id) || this.names.has(id) || this.requestedIds.has(id)) {
        return;
      }

      this.requestedIds.add(id);
      this.queue.push(id);
    });

    if (isQueueEmpty && this.queue.length > 0) {
      setTimeout(() => this.flush(), 0);
    }
  }

  // 카탈로그 이름. 아직 없거나 카탈로그에 없으면 저장된 이름(`fallback`)이다.
  public getDisplayName(id: string | undefined, fallback: string): string {
    const name = this.find(id);

    return (name && getGearDisplayName(name, this.l10n.language)) || fallback;
  }

  public getDisplayCompany(id: string | undefined, fallback: string): string {
    const name = this.find(id);

    return (name && getGearDisplayCompany(name, this.l10n.language)) || fallback;
  }

  private isEnabled() {
    return this.l10n.language !== AppLanguage.Korean;
  }

  private find(id: string | undefined): CatalogGearName | null {
    if (!id || !this.isEnabled()) {
      return null;
    }

    return this.names.get(id) ?? null;
  }

  private flush() {
    const ids = this.queue;

    this.queue = [];

    for (let index = 0; index < ids.length; index += QUERY_CHUNK_SIZE) {
      void this.load(ids.slice(index, index + QUERY_CHUNK_SIZE));
    }
  }

  private async load(ids: string[]) {
    try {
      // 캐시로 답하는 `getDocs`는 연결이 없을 때 빈 결과를 줘서 "카탈로그에 없음"으로 잘못 기억된다.
      const snapshot = await getDocsFromServer(
        query(
          collection(this.firebase.getStore(), 'gear'),
          where(documentId(), 'in', ids)
        )
      );

      this.apply(
        ids,
        new Map(snapshot.docs.map(item => [item.id, item.data()]))
      );
    } catch (error) {
      // 저장된 이름을 그대로 보인다. 다음에 다시 요청할 수 있다.
      console.warn('[CatalogGearNameStore] 조회 실패', (error as FirestoreError)?.code); // l10n-ignore: 개발자 로그
    } finally {
      ids.forEach(id => this.requestedIds.delete(id));
    }
  }

  // 한 묶음은 한 번에 반영한다 — 이름이 하나씩 바뀌며 깜박이지 않게.
  private apply(ids: string[], documents: Map<string, Record<string, unknown>>) {
    ids.forEach(id => {
      const data = documents.get(id);

      this.names.set(
        id,
        data
          ? {
              name: toText(data.name),
              nameKorean: toText(data.nameKorean),
              nameJapanese: toText(data.nameJapanese),
              company: toText(data.company),
              companyKorean: toText(data.companyKorean),
            }
          : null
      );
    });
  }
}

export default CatalogGearNameStore;
