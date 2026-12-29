import { parseGearWeight } from '@/model/gear/GearWeight';

interface WeighedGear {
  readonly id: string;
  readonly weight: unknown;
}

// 0 이상으로 읽을 수 있는 값인지. 문자열은 숫자로 시작해야 한다(음수·`NaN`·빈 값 제외).
const isReadableWeight = (value: unknown): boolean => {
  return typeof value === 'number'
    ? Number.isFinite(value) && value >= 0
    : typeof value === 'string' && /^[\s,]*\.?\d/.test(value);
};

/**
 * 여행의 총 무게(g). 저장값(`bag.weight`)을 읽을 수 없으면 담긴 장비의 합을 쓴다(BW-2).
 * 웹 공유 화면(`functions/bagSharePageText.js`의 `readOptionalWeight`)과 같은 조건이다. 저장값은 고치지 않는다.
 */
export const resolveBagTotalWeight = (
  storedWeight: unknown,
  gears: readonly WeighedGear[]
): number => {
  if (isReadableWeight(storedWeight)) {
    return parseGearWeight(storedWeight);
  }

  const uniqueGears = new Map(gears.map(({ id, weight }) => [id, weight]));

  return Array.from(uniqueGears.values()).reduce(
    (sum: number, weight) => sum + parseGearWeight(weight),
    0
  );
};
