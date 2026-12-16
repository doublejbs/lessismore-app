/**
 * 장비 무게 값(그램)을 숫자로 읽는다 — 서버 함수 `readWeight`(웹 레포
 * `functions/tripExchangeSnapshot.js`)와 같은 규칙.
 *
 * 1. number면 그대로.
 * 2. string이면 쉼표를 모두 지우고 앞뒤 공백을 뗀 뒤 `Number()`.
 * 3. 2가 NaN이면 같은 문자열(쉼표 제거)에 `parseFloat` — 앞쪽 숫자만 읽는다(`"652g"` → 652).
 * 4. 그 밖의 타입·NaN·Infinity·음수는 0.
 *
 * 예: 650 → 650, `"1,250"` → 1250, `" 652g "` → 652, `"abc"` → 0, `"-5"` → 0.
 * 복사(TX-9)의 같은 장비 판정·무게 합계가 서버 사본과 어긋나지 않게 이 함수 하나만 쓴다.
 */
export const parseGearWeight = (value: unknown): number => {
  let weight = NaN;

  if (typeof value === 'number') {
    weight = value;
  } else if (typeof value === 'string') {
    const withoutCommas = value.replace(/,/g, '');

    weight = Number(withoutCommas.trim());

    if (Number.isNaN(weight)) {
      weight = parseFloat(withoutCommas);
    }
  }

  if (!Number.isFinite(weight) || weight < 0) {
    return 0;
  }

  return weight;
};
