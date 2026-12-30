import { action, makeObservable, observable } from 'mobx';
import { ImperativeRouter } from 'expo-router';
import AbstractGearEdit from '@/model/gear/AbstractGearEdit';
import CustomGearCategory from '@/model/gear/custom/CustomGearCategory';
import Gear from '@/model/gear/Gear';
import GearEditDispatcher from '@/model/gear/edit/GearEditDispatcher';
import app from '@/model/app/App';
import AlertManager from '@/model/alert/AlertManager';
import ToastManager from '@/model/toast/ToastManager';
import AppLanguage from '@/model/l10n/AppLanguage';
import { getAppLanguage } from '@/model/l10n/L10nRegistry';

interface EditedPair {
  canonical: string;
  korean: string;
}

interface ResolveEditedPairParams {
  input: string;
  canonical: string;
  korean: string;
}

// 입력값을 화면에 보이던 칸에 쓰고, 다른 칸은 비어 있거나 같은 값이었을 때만 함께 바꾼다(GE-4).
const resolveEditedPair = ({
  input,
  canonical,
  korean,
}: ResolveEditedPairParams): EditedPair => {
  const trimmed = input.trim();
  const isDisplayedKorean =
    getAppLanguage() === AppLanguage.Korean ? korean !== '' : canonical === '';
  const displayedValue = isDisplayedKorean ? korean : canonical;

  // 칸을 비우면 두 칸 모두 지운다 — 한쪽만 지우면 다른 쪽 표기가 다시 보인다.
  // 제품명은 검증(validate)이 빈 값을 막으므로 브랜드에만 해당한다.
  if (trimmed === '') {
    return { canonical: '', korean: '' };
  }

  if (trimmed === displayedValue.trim()) {
    return { canonical, korean };
  }

  const otherValue = isDisplayedKorean ? canonical : korean;
  const shouldSyncOther = otherValue === '' || otherValue === displayedValue;

  if (isDisplayedKorean) {
    return {
      canonical: shouldSyncOther ? trimmed : canonical,
      korean: trimmed,
    };
  }

  return {
    canonical: trimmed,
    korean: shouldSyncOther ? trimmed : korean,
  };
};

class GearEdit extends AbstractGearEdit {
  public static from(
    dispatcher: GearEditDispatcher,
    navigate: ImperativeRouter,
    category: CustomGearCategory
  ) {
    return new GearEdit(
      dispatcher,
      navigate,
      category,
      app.getAlertManager()!,
      app.getToastManager()!
    );
  }

  private gear: Gear | null = null;
  @observable private initialized = false;
  @observable private initialWeight = '';
  // 장비 메모 입력값과 진입 시 원래 값(GE-9). 원래 값과 다를 때만 저장한다.
  @observable private memo = '';
  private initialMemo = '';
  // 진입 시 프리필한 제품명 — 저장할 때 이름을 고쳤는지 가른다(GE-4).
  private initialName = '';
  private onRegister: (gear: Gear) => Promise<void> = async () => {};

  private constructor(
    private readonly dispatcher: GearEditDispatcher,
    private readonly navigate: ImperativeRouter,
    category: CustomGearCategory,
    private readonly alertManager: AlertManager,
    private readonly toastManager: ToastManager
  ) {
    super(category, '', '', '', '');
    makeObservable(this);
  }

  public async initialize(id: string) {
    this.setGear(await this.dispatcher.getGear(id));

    if (this.gear) {
      // 화면에 보이는 값으로 프리필한다(GE-4).
      this.initialName = this.gear.getDisplayName();
      this.setName(this.initialName);
      this.setWeight(this.gear.getWeight());
      this.setInitialWeight(this.gear.getWeight());
      this.setCompany(this.gear.getDisplayCompany());
      // 세분 카테고리는 그룹(GearFilter)으로 매핑해 선택한다(DM-4).
      this.selectFilterWith(this.gear.getGroupCategory());
      this.setColor(this.gear.getColor());
      // 기존 메모를 프리필한다(GE-9).
      this.setMemo(this.gear.getMemo());
      this.initialMemo = this.gear.getMemo();
      this.setInitialized(true);
    }
  }

