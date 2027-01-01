import { makeAutoObservable } from 'mobx';
import CatalogMatchFinder from './CatalogMatchFinder';
import GearImportDispatcher from './GearImportDispatcher';
import GearImportLoadError from './GearImportLoadError';
import GearImportLoadResult from './GearImportLoadResult';
import {
  findExistingGears,
  findWithinTime,
  getFreeWarehouseWeights,
  toWarehouseWeights,
  WAREHOUSE_TIMEOUT_MS,
} from './GearImportMatches';
import GearImportReview, {
  GearImportList,
  GearImportSaveResult,
} from './GearImportReview';
import GearImportStep from './GearImportStep';
import { parseLighterPackListId } from './LighterPackLink';
import {
  parseLighterPackItems,
  parseLighterPackListName,
} from './LighterPackList';
import { withTimeout } from './RequestTimeout';

const DEFAULT_TRIP_NAME = 'LighterPack';

/** LighterPack 목록 불러오기(GE-10) — 링크 입력 → 확인 → 창고 저장·여행 만들기. */
class GearImport {
  // `link`: 목록 붙여넣기(GE-12)가 넘기는 공유 링크.
  public static from(dispatcher: GearImportDispatcher, link = '') {
    return new GearImport(dispatcher, link);
  }

  private step = GearImportStep.Link;
  private loading = false;
  private loadError: GearImportLoadResult | null = null;
  // 불러오는 동안 링크를 바꾸거나 화면을 닫으면 올려서 그 결과를 버린다.
  private loadId = 0;
  // 2단계 — 확인과 저장.
  private readonly review: GearImportReview;

  private constructor(
    private readonly dispatcher: GearImportDispatcher,
    private link: string
  ) {
    this.review = GearImportReview.from(dispatcher, {
      isTripEnabled: true,
      hasRoles: true,
      getDefaultTripName: () => DEFAULT_TRIP_NAME,
    });

    makeAutoObservable<GearImport, 'dispatcher' | 'loadId' | 'review'>(this, {
      dispatcher: false,
      loadId: false,
      review: false,
    });
  }

  public initialize() {
    if (!this.dispatcher.isLoggedIn()) {
      this.dispatcher.showLogIn();

      return;
    }

    if (this.link !== '') {
      void this.load();
    }
  }

  public dispose() {
    this.cancelLoading();
  }

  public getStep() {
    return this.step;
  }

  // ── 1단계: 링크 ─────────────────────────────────────

  public getLink() {
    return this.link;
  }

  public setLink(value: string) {
    this.link = value;
    this.loadError = null;
    this.cancelLoading();
  }

  public canLoad() {
    return this.link.trim() !== '' && !this.loading;
  }

  public isLoading() {
    return this.loading;
  }

  public getLoadError() {
    return this.loadError;
  }

  public async load() {
    if (!this.canLoad()) {
      return;
    }

    if (!this.dispatcher.isLoggedIn()) {
      this.dispatcher.showLogIn();

      return;
    }

    this.startLoading();

    const loadId = this.loadId;
    const loaded = await this.loadList();

    if (loadId !== this.loadId) {
      return;
    }

    const result =
      typeof loaded === 'string' ? loaded : GearImportLoadResult.Success;

    if (typeof loaded !== 'string') {
      this.showList(loaded);
    }

    this.finishLoading(result);
    this.dispatcher.logLoad(result);
  }

  // 불러온 목록 또는 실패 이유.
  private async loadList(): Promise<GearImportList | GearImportLoadResult> {
    const listId = parseLighterPackListId(this.link);

    if (!listId) {
      return GearImportLoadResult.InvalidLink;
    }

    try {
      const { csv, contentDisposition } =
        await this.dispatcher.fetchList(listId);
      const items = parseLighterPackItems(csv);

      if (items.length === 0) {
        return GearImportLoadResult.Empty;
      }

      const warehouse = await withTimeout(
        this.dispatcher.getWarehouseGears(),
        WAREHOUSE_TIMEOUT_MS
      );
      // 창고에 이미 있는 장비를 먼저 가리고, 남은 항목만 카탈로그에서 찾는다.
      const existingGearIds = findExistingGears(items, warehouse);
      const finder = new CatalogMatchFinder(
        queries => this.dispatcher.searchCatalogGears(queries),
        getFreeWarehouseWeights(warehouse, new Set(existingGearIds.values()))
      );

      await findWithinTime(finder, () =>
        finder.find(items.filter(({ key }) => !existingGearIds.has(key)))
      );

      return {
        items,
        tripName: parseLighterPackListName(contentDisposition),
        warehouseWeights: toWarehouseWeights(warehouse),
        existingGearIds,
        matches: finder.getMatches(),
      };
    } catch (error) {
      return error instanceof GearImportLoadError
        ? error.result
        : GearImportLoadResult.Network;
    }
  }

  private cancelLoading() {
    this.loadId += 1;
    this.loading = false;
  }

  private startLoading() {
    this.loading = true;
    this.loadError = null;
  }

  private finishLoading(result: GearImportLoadResult) {
    this.loading = false;
    this.loadError = result === GearImportLoadResult.Success ? null : result;
  }

  private showList(list: GearImportList) {
    this.review.show(list);
    this.step = GearImportStep.Review;
  }

  // ── 2단계: 확인·저장 ────────────────────────────────

  public getReview() {
    return this.review;
  }

  // 끝나면 결과를, 저장하지 못했으면 null을 돌려준다(이유는 `GearImportReview.getSaveError`).
  public async save(): Promise<GearImportSaveResult | null> {
    const result = await this.review.save();

    if (result) {
      this.dispatcher.logSave(
        result.selectedCount,
        result.bagId !== null,
        result.linkedCount
      );
    }

    return result;
  }
}

export default GearImport;
