import app from '@/model/app/App';
import { getUpcomingWeekend } from '@/model/bag/QuickBagDefaults';
import Gear, { toGearExtra } from '@/model/gear/Gear';
import BagStore from '@/model/store/BagStore';
import { parseGearWeight } from '@/model/gear/GearWeight';
import { addGearQuantity } from '@/model/gear-quantity/GearQuantities';
import GearStore, { GearData } from '@/model/store/GearStore';
import PublicTrip from './PublicTrip';
import PublicTripGear, { toCustomMatchKey } from './PublicTripGear';

export interface TripExchangeCopyResult {
  readonly bagId: string;
  // 이번 복사로 창고에 새로 들어간 장비 수(토스트 안내, TX-9).
  readonly addedGearCount: number;
  // 새 여행에 담아야 했던 장비 수와 실제로 담긴 수 — 다르면 일부만 복사된 것이다.
  readonly expectedGearCount: number;
  readonly includedGearCount: number;
}

// 원본 박수를 모를 때의 기간(TX-9 — 박수를 모르면 1박).
const DEFAULT_COPY_NIGHTS = 1;

const generateGearId = () => {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
};

/**
 * 남의 공유 배낭을 내 여행으로 복사한다(TX-9). **원본 소유자의 문서는 읽지도 쓰지도 않는다** —
 * 공개 사본(`public-trips`)의 장비 목록만 보고 내 창고에 장비를 마련한 뒤 여행 문서를 마지막에 만든다.
 *
 * - 카탈로그 장비: 내 창고에 같은 id가 있으면 그대로, 없으면 카탈로그 장비를 창고에 추가한다
 *   (검색에서 담기와 같은 `GearStore.register` — gear-rank·brand-rank도 같은 규칙으로 센다).
 * - 커스텀 장비: 내 창고에 이름·브랜드·무게가 같은 장비가 있으면 그것을, 없으면 같은 값으로 새로 만든다.
 * - 날짜는 새 여행 만들기(BAG-2)처럼 다가오는 토요일 시작, 기간은 원본 박수(당일이면 같은 날, 모르면 1박).
 * - 중간 실패로 이미 추가된 장비는 남겨도 된다(창고 장비라 무해). 창고 등록이 실패해도 여행은
 *   실제로 창고에 있는 장비만으로 만든다 — 하나도 없으면 `BagStore.createFromGears`가 던진다.
 */
class TripExchangeCopy {
  public static new() {
    return new TripExchangeCopy(app.getGearStore()!, app.getBagStore()!);
  }

  private constructor(
    private readonly gearStore: GearStore,
    private readonly bagStore: BagStore
  ) {}

  public async copy(trip: PublicTrip): Promise<TripExchangeCopyResult> {
    const warehouse = await this.gearStore.getWarehouseGearData();
    const ownedIds = new Set(warehouse.map(gear => gear.id));
    const customIndex = this.indexByMatchKey(warehouse);
    const catalogGears = await this.loadMissingCatalogGears(
      trip.getGears(),
      ownedIds
    );
    const gearIds: string[] = [];
    // 원본에서 다른 장비였어도 내 창고의 같은 장비로 이어지면 수량을 더한다 — 총 무게가 본 것과 같게(GQ-5).
    const gearQuantities = new Map<string, number>();
    const include = (gearId: string, gear: PublicTripGear) => {
      gearIds.push(gearId);
      addGearQuantity(gearQuantities, gearId, gear.getQuantity());
    };
    const toRegister: Gear[] = [];

    trip.getGears().forEach(gear => {
      if (!gear.isCustom()) {
        if (!ownedIds.has(gear.getId())) {
          toRegister.push(
            catalogGears.get(gear.getId()) ?? this.toCatalogGear(gear)
          );
          ownedIds.add(gear.getId());
        }

        include(gear.getId(), gear);

        return;
      }

      const matchKey = gear.getCustomMatchKey();
      const existingId = customIndex.get(matchKey);

      if (existingId) {
        include(existingId, gear);

        return;
      }

      const created = this.toCustomGear(gear);

      customIndex.set(matchKey, created.getId());
      toRegister.push(created);
      include(created.getId(), gear);
    });

    if (toRegister.length > 0) {
      try {
        await this.gearStore.registerStrict(toRegister);
      } catch (error) {
        // 일부 배치만 실패했을 수 있다 — 여행은 실제로 창고에 들어간 장비로 만들고 부분 복사로 알린다.
        console.warn('복사 장비 창고 등록 실패:', error); // l10n-ignore: 개발자 로그
      }
    }

    const { startDate, endDate } = this.getCopyDates(trip);
    const { bagId, gearIDs: includedIds } =
      await this.bagStore.createFromGears(
        trip.getName(),
        gearIds,
        startDate,
        endDate,
        undefined,
        gearQuantities
      );
    const included = new Set(includedIds);

    return {
      bagId,
      addedGearCount: toRegister.filter(gear => included.has(gear.getId()))
        .length,
      expectedGearCount: new Set(gearIds).size,
      includedGearCount: included.size,
    };
  }

