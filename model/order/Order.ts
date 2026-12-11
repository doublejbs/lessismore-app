import { makeAutoObservable } from 'mobx';
import OrderType from './OrderType';
import OrderOption from './OrderOption';
import LocalStorageManager from '../storage/LocalStorageManager';
import { createGearOrderOptions } from './GearOrderOptions';

class Order {
  /**
   * options를 넘기지 않으면 장비 목록 기본 옵션을 쓴다.
   * OrderOption은 선택 상태를 갖는 observable이라 상수 배열을 공유하면 Order 인스턴스끼리
   * 선택이 섞인다 — 옵션은 항상 `create*OrderOptions` 팩토리로 새 배열을 만들어 넘긴다.
   */
  public static new(key: string, options?: OrderOption[]) {
    return new Order(key, options ?? createGearOrderOptions());
  }

  private constructor(
    private readonly key: string,
    private readonly orderOptions: OrderOption[]
  ) {
    makeAutoObservable(this);
    this.orderOptions[0].select();
  }

  private getStorageKey() {
    return `selectedOrderType_${this.key}`;
  }

  public async initialize() {
    const saved = await LocalStorageManager.get<OrderType>(
      this.getStorageKey()
    );
    if (saved) {
      const option = this.orderOptions.find(opt => opt.getOrder() === saved);
      if (option) {
        this.setOrderOption(option);
        return;
      }
    } else {
      this.orderOptions[0].select();
    }
  }

  public getSelectedOrderName() {
    return this.orderOptions.find(option => option.isSelected())?.getName();
  }

  public mapOrderOptions<R>(callback: (option: OrderOption) => R) {
    return this.orderOptions.map(callback);
  }

  /**
   * 장비를 담은·지운 뒤 창고·배낭 편집 정렬을 `최근 추가순`으로 되돌린다(의도된 동작).
   * 단, 창고가 `직접 정렬`(WH-9)이면 건드리지 않는다 — 사용자가 만든 순서를 버리지 않는다.
   * 되돌릴 값은 옵션 배열 순서에 기대지 않고 `CreatedDesc`로 명시한다(창고 옵션 끝은 `직접 정렬`이다).
   */
  public async saveLastOrderOption() {
    const saved = await LocalStorageManager.get<OrderType>(
      this.getStorageKey()
    );

    if (saved === OrderType.Manual) {
      return;
    }

    await LocalStorageManager.set(this.getStorageKey(), OrderType.CreatedDesc);
  }

  public setOrderOption(orderOption: OrderOption) {
    this.orderOptions.forEach(option => option.deselect());
    this.orderOptions.find(option => option.equals(orderOption))?.select();
    LocalStorageManager.set(this.getStorageKey(), orderOption.getOrder());
  }

  public getSelectedOrderType() {
    return this.orderOptions.find(option => option.isSelected())?.getOrder();
  }
}

export default Order;
