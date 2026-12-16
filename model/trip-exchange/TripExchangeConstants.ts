// 여행 둘러보기(TripExchange.md · DM-39) 상수.

// 동의한 공유 범위 버전(DM-39 `termsVersion`). 공유 범위가 바뀌면 올리고 다시 동의를 받는다(TX-2).
// 2 = 2026-12-16 여행지 이름·끝난 여행 날씨·질문·댓글 추가.
export const TRIP_EXCHANGE_TERMS_VERSION = 2;

// 목록 페이지 크기(TX-4 무한 스크롤).
export const TRIP_EXCHANGE_PAGE_SIZE = 20;

// 미리 보기(TX-12) — 최근 공유순으로 이만큼 읽어 거른 뒤 `TRIP_EXCHANGE_PREVIEW_SIZE`개를 보인다.
export const TRIP_EXCHANGE_PREVIEW_QUERY_LIMIT = 10;
export const TRIP_EXCHANGE_PREVIEW_SIZE = 5;

// 홈 `다른 사람 배낭` 섹션(HM-18)에 보일 최대 카드 수 — 미리 보기 결과 중 앞에서부터.
export const HOME_TRIP_EXCHANGE_SIZE = 3;

// 목록 카드(TX-4)에 보일 주요 장비 수 — 나머지는 `외 N개`.
export const TRIP_EXCHANGE_COMPOSITION_LIMIT = 3;

// 미리 보기(TX-12)에서 첫 카드 아래 흐리게 깔 최대 카드 수.
export const TRIP_EXCHANGE_PREVIEW_BLURRED_SIZE = 2;

// 잠금 카드에 전체 개수를 말하는 최소 값(TX-12) — 서버 집계 근사치라 작을 때는 개수 없이 쓴다.
export const TRIP_EXCHANGE_LOCK_COUNT_MIN = 10;

// 공유 대상 여행의 최소 장비 수(TX-1·TX-3). 자격 판단은 서버가 하고, 앱은 안내 문구에만 쓴다.
export const TRIP_EXCHANGE_MIN_GEAR_COUNT = 5;

// 숨김·내 여행·차단 사용자를 걸러 낸 뒤 페이지가 비면 다음 페이지를 이어 읽는 최대 횟수(TX-4).
export const TRIP_EXCHANGE_MAX_EMPTY_PAGE_SKIPS = 5;

// 총 무게 상한 조건(그램, TX-4) — `5kg 이하`·`8kg 이하`·`10kg 이하`·`12kg 이하`.
export const TRIP_EXCHANGE_WEIGHT_LIMITS: readonly number[] = [
  5000, 8000, 10000, 12000,
];

// 질문·댓글(TX-13) 한 페이지 — 커뮤니티 댓글(CM-7)과 같은 20개.
export const TRIP_EXCHANGE_COMMENT_PAGE_SIZE = 20;

export const TRIP_EXCHANGE_CONSENTS_COLLECTION = 'trip-exchange-consents';
export const PUBLIC_TRIPS_COLLECTION = 'public-trips';
export const PUBLIC_TRIP_COMMENTS_COLLECTION = 'comments';
