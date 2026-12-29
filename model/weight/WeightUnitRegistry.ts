import WeightUnit from './WeightUnit';

// 표기 함수가 현재 단위를 읽는 레지스트리(L10nRegistry와 같은 방식). `app` 싱글톤을 직접
// import하면 순환이 생기므로 WeightUnitStore가 생성 시점에 자신을 등록한다.
// `unit`이 MobX observable이라 observer 컴포넌트가 단위 전환에 반응한다(WU-2).
interface WeightUnitSource {
  unit: WeightUnit;
}

let source: WeightUnitSource | null = null;

export const registerWeightUnit = (weightUnitSource: WeightUnitSource) => {
  source = weightUnitSource;
};

export const isImperialWeight = (): boolean => {
  return source?.unit === WeightUnit.Imperial;
};