  // 다가오는 토요일부터 원본 박수만큼(TX-9). 0박이면 같은 날에 끝난다.
  private getCopyDates(trip: PublicTrip) {
    const { startDate } = getUpcomingWeekend();
    const nights = trip.getNights() ?? DEFAULT_COPY_NIGHTS;

    return { startDate, endDate: startDate.add(Math.max(nights, 0), 'day') };
  }

  private indexByMatchKey(warehouse: GearData[]) {
    const index = new Map<string, string>();

    warehouse.forEach(gear => {
      const key = toCustomMatchKey(
        gear.nameKorean || gear.name || '',
        gear.companyKorean || gear.company || '',
        parseGearWeight(gear.weight)
      );

      if (!index.has(key)) {
        index.set(key, gear.id);
      }
    });

    return index;
  }

  // 창고에 없는 카탈로그 장비를 카탈로그 원본으로 읽는다. 원본이 없으면 사본 값으로 대신한다.
  private async loadMissingCatalogGears(
    gears: PublicTripGear[],
    ownedIds: Set<string>
  ) {
    const missingIds = Array.from(
      new Set(
        gears
          .filter(gear => !gear.isCustom() && !ownedIds.has(gear.getId()))
          .map(gear => gear.getId())
      )
    );
    const loaded = await Promise.all(
      missingIds.map(async id => {
        try {
          return await this.gearStore.getCatalogGear(id);
        } catch {
          return null;
        }
      })
    );
    const result = new Map<string, Gear>();

    loaded.forEach(catalogGear => {
      if (catalogGear) {
        result.set(catalogGear.getId(), this.toWarehouseCopy(catalogGear));
      }
    });

    return result;
  }

  // 카탈로그 문서의 사용 기록 배열은 내 것이 아니다 — 창고 사본은 빈 배열로 시작한다.
  private toWarehouseCopy(catalogGear: Gear) {
    return new Gear(
      catalogGear.getId(),
      catalogGear.getName() ?? '',
      catalogGear.getCompany() ?? '',
      catalogGear.getWeight() ?? '',
      true,
      false,
      catalogGear.getCategory() ?? '',
      [],
      [],
      [],
      Date.now(),
      catalogGear.getColor() ?? '',
      catalogGear.getCompanyKorean() ?? '',
      catalogGear.getNameKorean() ?? '',
      catalogGear.getExtra()
    );
  }

  private toCatalogGear(gear: PublicTripGear) {
    return new Gear(
      gear.getId(),
      gear.getName(),
      gear.getCompany(),
      String(gear.getWeight()),
      true,
      false,
      gear.getCategory(),
      [],
      [],
      [],
      Date.now(),
      '',
      gear.getCompanyKorean(),
      gear.getNameKorean(),
      toGearExtra({ nameJapanese: gear.getNameJapanese() })
    );
  }

  // 커스텀 장비 직접 추가(CustomGear)와 같은 모양으로 만든다.
  private toCustomGear(gear: PublicTripGear) {
    return new Gear(
      generateGearId(),
      gear.getName(),
      gear.getCompany(),
      String(gear.getWeight()),
      true,
      true,
      gear.getCategory(),
      [],
      [],
      [],
      Date.now(),
      '',
      gear.getCompanyKorean(),
      gear.getNameKorean()
    );
  }
}

export default TripExchangeCopy;
