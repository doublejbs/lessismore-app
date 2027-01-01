import { makeAutoObservable, observable } from 'mobx';
import { CatalogCandidate } from '@/model/gear-import/CatalogCandidate';
import GearImportDispatcher from '@/model/gear-import/GearImportDispatcher';
import {
  toWarehouseWeights,
  WAREHOUSE_TIMEOUT_MS,
} from '@/model/gear-import/GearImportMatches';
import GearImportReview, {
  GearImportList,
  GearImportSaveResult,
  GearImportSection,
  toSections,
} from '@/model/gear-import/GearImportReview';
import { withTimeout } from '@/model/gear-import/RequestTimeout';
import GearPasteDispatcher from './GearPasteDispatcher';
import GearPasteFinder from './GearPasteFinder';
import { GearPasteItem, toGearPasteItem } from './GearPasteItem';
import GearPasteItemState from './GearPasteItemState';
import GearPasteReadError from './GearPasteReadError';
import GearPasteReadResult from './GearPasteReadResult';
import GearPasteStep from './GearPasteStep';
import { PastedGearList } from './PastedGearItem';
import { MAX_PASTED_LENGTH, readPastedGearList } from './PastedGearList';

export interface GearPasteSection extends GearImportSection<GearPasteItem> {
  // `골라 주세요` 항목을 모은 맨 위 묶음인지.
  readonly isPick: boolean;
}

// 다시 읽어도 남길 사용자의 선택.
interface KeptChoices {
  readonly picks: ReadonlyMap<string, CatalogCandidate | null>;
  readonly deselectedKeys: ReadonlySet<string>;
  readonly existingGearIds: ReadonlyMap<string, string>;
}

interface ReadList extends GearImportList<GearPasteItem> {
  readonly isComplete: boolean;
}

// 넘친 글도 알려 줄 수 있게 조금 넉넉히 받는다. 책 한 권을 붙여 넣어도 입력칸이 멈추지 않게 자른다.
const MAX_TEXT_LENGTH = MAX_PASTED_LENGTH * 2;

/** 목록 붙여넣기(GE-12) — 글 입력 → 확인·제품 고르기 → 창고 저장. */
class GearPaste {
  public static from(
    importDispatcher: GearImportDispatcher,
    dispatcher: GearPasteDispatcher
  ) {
    return new GearPaste(importDispatcher, dispatcher);
  }

  private step = GearPasteStep.Text;
  private text = '';
  private reading = false;
  private readError: GearPasteReadError | null = null;
  // 읽는 동안 글을 바꾸거나 화면을 닫으면 올려서 그 결과를 버린다.
  private readId = 0;
  // 지금 목록을 읽어 낸 글. 바뀌지 않았으면 다시 읽지 않는다.
  private listText: string | null = null;
  private items: readonly GearPasteItem[] = [];
  // 고른 뒤 행이 자리를 옮기지 않게 읽었을 때 한 번만 나눈다.
  private sections: readonly GearPasteSection[] = [];
  private skippedCount = 0;
  private tooLong = false;
  // 항목 key → 사용자가 고른 제품. null이면 적은 이름 그대로 두기로 했다.
  private picks = new Map<string, CatalogCandidate | null>();
  private expandedKey: string | null = null;
  private readonly review: GearImportReview<GearPasteItem>;
  private readonly finder: GearPasteFinder;

  private constructor(
    private readonly importDispatcher: GearImportDispatcher,
    private readonly dispatcher: GearPasteDispatcher
  ) {
    this.finder = new GearPasteFinder(importDispatcher);
    this.review = GearImportReview.from(importDispatcher, {
      isTripEnabled: false,
      hasRoles: false,
      getDefaultTripName: () => dispatcher.getDefaultTripName(),
    });

    makeAutoObservable<
      GearPaste,
      | 'importDispatcher'
      | 'dispatcher'
      | 'finder'
      | 'review'
      | 'readId'
      | 'items'
      | 'sections'
      | 'picks'
    >(this, {
      importDispatcher: false,
      dispatcher: false,
      finder: false,
      review: false,
      readId: false,
      items: observable.ref,
      sections: observable.ref,
      picks: observable.shallow,
    });
  }

  public initialize() {
    if (!this.importDispatcher.isLoggedIn()) {
      this.importDispatcher.showLogIn();
    }
  }

  public dispose() {
    this.cancelReading();
  }

  public getStep() {
    return this.step;
  }

  /** 닫으면 읽은 목록이 사라지는지. */
  public hasUnsavedList() {
    return this.listText !== null && this.text.trim() !== '';
  }

  // ── 1단계: 붙여넣기 ─────────────────────────────────

  public getText() {
    return this.text;
  }

  public setText(value: string) {
    this.text = value.slice(0, MAX_TEXT_LENGTH);
    this.readError = null;
    this.cancelReading();
  }

