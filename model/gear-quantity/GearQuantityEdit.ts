import { makeAutoObservable, observable, runInAction } from 'mobx';
import {
  GearQuantityChange,
  GearQuantityMap,
  MAX_GEAR_QUANTITY,
  MIN_GEAR_QUANTITY,
} from './GearQuantities';

// 마지막으로 누른 뒤 저장까지 기다리는 시간(GQ-2).
const SAVE_DELAY_MS = 500;

/** 담은 장비 하나의 수량. 장비를 빼면 버리고 다시 담으면 새로 만든다. */
interface GearQuantityDraft {
  value: number;
  savedValue: number;
  // 바꿀 때마다 오른다 — 늦게 끝난 저장이 그 뒤에 바꾼 값을 덮지 않게 한다.
  revision: number;
}

interface PendingChange {
  readonly gearId: string;
  readonly draft: GearQuantityDraft;
  readonly value: number;
  readonly revision: number;
}

interface Handlers {
  // 저장한 장비 ID를 돌려준다. 빠진 장비는 저장되지 않은 것이다.
  readonly save: (
    changes: readonly GearQuantityChange[]
  ) => Promise<readonly string[]>;
  // 저장한 뒤 바뀐 수량마다 부른다.
  readonly onSaved: (quantity: number) => void;
  // 저장된 값으로 되돌린 뒤 부른다.
  readonly onSaveFailed: (error: unknown) => void;
  // 저장 하나의 결과 처리가 성공이든 실패든 모두 끝난 뒤 부른다.
  readonly onSettled: () => void;
}

/** 담기 화면의 수량 바꾸기와 모아 저장하기(GQ-2). */
class GearQuantityEdit {
  public static from(handlers: Handlers) {
    return new GearQuantityEdit(handlers);
  }

  private readonly drafts = observable.map<string, GearQuantityDraft>();
  // 뺀 장비의 수량. 빼기 저장이 실패하면 되살린다.
  private readonly removedDrafts = new Map<string, GearQuantityDraft>();
  private readonly changedGearIds = new Set<string>();
  private saveTimer: ReturnType<typeof setTimeout> | null = null;

  private constructor(private readonly handlers: Handlers) {
    makeAutoObservable<
      GearQuantityEdit,
      'handlers' | 'drafts' | 'removedDrafts' | 'changedGearIds' | 'saveTimer'
    >(this, {
      handlers: false,
      drafts: false,
      removedDrafts: false,
      changedGearIds: false,
      saveTimer: false,
    });
  }

  /** 저장된 값으로 바꾼다. 저장할 변경이 없을 때만 부른다. */
  public reset(quantities: GearQuantityMap) {
    this.removedDrafts.clear();
    this.drafts.replace(
      Array.from(quantities, ([gearId, quantity]) => [
        gearId,
        { value: quantity, savedValue: quantity, revision: 0 },
      ])
    );
  }

  public getQuantity(gearId: string): number {
    return this.drafts.get(gearId)?.value ?? MIN_GEAR_QUANTITY;
  }

  /** 1~99 안에서 바꾸고 저장을 예약한다. 바뀌지 않으면 false다. */
  public change(gearId: string, difference: number): boolean {
    const quantity = Math.min(
      Math.max(this.getQuantity(gearId) + difference, MIN_GEAR_QUANTITY),
      MAX_GEAR_QUANTITY
    );

    if (quantity === this.getQuantity(gearId)) {
      return false;
    }

    if (!this.drafts.has(gearId)) {
      this.drafts.set(gearId, {
        value: MIN_GEAR_QUANTITY,
        savedValue: MIN_GEAR_QUANTITY,
        revision: 0,
      });
    }

    const draft = this.drafts.get(gearId)!;

    draft.value = quantity;
    draft.revision += 1;
    this.changedGearIds.add(gearId);
    this.scheduleSave();

    return true;
  }

  /** 뺀 장비의 수량을 버린다. 저장된 값은 빼기 저장이 지운다(GQ-5). */
  public remove(gearId: string) {
    const draft = this.drafts.get(gearId);

    if (draft) {
      this.removedDrafts.set(gearId, draft);
    } else {
      this.removedDrafts.delete(gearId);
    }

    this.drafts.delete(gearId);
    this.changedGearIds.delete(gearId);
  }

  /** 빼지 못한 장비를 저장된 수량으로 되살린다. */
  public restore(gearId: string) {
    const draft = this.removedDrafts.get(gearId);

    this.removedDrafts.delete(gearId);

    if (draft) {
      this.drafts.set(gearId, { ...draft, value: draft.savedValue });
    }
  }

  /** 예약한 저장을 바로 한다. */
  public flush() {
    this.cancelTimer();

    const changes = this.takeChanges();

    if (changes.length > 0) {
      void this.save(changes);
    }
  }

  private scheduleSave() {
    this.cancelTimer();
    this.saveTimer = setTimeout(() => this.flush(), SAVE_DELAY_MS);
  }

  private cancelTimer() {
    if (this.saveTimer !== null) {
      clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
  }

  private takeChanges(): PendingChange[] {
    const changes = Array.from(this.changedGearIds).flatMap(gearId => {
      const draft = this.drafts.get(gearId);

      return draft
        ? [{ gearId, draft, value: draft.value, revision: draft.revision }]
        : [];
    });

    this.changedGearIds.clear();

    return changes;
  }

  private async save(changes: readonly PendingChange[]) {
    try {
      await this.saveChanges(changes);
    } finally {
      this.handlers.onSettled();
    }
  }

  private async saveChanges(changes: readonly PendingChange[]) {
    let savedIds: ReadonlySet<string>;

    try {
      const gearIds = await this.handlers.save(
        changes.map(({ gearId, value }) => ({ gearId, quantity: value }))
      );

      savedIds = new Set(gearIds);
    } catch (error) {
      this.revert(changes);
      this.handlers.onSaveFailed(error);

      return;
    }

    const savedChanges = changes.filter(({ gearId }) => savedIds.has(gearId));
    // 화면에서도 뺀 장비는 되돌릴 것도 알릴 것도 없다.
    const skippedChanges = changes.filter(
      ({ gearId }) => !savedIds.has(gearId) && this.drafts.has(gearId)
    );

    runInAction(() => {
      savedChanges.forEach(({ draft, value }) => {
        draft.savedValue = value;
      });
    });
    savedChanges.forEach(({ value }) => this.handlers.onSaved(value));

    if (skippedChanges.length > 0) {
      this.revert(skippedChanges);
      this.handlers.onSaveFailed(new Error('Gear is not in the bag'));
    }
  }

  // 저장하는 동안 또 바꾼 장비는 두고 나머지만 저장된 값으로 되돌린다.
  private revert(changes: readonly PendingChange[]) {
    changes
      .filter(({ draft, revision }) => draft.revision === revision)
      .forEach(({ draft }) => {
        draft.value = draft.savedValue;
      });
  }
}

export default GearQuantityEdit;
