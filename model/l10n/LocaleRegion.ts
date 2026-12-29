// 로캘 식별자에서 지역 코드만 읽는다. 플랫폼마다 형식이 다르다:
// iOS `en_US@rg=gbzzzz` · Android `en_US_#u-rg-gbzzzz` · 웹 `en-US`.

// 지역을 따로 고른 사용자는 `rg` 키워드에 실제 지역이 실린다 — 언어의 지역보다 우선한다.
const REGION_OVERRIDE_PATTERN = /[@;-]rg[=-]([a-z]{2})/i;
const REGION_PATTERN = /^(?:[a-z]{2}|\d{3})$/i;

/** 지역 코드(대문자). 읽지 못하면 빈 문자열. */
export const parseLocaleRegion = (localeIdentifier: string): string => {
  const override = REGION_OVERRIDE_PATTERN.exec(localeIdentifier);

  if (override) {
    return override[1].toUpperCase();
  }

  // `@…`·`#…`·`-u-…` 확장 앞까지만 본다 — 뒤에는 지역처럼 생긴 두 글자 키가 온다.
  const [base] = localeIdentifier.split(/[@#.]|[-_][a-z0-9][-_]/i);
  const region = base
    .split(/[-_]/)
    .slice(1)
    .find(part => REGION_PATTERN.test(part));

  return region?.toUpperCase() ?? '';
};