  /** 클립보드 글을 끝에 붙인다. 붙일 글이 없으면 false. 읽지 못하면 던진다. */
  public async pasteClipboard(): Promise<boolean> {
    const value = await this.dispatcher.readClipboard();

    if (value.trim() === '') {
      return false;
    }

    const text = this.text.trimEnd();

    this.setText(text === '' ? value : `${text}\n${value}`);

    return true;
  }

  public canRead() {
    return this.text.trim() !== '' && !this.reading;
  }

  public isReading() {
    return this.reading;
  }

  public getReadError() {
    return this.readError;
  }

  /** 글을 읽어 확인 단계로 간다. LighterPack 링크만 있으면 읽지 않고 그 링크를 돌려준다. */
  public async read(): Promise<string | null> {
    if (!this.canRead()) {
      return null;
    }

    if (!this.importDispatcher.isLoggedIn()) {
      this.importDispatcher.showLogIn();

      return null;
    }

    if (this.text === this.listText) {
      this.step = GearPasteStep.Review;

      return null;
    }

    const { text } = this;
    const list = readPastedGearList(text);

    if (list.lighterPackLink) {
      return list.lighterPackLink;
    }

    if (list.items.length === 0) {
      this.finishReading(GearPasteReadError.Empty);
      this.dispatcher.logRead(GearPasteReadResult.Empty, 0);

      return null;
    }

    this.startReading();

    const readId = this.readId;
    const loaded = await this.loadList(list.items.map(toGearPasteItem));

    if (readId !== this.readId) {
      return null;
    }

    if (!loaded) {
      this.finishReading(GearPasteReadError.Network);

      return null;
    }

    this.showList(loaded, text, list);
    this.finishReading(null);
    this.dispatcher.logRead(
      list.isTooLong || list.skippedCount > 0
        ? GearPasteReadResult.TooLong
        : GearPasteReadResult.Success,
      list.items.length
    );

    return null;
  }

  // 창고를 읽지 못하면 null. 검색이 실패하면 찾은 것까지만 쓴다(GE-10).
  private async loadList(
    items: readonly GearPasteItem[]
  ): Promise<ReadList | null> {
    try {
      const warehouse = await withTimeout(
        this.importDispatcher.getWarehouseGears(),
        WAREHOUSE_TIMEOUT_MS
      );
      const warehouseWeights = toWarehouseWeights(warehouse);
      const { picks, deselectedKeys, existingGearIds } = this.keepChoices(
        items,
        warehouseWeights
      );

      return {
        ...(await this.finder.find(items, warehouse, existingGearIds)),
        tripName: this.review.getTripName(),
        warehouseWeights,
        picks,
        deselectedKeys,
      };
    } catch {
      return null;
    }
  }

  // 바뀌지 않은 줄에 앞서 고른 것을 옮긴다. 같은 줄이 여럿이면 순서대로 짝짓는다.
  private keepChoices(
    items: readonly GearPasteItem[],
    warehouseWeights: ReadonlyMap<string, number>
  ): KeptChoices {
    const previous = new Map<string, GearPasteItem[]>();
    const picks = new Map<string, CatalogCandidate | null>();
    const deselectedKeys = new Set<string>();
    const existingGearIds = new Map<string, string>();

    this.items.forEach(item => {
      previous.set(item.source, [...(previous.get(item.source) ?? []), item]);
    });
    items.forEach(({ key, source }) => {
      const item = previous.get(source)?.shift();

      if (!item) {
        return;
      }

      const pick = this.picks.get(item.key);
      const gearId = this.review.getExistingGearId(item);

      if (pick !== undefined) {
        picks.set(key, pick);
      }

      if (!this.review.isSelected(item)) {
        deselectedKeys.add(key);
      }

      if (gearId !== null && warehouseWeights.has(gearId)) {
        existingGearIds.set(key, gearId);
      }
    });

    return { picks, deselectedKeys, existingGearIds };
  }

  private showList(
    list: ReadList,
    text: string,
    { skippedCount, isTooLong }: PastedGearList
  ) {
    const { items, picks = new Map() } = list;

    this.review.show(list);
    this.items = items;
    // 다른 항목이 먼저 쓰게 된 제품은 다시 고르게 한다.
    this.picks = new Map(
      items.flatMap(item => {
        const pick = picks.get(item.key);
        const isKept =
          pick === null ||
          (pick !== undefined && this.review.getLinked(item)?.id === pick.id);

        return isKept ? [[item.key, pick]] : [];
      })
    );
    this.sections = this.createSections();
    this.expandedKey = null;
    this.skippedCount = skippedCount;
    this.tooLong = isTooLong;
    // 검색이 끝나지 않았으면 같은 글도 다시 읽을 수 있게 비워 둔다.
    this.listText = list.isComplete ? text : '';
    this.step = GearPasteStep.Review;
  }

