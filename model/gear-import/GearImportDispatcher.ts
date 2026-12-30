import app from '@/model/app/App';
import { getUpcomingWeekend } from '@/model/bag/QuickBagDefaults';
import BagDetail from '@/model/bag-detail/BagDetail';
import { GearRoleMap } from '@/model/gear-role/GearRoles';
import { GearQuantityMap } from '@/model/gear-quantity/GearQuantities';
import Order from '@/model/order/Order';
import { CatalogSearchResult } from '@/model/search/SearchStore';
import { GearData, GearWithMemo, OnGearsSaved } from '@/model/store/GearStore';
import Warehouse from '@/model/warehouse/Warehouse';
import { CatalogQuery } from './CatalogGearMatcher';
import GearImportLoadError from './GearImportLoadError';
import GearImportLoadResult from './GearImportLoadResult';
import { getLighterPackCsvUrl } from './LighterPackLink';

const REQUEST_TIMEOUT_MS = 10000;

// LighterPack은 없는 목록에 400을 준다(2026-12-23 확인).
const NOT_FOUND_STATUSES = [400, 404];

export interface LighterPackResponse {
  readonly csv: string;
  readonly contentDisposition: string | null;
}

/** LighterPack 요청과 창고·여행 저장(GE-10). */
class GearImportDispatcher {
  public static new() {
    return new GearImportDispatcher();
  }

  private constructor() {}

  public isLoggedIn(): boolean {
    return app.getFirebase().isLoggedIn();
  }

  public isOffline(): boolean {
    return app.getNetworkStatus()?.isOffline() ?? false;
  }

  // 시간 제한은 본문을 다 읽을 때까지 건다. 실패는 항상 `GearImportLoadError`로 던진다.
  public async fetchList(listId: string): Promise<LighterPackResponse> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => {
      controller.abort();
    }, REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(getLighterPackCsvUrl(listId), {
        credentials: 'omit',
        signal: controller.signal,
      });

      if (NOT_FOUND_STATUSES.includes(response.status)) {
        throw new GearImportLoadError(GearImportLoadResult.NotFound);
      }

      if (!response.ok) {
        throw new GearImportLoadError(GearImportLoadResult.Network);
      }

      return {
        csv: await response.text(),
        contentDisposition: response.headers.get('content-disposition'),
      };
    } catch (error) {
      if (error instanceof GearImportLoadError) {
        throw error;
      }

      throw new GearImportLoadError(GearImportLoadResult.Network);
    } finally {
      clearTimeout(timeoutId);
    }
  }

  public async getWarehouseGears(): Promise<GearData[]> {
    return app.getGearStore()!.getWarehouseGearData();
  }

  public async searchCatalogGears(
    queries: readonly CatalogQuery[]
  ): Promise<CatalogSearchResult[]> {
    return app.getSearchStore()!.searchCatalogGears(queries);
  }

  // 커스텀 장비 신규 저장(CustomGear)처럼 저장 뒤 창고·배낭 편집 정렬을 `최근 추가순`으로 되돌린다.
  public async registerGears(
    entries: GearWithMemo[],
    onSaved: OnGearsSaved
  ): Promise<void> {
    const gearStore = app.getGearStore()!;

    // 연결이 끊기면 트랜잭션은 바로 실패하고 배치는 대기열에 남는다. 먼저 실패해야 남는 쓰기가 없다.
    await gearStore.registerCatalogGearsWithMemo(
      entries.filter(({ gear }) => !gear.getIsCustom()),
      onSaved
    );
    await gearStore.registerCustomGearsWithMemo(
      entries.filter(({ gear }) => gear.getIsCustom()),
      onSaved
    );
    await Order.new(Warehouse.ORDER_KEY).saveLastOrderOption();
    await Order.new(BagDetail.ORDER_KEY).saveLastOrderOption();
  }

  // 날짜는 묻지 않고 다가오는 주말 1박을 쓴다(OB-4와 같은 기본값).
  public async createTrip(
    name: string,
    gearIds: string[],
    gearRoles: GearRoleMap,
    gearQuantities: GearQuantityMap
  ): Promise<string> {
    const { startDate, endDate } = getUpcomingWeekend();
    const { bagId } = await app
      .getBagStore()!
      .createFromGears(
        name,
        gearIds,
        startDate,
        endDate,
        gearRoles,
        gearQuantities
      );

    return bagId;
  }

  public showLogIn(): void {
    app.getLogInAlertManager()?.show();
  }

  public logLoad(result: GearImportLoadResult): void {
    app.getAnalyticsManager()?.logClick('gear_import_load', { result });
  }

  public logSave(count: number, withTrip: boolean, linkedCount: number): void {
    app.getAnalyticsManager()?.logClick('gear_import_save', {
      count,
      with_trip: withTrip,
      linked_count: linkedCount,
    });
  }
}

export default GearImportDispatcher;
