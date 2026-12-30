/** 여행 문서의 장비별 값(`{ [gearId]: 값 }`)을 읽는 공통 함수 — `gearRoles`·`gearQuantities`가 함께 쓴다. */

/** 저장된 값을 항목 목록으로 읽는다. 객체가 아니면 비어 있는 것으로 본다. */
export const toGearMapEntries = (value: unknown): [string, unknown][] => {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? Object.entries(value)
    : [];
};

/** 저장된 필드에 키가 실제로 있는 장비 ID. 모르는 값이어도 지울 대상이다(BW-4). */
export const getStoredGearIds = (
  value: unknown,
  gearIds: readonly string[]
): string[] => {
  const storedIds = new Set(toGearMapEntries(value).map(([gearId]) => gearId));

  return Array.from(new Set(gearIds)).filter(gearId => storedIds.has(gearId));
};

/** 담긴 장비의 값만 남긴다. */
export const pickGearMap = <T>(
  values: ReadonlyMap<string, T>,
  gearIds: readonly string[]
): Record<string, T> => {
  const included = new Set(gearIds);

  return Object.fromEntries(
    Array.from(values).filter(([gearId]) => included.has(gearId))
  );
};