  private createSections(): GearPasteSection[] {
    const needsPick = (item: GearPasteItem) => {
      return this.getState(item) === GearPasteItemState.NeedsPick;
    };
    const pickItems = this.items.filter(needsPick);

    return [
      ...(pickItems.length > 0
        ? [{ title: '', data: pickItems, isPick: true }]
        : []),
      ...toSections(this.items.filter(item => !needsPick(item))).map(
        section => ({ ...section, isPick: false })
      ),
    ];
  }

  private cancelReading() {
    this.readId += 1;
    this.reading = false;
  }

  private startReading() {
    this.reading = true;
    this.readError = null;
  }

  private finishReading(error: GearPasteReadError | null) {
    this.reading = false;
    this.readError = error;
  }

  // ── 2단계: 확인 ─────────────────────────────────────

  public getReview() {
    return this.review;
  }

  public getItemCount() {
    return this.items.length;
  }

  public getSections() {
    return this.sections;
  }

  /** 항목 수 제한으로 빠진 장비 수. */
  public getSkippedCount() {
    return this.skippedCount;
  }

  /** 글자 수 제한을 넘어 앞부분만 읽었는지. */
  public isTooLong() {
    return this.tooLong;
  }

  /** 글을 고치러 1단계로 돌아간다. */
  public backToText() {
    if (!this.review.isLocked()) {
      this.step = GearPasteStep.Text;
    }
  }

  public getState(item: GearPasteItem): GearPasteItemState {
    if (this.review.isExisting(item)) {
      return GearPasteItemState.Existing;
    }

    if (this.review.getLinked(item)) {
      return GearPasteItemState.Linked;
    }

    // 후보를 모두 다른 항목이 쓰고 있으면 고를 것이 없다.
    const canPick =
      !this.picks.has(item.key) &&
      this.review
        .getCandidates(item)
        .some(candidate => !this.review.isTaken(item, candidate));

    return canPick ? GearPasteItemState.NeedsPick : GearPasteItemState.New;
  }

  // 선택을 푼 항목은 담지 않으므로 고를 필요가 없다.
  private isWaitingPick(item: GearPasteItem) {
    return (
      this.review.isSelected(item) &&
      this.getState(item) === GearPasteItemState.NeedsPick
    );
  }

  /** 아직 고르지 않은 항목 수. */
  public getPickCount() {
    return this.items.filter(item => this.isWaitingPick(item)).length;
  }

  /** 담길 무게를 모르는지. 새로 만들 항목에 0g으로 적은 것과 다르다. 창고 장비의 0g은 무게를 비워 둔 것이다. */
  public isWeightUnknown(item: GearPasteItem) {
    return (
      this.review.getWeight(item) === 0 &&
      (item.isWeightUnknown || this.review.usesWarehouseGear(item))
    );
  }

  /** 고른 항목 중 합계에서 빠진 장비 수. */
  public getUnknownWeightCount() {
    return this.items.filter(
      item => this.review.isSelected(item) && this.isWeightUnknown(item)
    ).length;
  }

  public isExpanded(item: GearPasteItem) {
    return this.expandedKey === item.key;
  }

  public toggleExpanded(item: GearPasteItem) {
    this.expandedKey = this.isExpanded(item) ? null : item.key;
  }

  /**
   * 제품을 고르거나(null이면 적은 이름 그대로) 접는다. 처음 고른 것이면 다음 `골라 주세요` 항목을
   * 이어서 펼치고 그 항목을 돌려준다.
   */
  public pick(
    item: GearPasteItem,
    candidate: CatalogCandidate | null
  ): GearPasteItem | null {
    if (
      this.review.isLocked() ||
      this.review.isExisting(item) ||
      (candidate && this.review.isTaken(item, candidate))
    ) {
      return null;
    }

    const isFirstPick = this.getState(item) === GearPasteItemState.NeedsPick;

    this.review.setLinked(item, candidate);
    this.picks.set(item.key, candidate);

    const next = isFirstPick ? this.findNextPick(item) : null;

    this.expandedKey = next?.key ?? null;

    return next;
  }

  private findNextPick(item: GearPasteItem): GearPasteItem | null {
    const data = this.sections.find(({ isPick }) => isPick)?.data ?? [];

    return (
      data
        .slice(data.indexOf(item) + 1)
        .find(other => this.isWaitingPick(other)) ?? null
    );
  }

  // 끝나면 결과를, 저장하지 못했으면 null을 돌려준다(이유는 `GearImportReview.getSaveError`).
  public async save(): Promise<GearImportSaveResult | null> {
    const pickedCount = this.items.filter(item => {
      return this.review.isSelected(item) && this.picks.get(item.key);
    }).length;
    const result = await this.review.save();

    if (result) {
      this.dispatcher.logSave({
        count: result.selectedCount,
        linkedCount: result.linkedCount,
        pickedCount,
        withTrip: result.bagId !== null,
      });
    }

    return result;
  }
}

export default GearPaste;