  public override async _register(): Promise<Gear> {
    // 제품명·브랜드는 보이던 칸에 쓴다 — 다른 언어 표기는 비어 있거나 같을 때만 함께 바꾼다(GE-4).
    // 일본어 이름이 보이던 장비를 고치지 않고 저장하면 그 값이 `name`을 덮어쓰지 않게 먼저 가른다.
    const isNameChanged = this.getName().trim() !== this.initialName.trim();
    const currentNames = {
      canonical: this.gear?.getName() ?? '',
      korean: this.gear?.getNameKorean() ?? '',
    };
    const nameValues = isNameChanged
      ? resolveEditedPair({ input: this.getName(), ...currentNames })
      : currentNames;

    const companyValues = resolveEditedPair({
      input: this.getCompany(),
      canonical: this.gear?.getCompany() ?? '',
      korean: this.gear?.getCompanyKorean() ?? '',
    });

    // 메모는 앞뒤 공백을 지워 저장한다(GE-9).
    const trimmedMemo = this.memo.trim();

    // 이름을 고치면 일본어 이름을 비운다 — 고친 이름이 가려지지 않게(L10N-13).
    const { nameJapanese, ...restExtra } = this.gear?.getExtra() ?? {};
    const shouldClearNameJapanese = isNameChanged && Boolean(nameJapanese);

    const updatedGear = new Gear(
      this.gear?.getId() ?? '',
      nameValues.canonical,
      companyValues.canonical,
      this.getWeight(),
      true,
      this.gear?.getIsCustom() ?? false,
      this.getSelectedFilter(),
      this.gear?.getUseless() ?? [],
      this.gear?.getUsed() ?? [],
      this.gear?.getBags() ?? [],
      this.gear?.getCreateDate() ?? Date.now(),
      this.getColor(),
      companyValues.korean,
      nameValues.korean,
      // 기존 gear에서 재구성 — specs/size 등 신규 필드를 보존한다.
      // 메모는 새 값으로 바꿔 담는다 — getData()에는 들어가지 않으므로 표시용이다(GE-9).
      {
        ...restExtra,
        ...(nameJapanese && !isNameChanged ? { nameJapanese } : {}),
        memo: trimmedMemo,
      }
    );

    await this.dispatcher.update(updatedGear, shouldClearNameJapanese);

    // 메모는 getData()와 별도로 사용자 장비 문서에만 쓴다 — 바뀌었을 때만(GE-9, DM-3).
    // 메모 저장이 실패해도 나머지 저장(배낭 무게·완료 처리)은 이어 간다 — 실패는 토스트로 알린다.
    if (trimmedMemo !== this.initialMemo) {
      try {
        await this.dispatcher.saveMemo(updatedGear.getId(), trimmedMemo);
      } catch {
        this.toastManager.show({
          message: app.getL10n().t('gearEdit.memoSaveFailed'),
        });
      }
    }

    if (this.initialWeight !== updatedGear.getWeight()) {
      await this.dispatcher.updateBagWeight(
        this.gear?.getBags() ?? [],
        updatedGear.getId(),
        this.initialWeight,
        updatedGear.getWeight()
      );
    }

    await this.onRegister(updatedGear);

    app.getAnalyticsManager()?.logClick('gear_save', { mode: 'edit' });

    return updatedGear;
  }

  public getMemo() {
    return this.memo;
  }

  @action
  public setMemo(memo: string) {
    this.memo = memo;
  }

  @action
  private setGear(gear: Gear) {
    this.gear = gear;
  }

  @action
  private setInitialized(value: boolean) {
    this.initialized = value;
  }

  public isInitialized() {
    return this.initialized;
  }

  public override hide(): void {
    this.navigate.back();
  }

  public delete() {
    if (!this.gear) return;

    this.alertManager.show({
      message: app.getL10n().t('gearEdit.deleteConfirm', {
        name: this.gear.getDisplayName(),
      }),
      confirmText: app.getL10n().t('gearEdit.deleteAction'),
      onConfirm: async () => {
        await this.deleteGear();
      },
    });
  }

  private async deleteGear() {
    if (!this.gear) return;

    await this.dispatcher.remove(this.gear);
    app.getAnalyticsManager()?.logClick('gear_delete', { from: 'edit' });
    this.toastManager.show({ message: app.getL10n().t('gearEdit.deleted') });
    // 삭제한 장비의 상세로 돌아갈 수는 없으니 목록으로 보낸다. 창고는 탭이 아니라
    // 푸시 라우트가 됐다(HM-0) — 경로만 바뀌고 도착지는 그대로다.
    this.navigate.replace('/warehouse');
  }

  @action
  private setInitialWeight(weight: string) {
    this.initialWeight = weight;
  }
}

export default GearEdit;
