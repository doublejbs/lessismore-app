import { makeAutoObservable, runInAction } from 'mobx';
import { getSystemRegionCode } from '@/model/l10n/SystemLocale';
import LocalStorageManager from '@/model/storage/LocalStorageManager';
import WeightUnit from './WeightUnit';
import { registerWeightUnit } from './WeightUnitRegistry';

const WEIGHT_UNIT_STORAGE_KEY = 'weightUnit';
const IMPERIAL_REGION_CODE = 'US';

const isWeightUnit = (value: unknown): value is WeightUnit => {
  return Object.values(WeightUnit).includes(value as WeightUnit);
};

// 언어가 아니라 지역으로 정한다 — 영국·캐나다·호주는 영어를 써도 kg·g다(WU-1).
const getSystemWeightUnit = (): WeightUnit => {
  return getSystemRegionCode() === IMPERIAL_REGION_CODE
    ? WeightUnit.Imperial
    : WeightUnit.Metric;
};

/** 무게 단위 설정(WU-1). 계정이 아니라 기기에 저장한다. */
class WeightUnitStore {
  public static new() {
    return new WeightUnitStore();
  }

  public unit: WeightUnit = WeightUnit.Metric;

  private constructor() {
    makeAutoObservable(this);
    registerWeightUnit(this);
  }

  // 첫 화면이 그려지기 전에 끝나야 한다 — `kg`이 보였다가 `lb`로 바뀌지 않게.
  public async initialize() {
    const storedUnit = await LocalStorageManager.get<unknown>(
      WEIGHT_UNIT_STORAGE_KEY
    );

    runInAction(() => {
      this.unit = isWeightUnit(storedUnit) ? storedUnit : getSystemWeightUnit();
    });
  }

  public async setUnit(unit: WeightUnit) {
    this.unit = unit;

    await LocalStorageManager.set(WEIGHT_UNIT_STORAGE_KEY, unit);
  }
}

export default WeightUnitStore;
