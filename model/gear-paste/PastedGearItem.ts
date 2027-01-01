/** `x2`처럼 이름인지 수량인지 모호한 표기를 수량으로 볼 때의 값(GE-12). */
export interface PastedQuantityHint {
  // 표기를 뺀 이름.
  readonly name: string;
  readonly quantity: number;
}

/** 붙여 넣은 글에서 읽은 장비 하나(GE-12). */
export interface PastedGearItem {
  // 원본 글의 줄 번호(0부터). 한 줄을 쉼표로 나눈 항목들은 번호가 같다.
  readonly lineIndex: number;
  // 원본 줄. 쉼표로 나눈 항목은 나뉜 조각이다.
  readonly source: string;
  readonly name: string;
  // 한 개 무게(g). 적혀 있지 않으면 null이고 0g과 다르다. `isWeightMultiplied`면 수량을 곱한 값이다.
  readonly weight: number | null;
  // 1~99의 정수(GQ-6).
  readonly quantity: number;
  // 수량이 정수가 아니거나 99를 넘어 무게에 곱하고 이름에 남겼는지(GE-10과 같은 규칙).
  readonly isWeightMultiplied: boolean;
  // 묶음 이름. 없으면 빈 문자열.
  readonly group: string;
  // `배낭: 엑소스 58`처럼 이름 앞에 적은 종류. 카테고리를 짐작하는 데만 쓴다. 없으면 빈 문자열.
  readonly typeName: string;
  // 표의 브랜드 칸. 없으면 빈 문자열.
  readonly brand: string;
  // 이름에 남겨 둔 모호한 수량 표기. 없으면 null.
  readonly quantityHint: PastedQuantityHint | null;
}

/** 붙여 넣은 글을 읽은 결과(GE-12). */
export interface PastedGearList {
  // 최대 `MAX_PASTED_ITEMS`개.
  readonly items: readonly PastedGearItem[];
  // 개수 제한으로 빠진 항목 수. 글자 수 제한으로 읽지 않은 부분은 세지 않는다.
  readonly skippedCount: number;
  // 글자 수 제한을 넘어 앞부분만 읽었는지.
  readonly isTooLong: boolean;
  // LighterPack 링크만 붙여 넣었으면 그 링크. 이때 `items`는 비어 있다.
  readonly lighterPackLink: string | null;
}
