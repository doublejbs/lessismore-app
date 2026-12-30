/**
 * 앞서 불러온 장비인지 가를 때 견주는 무게(g, GE-10). 수량에 따라 저장된 자릿수가 달라 정수로 맞춘다.
 * 0g은 무게를 모른다는 뜻이라 0.3g처럼 반올림해 0이 되는 무게와 섞지 않는다.
 */
export const toComparableWeight = (weight: number): number | null => {
  return weight > 0 ? Math.round(weight) : null;
};
