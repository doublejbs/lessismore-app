import OrderOption from './OrderOption';
import OrderType from './OrderType';
import { createGearOrderOptions } from './GearOrderOptions';

/**
 * 창고 정렬 옵션(WH-3). 장비 목록 기본 4개 뒤에 `직접 정렬`(WH-9)을 붙인다.
 * `직접 정렬`은 창고에만 있다 — 배낭 편집(BD-4)은 `createGearOrderOptions` 4개 그대로다.
 */
export const createWarehouseOrderOptions = (): OrderOption[] => [
  ...createGearOrderOptions(),
  OrderOption.fromKey('common.order.manual', OrderType.Manual),
];
