import { DocumentReference, Transaction } from 'firebase/firestore';
import Gear from '@/model/gear/Gear';
import { StoredGear } from './BagGearUpdates';

/**
 * 문서에 담길 장비의 한 개 무게를 모은다. 화면이 아직 모르는 장비(다른 화면에서 막 담은 것)는 트랜잭션에서
 * 장비 문서를 읽어 총 무게에서 빠지지 않게 하고, 창고에 없는 장비는 0g으로 센다. 읽기라서 모든 쓰기보다
 * 먼저 불러야 한다.
 */
export const readStoredGears = async (
  transaction: Transaction,
  gearIds: Iterable<string>,
  knownGears: readonly Gear[],
  getGearRef: (gearId: string) => DocumentReference
): Promise<StoredGear[]> => {
  const knownWeights = new Map(
    knownGears.map(gear => [gear.getId(), gear.getWeight()])
  );

  return Promise.all(
    Array.from(new Set(gearIds), async (gearId): Promise<StoredGear> => {
      if (knownWeights.has(gearId)) {
        return { id: gearId, weight: knownWeights.get(gearId) };
      }

      const snapshot = await transaction.get(getGearRef(gearId));

      return { id: gearId, weight: snapshot.data()?.weight };
    })
  );
};
