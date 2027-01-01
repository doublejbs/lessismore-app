import { ImperativeRouter } from 'expo-router';
import CustomGear from './CustomGear';
import app from '@/model/app/App';
import Gear from '@/model/gear/Gear';
import Order from '@/model/order/Order';
import Warehouse from '@/model/warehouse/Warehouse';
import BagDetail from '@/model/bag-detail/BagDetail';

class CustomGearForBag extends CustomGear {
  // `name`: 배낭 검색 결과 없음 `직접 추가`(SR-11)의 제품명 프리필.
  public static newForBag(navigate: ImperativeRouter, bagId: string, name = '') {
    return new CustomGearForBag(navigate, bagId, name);
  }

  // 창고에는 저장됐지만 배낭에 담지 못한 장비. 그대로 다시 저장하면 새로 만들지 않고 담기만 한다.
  private unpackedGear: Gear | null = null;

  private constructor(
    navigate: ImperativeRouter,
    private readonly bagId: string,
    name: string
  ) {
    super(
      navigate,
      app.getGearStore()!,
      app.getFirebase(),
      app.getLogInAlertManager()!,
      app.getToastManager()!,
      Order.new(Warehouse.ORDER_KEY),
      Order.new(BagDetail.ORDER_KEY),
      CustomGear.createDraft(name)
    );
  }

  public override async _register(): Promise<Gear> {
    const gear =
      this.unpackedGear && this.isSameInput(this.unpackedGear)
        ? this.unpackedGear
        : await super._register();

    this.unpackedGear = gear;

    try {
      await app.getBagStore()!.addGear(this.bagId, gear);
    } catch (e) {
      this.showSaveFailed('gearEdit.bagAddFailed');
      throw e;
    }

    this.unpackedGear = null;

    return gear;
  }

  private isSameInput(gear: Gear) {
    return (
      gear.getName() === this.getName() &&
      gear.getCompany() === this.getCompany() &&
      gear.getWeight() === this.getWeight() &&
      gear.getColor() === this.getColor() &&
      gear.getCategory() === this.getSelectedFilter()
    );
  }
}

export default CustomGearForBag;
