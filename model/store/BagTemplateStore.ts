import { makeAutoObservable } from 'mobx';
import {
  addDoc,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  runTransaction,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { Dayjs } from 'dayjs';
import Firebase from '@/model/firebase/Firebase';
import BagTemplate from '@/model/bag/BagTemplate';
import app from '@/model/app/App';
import Gear from '@/model/gear/Gear';
import { parseGearWeight } from '@/model/gear/GearWeight';
import GearStore from '@/model/store/GearStore';
import {
  parseGearRoles,
  pickGearRoles,
  toGearRolesField,
} from '@/model/gear-role/GearRoles';
import {
  GearQuantityChange,
  getGearQuantity,
  parseGearQuantities,
  toGearQuantitiesField,
} from '@/model/gear-quantity/GearQuantities';
import { getWeightSum } from '@/model/weight/WeightBreakdown';
import BagGearField from './BagGearField';
import { readStoredGears } from './BagGearReader';
import {
  getStoredGearsWeight,
  toClearGearFieldUpdates,
  toGearQuantityUpdates,
} from './BagGearUpdates';
import { notifyLateBagSave } from './BagSaveSignal';
import BagWriteQueue from './BagWriteQueue';

class BagTemplateStore {
  // 담기·빼기와 수량 저장을 템플릿마다 순서대로 처리한다(GQ-2).
  private readonly writeQueue = new BagWriteQueue(notifyLateBagSave);

  public constructor(
    private readonly firebase: Firebase,
    private readonly gearStore: GearStore
  ) {
    makeAutoObservable(this);
  }

  public async getList(): Promise<BagTemplate[]> {
    const userId = this.getUserID();

    if (!userId) {
      return [];
    }

    const snapshot = await getDocs(this.getCollection());
    const templates = snapshot.docs.map(snapshotDoc => {
      const data = snapshotDoc.data();

      return BagTemplate.from(snapshotDoc.id, {
        name: String(data.name ?? ''),
        weight: parseGearWeight(data.weight),
        gears: Array.isArray(data.gears) ? data.gears : [],
        createdAt: String(data.createdAt ?? ''),
        editDate: String(data.editDate ?? ''),
        gearRoles: parseGearRoles(data.gearRoles),
        gearQuantities: parseGearQuantities(data.gearQuantities),
      });
    });

    return templates.sort(
      (left, right) =>
        right.getCreatedAt().valueOf() - left.getCreatedAt().valueOf()
    );
  }

  public async saveFromBag(id: string, name: string) {
    await app.getBagStore()?.waitForGearSaves(id);

    const bagSnapshot = await getDoc(doc(this.getStore(), 'bag', id));

    if (!bagSnapshot.exists()) {
      throw new Error('Bag document does not exist!');
    }

    const bagData = bagSnapshot.data();
    const gears: string[] = Array.isArray(bagData.gears) ? bagData.gears : [];
    const now = new Date().toISOString();

    const templateSnapshot = await addDoc(this.getCollection(), {
      name,
      gears,
      ...toGearRolesField(
        pickGearRoles(parseGearRoles(bagData.gearRoles), gears)
      ),
      ...toGearQuantitiesField(
        parseGearQuantities(bagData.gearQuantities),
        gears
      ),
      weight: parseGearWeight(bagData.weight),
      createdAt: now,
      editDate: now,
    });

    return templateSnapshot.id;
  }

  public async delete(id: string) {
    await deleteDoc(doc(this.getCollection(), id));
  }

  public async get(id: string) {
    await this.writeQueue.waitForIdle(id);

    return this.read(id);
  }

  private async read(id: string) {
    const snapshot = await getDoc(doc(this.getCollection(), id));

    if (!snapshot.exists()) {
      return null;
    }

    const data = snapshot.data();

    return BagTemplate.from(snapshot.id, {
      name: String(data.name ?? ''),
      weight: parseGearWeight(data.weight),
      gears: Array.isArray(data.gears) ? data.gears : [],
      createdAt: String(data.createdAt ?? ''),
      editDate: String(data.editDate ?? ''),
      gearRoles: parseGearRoles(data.gearRoles),
      gearQuantities: parseGearQuantities(data.gearQuantities),
    });
  }

  public async getGears(template: BagTemplate): Promise<Gear[]> {
    const gears = await Promise.all(
      Array.from(new Set(template.getGearIDs())).map(gearID =>
        this.gearStore.getUserGear(gearID)
      )
    );

    return gears.filter((gear): gear is Gear => gear !== null);
  }

  // `isLatest`가 false면 앞선 저장이 끝나기 전에 읽은 값이다.
  public async getEditData(id: string) {
    const isLatest = await this.writeQueue.waitForIdle(id);
    const template = await this.read(id);

    if (!template) {
      return null;
    }

    return {
      template,
      gears: await this.getGears(template),
      isLatest,
    };
  }

  public async updateName(id: string, name: string) {
    await updateDoc(doc(this.getCollection(), id), {
      name,
      editDate: new Date().toISOString(),
    });
  }

  /**
   * 장비를 담거나 뺀다. 여행의 `BagStore.save`와 같이 문서의 장비 목록에 이번 변경만 얹는다 — 화면이 모르는
   * 장비를 지우거나 저장하지 못한 앞선 변경을 되살리지 않는다. 담거나 뺀 장비의 구분과 수량은 지워 다시
   * 담으면 기본값과 1개로 시작한다(BW-4, GQ-5).
   */
  public async updateGears(
    id: string,
    toAddGears: readonly Gear[],
    toRemoveGears: readonly Gear[],
    allGears: readonly Gear[]
  ) {
    await this.writeQueue.run(id, async () => {
      const templateRef = doc(this.getCollection(), id);

      await runTransaction(this.getStore(), async transaction => {
        const snapshot = await transaction.get(templateRef);

        if (!snapshot.exists()) {
          throw new Error('Template document does not exist!');
        }

        const { gears, gearRoles, gearQuantities } = snapshot.data();
        const previousIds = new Set<string>(gears ?? []);
        const gearIds = new Set(previousIds);

        toAddGears.forEach(gear => gearIds.add(gear.getId()));
        toRemoveGears.forEach(gear => gearIds.delete(gear.getId()));

        const resetGearIds = [
          ...toRemoveGears.map(gear => gear.getId()),
          ...toAddGears
            .map(gear => gear.getId())
            .filter(gearId => !previousIds.has(gearId)),
        ];
        const storedGears = await readStoredGears(
          transaction,
          gearIds,
          allGears,
          gearId => this.getGearRef(gearId)
        );

        transaction.update(
          templateRef,
          'gears',
          Array.from(gearIds),
          'weight',
          getStoredGearsWeight(
            storedGears,
            gearQuantities,
            resetGearIds.map(gearId => ({ gearId, quantity: 1 }))
          ),
          'editDate',
          new Date().toISOString(),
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
      });
    });
  }

  /**
   * 바뀐 장비의 수량과 총 무게만 저장하고, 저장한 장비 ID를 돌려준다(GQ-2). 템플릿에 없는 장비는 건너뛴다.
   * `allGears`는 화면이 아는 장비다 — 문서에만 있는 장비의 무게는 따로 읽는다.
   */
  public async updateGearQuantities(
    id: string,
    changes: readonly GearQuantityChange[],
    allGears: readonly Gear[]
  ): Promise<string[]> {
    return this.writeQueue.run(id, async () => {
      const templateRef = doc(this.getCollection(), id);

      return runTransaction(this.getStore(), async transaction => {
        const snapshot = await transaction.get(templateRef);

        if (!snapshot.exists()) {
          throw new Error('Template document does not exist!');
        }

        const { gears, gearQuantities } = snapshot.data();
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
          templateRef,
          'weight',
          getStoredGearsWeight(storedGears, gearQuantities, includedChanges),
          'editDate',
          new Date().toISOString(),
          ...toGearQuantityUpdates(gearQuantities, includedChanges)
        );

        return includedChanges.map(({ gearId }) => gearId);
      });
    });
  }

  public async createBag(
    template: BagTemplate,
    name: string,
    startDate: Dayjs,
    endDate: Dayjs
  ) {
    const gearIDs = Array.from(new Set(template.getGearIDs()));
    const gearRefs = gearIDs.map(gearID =>
      doc(this.getStore(), 'users', this.getUserID(), 'gears', gearID)
    );
    const gearSnapshots = await Promise.all(gearRefs.map(gearRef => getDoc(gearRef)));
    const existingGearEntries = gearIDs
      .map((gearID, index) => ({ gearID, gearRef: gearRefs[index], snapshot: gearSnapshots[index] }))
      .filter(entry => entry.snapshot.exists());
    const existingGearIDs = existingGearEntries.map(entry => entry.gearID);
    const weight = getWeightSum(
      existingGearEntries.map(entry => ({
        weight: entry.snapshot.data()?.weight,
        quantity: getGearQuantity(template.getGearQuantities(), entry.gearID),
      }))
    );
    const now = new Date().toISOString();
    const batch = writeBatch(this.getStore());
    const bagRef = doc(collection(this.getStore(), 'bag'));

    batch.set(bagRef, {
      name,
      weight,
      gears: existingGearIDs,
      ...toGearRolesField(
        pickGearRoles(template.getGearRoles(), existingGearIDs)
      ),
      ...toGearQuantitiesField(template.getGearQuantities(), existingGearIDs),
      editDate: now,
      createdAt: now,
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
      shared: false,
      userId: this.getUserID(),
    });

    existingGearEntries.forEach(entry => {
      batch.update(entry.gearRef, {
        bags: arrayUnion(bagRef.id),
      });
    });

    batch.update(doc(this.getStore(), 'users', this.getUserID()), {
      bags: arrayUnion(bagRef.id),
    });

    await batch.commit();

    void app
      .getNotificationManager()
      ?.scheduleBagReminders(bagRef.id, name, startDate, endDate);

    return bagRef.id;
  }

  private getCollection() {
    return collection(this.getStore(), 'users', this.getUserID(), 'bagTemplates');
  }

  private getGearRef(gearId: string) {
    return doc(this.getStore(), 'users', this.getUserID(), 'gears', gearId);
  }

  private getStore() {
    return this.firebase.getStore();
  }

  private getUserID() {
    return this.firebase.getUserId();
  }
}

export default BagTemplateStore;
