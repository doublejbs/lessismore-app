// AD-1 빈도. 목록의 첫 광고는 6번째 항목 뒤, 이후 10개마다 하나다.
export const AD_FIRST_POSITION = 6;

export const AD_INTERVAL = 10;

// AD-5: 화면에 가까워진 광고만 요청한다 — 화면에 보이는 마지막 항목에서 이만큼 앞선 자리까지.
// 광고 간격(10)보다 조금 넓어 다음 광고 하나만 미리 받는다.
export const AD_REQUEST_LOOKAHEAD = 12;

/**
 * AD-3: 맞춤 광고를 쓰는지. **false면 ATT(추적 안내 시트·시스템 팝업)를 절대 부르지 않고** 모든 요청을
 * 비맞춤으로 보낸다(2026-12-23 사용자 결정).
 *
 * 지금 바이너리에는 `NSUserTrackingUsageDescription`이 없어(app.json에서 expo-tracking-transparency 플러그인
 * 제거) ATT를 부르는 순간 iOS가 앱을 종료한다. true로 바꾸려면 그 플러그인을 되살린 **새 스토어 빌드**와
 * 개인정보 라벨(추적) 신고가 먼저다 — OTA로 켜지 말 것.
 */
export const PERSONALIZED_ADS_ENABLED: boolean = false;
