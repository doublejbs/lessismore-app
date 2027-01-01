import app from '@/model/app/App';
import GearStore from '@/model/store/GearStore';
import Gear from '@/model/gear/Gear';
import GearFilter from '@/model/gear/GearFilter';
import CustomGearCategory from './CustomGearCategory';
import Firebase from '@/model/firebase/Firebase';
import LogInAlertManager from '@/model/login/LogInAlertManager';
import AbstractGearEdit from '../AbstractGearEdit';
import { ImperativeRouter } from 'expo-router';
import Order from '@/model/order/Order';
import Warehouse from '@/model/warehouse/Warehouse';
import BagDetail from '@/model/bag-detail/BagDetail';
import ToastManager from '@/model/toast/ToastManager';
import WarehouseFilter from '@/model/warehouse/WarehouseFilter';
import { guessGearCategoryFromName } from './GearCategoryGuess';
import { splitGearName } from './GearNameSplit';

// 폼을 열 때의 값(GE-11).
interface CustomGearDraft {
  readonly category: CustomGearCategory;
  // 사용자가 고른 카테고리로 볼지. 그렇다면 제품명으로 짐작하지 않는다.
  readonly isCategoryPicked: boolean;
  readonly name: string;
  readonly company: string;
}

class CustomGear extends AbstractGearEdit {
  // `name`: 검색 결과 없음 `직접 추가`(SR-11)가 넘기는 제품명 프리필. 선택 시트 진입은 빈 값.
  // `category`: 첫 여행 가이드 `직접 추가`(OB-6)가 넘기는 GearFilter 그룹 키 — 모르는 값이면 이름으로 짐작한다.
  public static new(navigate: ImperativeRouter, name = '', category = '') {
    return new CustomGear(
      navigate,
      app.getGearStore()!,
      app.getFirebase(),
      app.getLogInAlertManager()!,
      app.getToastManager()!,
      Order.new(Warehouse.ORDER_KEY),
      Order.new(BagDetail.ORDER_KEY),
      CustomGear.createDraft(name, category)
    );
  }

  // 넘겨받은 이름은 폼을 열 때 한 번만 브랜드와 제품명으로 나눈다 — 쓰는 도중에 글자가 옮겨 가지 않게.
  protected static createDraft(
    fullName: string,
    pickedCategory = ''
  ): CustomGearDraft {
    const { company, name } = splitGearName(fullName);
    const category = CustomGearCategory.new();
    const isCategoryPicked = category.hasFilter(pickedCategory);

    category.selectFilterWith(
      isCategoryPicked
        ? (pickedCategory as GearFilter)
        : guessGearCategoryFromName(name)
    );

    return { category, isCategoryPicked, name, company };
  }

  private isCategoryPicked: boolean;
  // `저장하고 하나 더`로 저장하는 중인지(계측용).
  private isAddingAnother = false;
  private isClosed = false;

  protected constructor(
    private readonly navigate: ImperativeRouter,
    private readonly gearStore: GearStore,
    private readonly firebase: Firebase,
    private readonly logInAlertManager: LogInAlertManager,
    private readonly toastManager: ToastManager,
    private readonly warehouseOrder: Order,
    private readonly bagDetailOrder: Order,
    { category, isCategoryPicked, name, company }: CustomGearDraft
  ) {
    super(category, name, company, '', '');
    this.isCategoryPicked = isCategoryPicked;
  }

  public async initialize() {
    if (!this.isLoggedIn()) {
      this.logInAlertManager.show();
    }
  }

  public override async register() {
    if (!this.checkCanSave()) {
      return;
    }

    await super.register();
  }

  /** 저장한 뒤 닫지 않고 빈 폼으로 되돌린다(GE-11). 저장하지 못했으면 false. */
  public async registerAndAddAnother(): Promise<boolean> {
    if (!this.checkCanSave()) {
      return false;
    }

    this.isAddingAnother = true;
    const isSaved = await this.save();
    this.isAddingAnother = false;

    if (isSaved) {
      this.reset();
      this.toastManager.show({ message: app.getL10n().t('gearEdit.saved') });
    }

    return isSaved;
  }

  protected showSaveFailed(messageKey = 'bagEdit.saveFailed') {
    this.toastManager.show({ message: app.getL10n().t(messageKey) });
  }

  // 저장 중이거나 이미 닫히는 화면이면 다시 눌러도 저장하지 않는다.
  // 비로그인이면 로그인 모달을 띄우고 입력은 그대로 둔다.
  private checkCanSave() {
    if (this.isLoading() || this.isClosed) {
      return false;
    }

    if (!this.isLoggedIn()) {
      this.logInAlertManager.show();

      return false;
    }

    return true;
  }

  private reset() {
    this.isCategoryPicked = false;
    this.setName('');
    this.setCompany('');
    this.setWeight('');
    this.setColor('');
  }

  public override selectFilter(filter: WarehouseFilter) {
    this.isCategoryPicked = true;
    super.selectFilter(filter);
  }

  protected override handleNameChanged() {
    if (!this.isCategoryPicked) {
      this.selectFilterWith(guessGearCategoryFromName(this.getName()));
    }
  }

  // 수동 폼은 항상 커스텀 장비를 생성한다(GE-2 폐기 — 카탈로그 검색·프리필 경로 없음).
  // 카탈로그 등록은 장비 추가 검색 플로우(GE-8)가 담당한다.
  public async _register() {
    const gear = new Gear(
      this.generateId(),
      this.getName(),
      this.getCompany(),
      this.getWeight(),
      true,
      true,
      this.getSelectedFilter(),
      [],
      [],
      [],
      Date.now(),
      this.getColor(),
      this.getCompany(),
      this.getName()
    );

    // `register`는 실패를 삼켜 저장된 것처럼 보인다 — 실패하면 입력을 남겨야 한다(GE-11).
    try {
      await this.gearStore.registerStrict([gear]);
    } catch (e) {
      console.log(e);
      this.showSaveFailed();
      throw e;
    }

    await this.warehouseOrder.saveLastOrderOption();
    await this.bagDetailOrder.saveLastOrderOption();
    app.getAnalyticsManager()?.logClick('gear_save', {
      mode: 'create',
      again: this.isAddingAnother,
    });

    return gear;
  }

  /** 화면이 내려갔는지 알린다. 저장 중에 시트를 쓸어내리면 `hide`를 거치지 않고 닫힌다. */
  public setClosed(value: boolean) {
    this.isClosed = value;
  }

  // 이미 닫힌 뒤에 저장이 끝나면 뒤로 가지 않는다 — 아래 화면까지 빠진다.
  public override hide() {
    if (this.isClosed) {
      return;
    }

    this.isClosed = true;
    this.navigate.back();
  }

  public isLoggedIn() {
    return this.firebase.isLoggedIn();
  }
}

export default CustomGear;
