import Gear from '../gear/Gear';
import GearFilter from '../gear/GearFilter';
import OrderType from '../order/OrderType';

interface WarehouseDispatcherType {
  getList(filters: GearFilter[], order: OrderType): Promise<Gear[]>;
  remove(gear: Gear): Promise<void>;
  // WH-9 직접 정렬 순서 저장(`users/{uid}.gearOrder`)
  saveGearOrder(ids: string[]): Promise<void>;
  // WH-9 정렬 없이 읽은 사용자 장비 ID 전체
  getAllGearIds(): Promise<string[]>;
}

export default WarehouseDispatcherType;
