# 앱 라이프사이클 (초기화 · OTA · 전역 알림 · 탭 구조)

| 항목 | 내용 |
| --- | --- |
| 상태 | as-built (2026-06-10 코드 기준) |
| ID 프리픽스 | `APP` |
| 주요 코드 | `app/_layout.tsx`, `app/(tabs)/_layout.tsx`, `model/app/App.ts`, `model/alert/`, `model/toast/`, `model/storage/LocalStorageManager.ts`, `components/Layout.tsx`, `hot-updater.config.ts` |
| 관련 스펙 | [DataModel.md](DataModel.md), [Auth.md](Auth.md), [Community.md](Community.md) |

## 1. 개요

앱 부팅부터 첫 화면까지의 시퀀스, OTA 업데이트, 전역 Alert/Toast, 탭 네비게이션, 공통 UI 규칙을 정의한다.

## 2. 화면 및 진입

```
app/_layout.tsx (RootLayout, 네이티브는 HotUpdater.wrap)
  → 폰트 로드 + app.initialize() 완료까지 SplashLoadingView
  → Stack: (tabs) / custom / search / not-login-search(모달) / 기타 라우트
app/(tabs)/_layout.tsx → 현재 탭 5개: 홈(index) · 탐색(search) · 지도(map) · 배낭(bag) · 커뮤니티(community); 내 정보는 `/info` 푸시 화면
```

## 3. 요구사항

### APP-1 초기화 시퀀스

**수용 기준**

1. 폰트 로드 (`useFonts`): Pretendard 4종(Regular/Medium/SemiBold/Bold) + SpaceMono.
2. `app.initialize()` 1회 호출: 검색 함수를 깨우는 요청 1회(기다리지 않고 실패도 무시, 웹 포함 — [CatalogSearch.md](CatalogSearch.md) SQ-7) → `firebase.initialize()` → 스토어 생성(GearStore, GearImageStore, BagStore, SearchStore, ReplyStore) → 매니저 생성(AlertManager, ToastManager, LogInAlertManager) → `isInitialized = true`.
3. `firebase.initialize()`: Firebase 앱/Firestore/Storage 초기화 → (네이티브) GoogleSignin 설정 → 플랫폼별 Auth 초기화 → `authStateReady()` 대기 → 로그인/약관 상태 확인 → `onAuthStateChanged` 리스너 등록.
4. 폰트 미로드 또는 미초기화 동안 `SplashLoadingView`(검은 배경 #151515 + 앱 아이콘)를 렌더한다.
5. 초기화 후 로그인 + 약관 미동의면 `/terms-agreement`로 리다이렉트한다([Auth.md](Auth.md) AU-3).

### APP-2 OTA 업데이트 (Hot Updater)

**수용 기준**

- **웹은 HotUpdater를 적용하지 않는다.** 네이티브만 `HotUpdater.wrap()`으로 감싼다.
- 업데이트 체크: 앱 시작 시 자동. 전략 `updateStrategy: 'appVersion'` — **EAS 빌드 appVersion에 매칭**(스토어 마케팅 버전 아님).
- 업데이트 중 fallback UI: 검은 배경 + 아이콘 + `업데이트 확인 중...`/`업데이트 중...` + 진행률.
- **강제 업데이트를 내려받는 동안(`UPDATING`)에는 fallback UI가 실제로 보여야 한다.** 네이티브 스플래시는 자동 숨김을 막아 두고(APP-1) `RootLayout`이 폰트 로드 후 내리는데, fallback이 떠 있는 동안에는 `RootLayout`이 마운트되지 않는다. 그래서 fallback이 `UPDATING` 상태가 되면 fallback이 직접 네이티브 스플래시를 내린다.
- 업데이트 확인 단계(`CHECK_FOR_UPDATE`)에서는 네이티브 스플래시를 그대로 둔다 — 매 실행마다 거치는 짧은 단계라, 여기서 스플래시를 내리면 실행할 때마다 확인 화면이 깜빡인다. 확인 결과 업데이트가 없거나 백그라운드 업데이트면 `RootLayout`이 평소대로 스플래시를 내린다.
- 이 동작은 수정이 담긴 번들을 이미 받은 기기에서만 적용된다 — 그 번들을 처음 받는 동안에는 이전 번들의 동작(스플래시가 덮음)이 그대로다.
- 배포 절차·버전 체계·주의사항은 **CLAUDE.md의 "버전 관리 & OTA 배포" 섹션이 캐논컬 문서**다 (OTA 백엔드는 별도 Firebase 프로젝트 `useless-ota`).

### APP-3 전역 Alert

**수용 기준**

- `AlertManager.show({ message, confirmText, onConfirm })` — 취소/확인 2버튼 모달, 동시에 1개만 표시.
- 확인 버튼 핸들러는 async를 지원하고, 완료 후 자동으로 닫힌다.
- `AlertView`는 `components/Layout.tsx`에서 전역 렌더된다.

### APP-4 전역 Toast

**수용 기준**

- `ToastManager.show / showLong / showSimple` — 메시지 + 옵션 버튼.
- Android: `ToastAndroid`(네이티브 토스트). iOS/Web: 커스텀 `ToastView`(하단 고정, 3초 자동 닫힘, Layout에서 bottom 100).

### APP-5 탭 네비게이션

**수용 기준**

- 현재 탭 5개: `홈`(house) / `탐색`(magnifyingglass) / `지도`(map) / `여행`(figure.hiking) / `커뮤니티`(person.2.fill). 활성 색상 검정; `내 정보`는 홈 프로필 버튼에서 `/info`로 연다.
- iOS는 `NativeTabs`의 네이티브 `UITabBar`로 iOS 26 리퀴드 글래스와 `minimizeBehavior='onScrollDown'`을 사용한다.
- Android/Web은 기존 JS `Tabs`를 사용한다. 웹에서는 네이티브 지도 SDK가 없어 `지도` 탭을 숨긴다.
- 탭은 다섯 개를 실질 상한으로 본다. 새 최상위 기능을 추가할 때 여섯 번째 탭을 그대로 붙이지 않고 기존 정보 구조를 재편한다.

### APP-6 공통 UI 규칙

**수용 기준**

- 모든 텍스트는 `PretendardText` 사용(weight: regular/medium/semibold/bold/extraBold, 기본색 #000000).
- 전역 오버레이(로그인 모달, Alert, Toast)는 `Layout.tsx`가 모든 화면에 깔아준다.
- 로컬 저장(`LocalStorageManager`, AsyncStorage 기반)은 JSON 직렬화 래퍼이며 키는 `selectedOrderType_{key}`(정렬 선택), `appLanguage`(인앱 언어 오버라이드: `'ko' | 'en' | 'ja'`, 키가 없으면 시스템 따르기, [Localization.md](Localization.md) L10N-1), `weightUnit`(무게 단위: `'metric' | 'imperial'`, 키가 없으면 기기 지역으로 결정, [WeightUnit.md](WeightUnit.md) WU-1)이다.
  - `[제안]` `onboarding-first-trip_{uid}`(첫 여행 가이드 노출 기록 `{ status, at }`, [Onboarding.md](Onboarding.md) OB-1).
  - `[제안]` `notification-notice-topic`(공지 토픽 동기화의 마지막 성공 상태 `{ tokenId, topic }` — `topic`은 구독 중인 토픽, 공지 토글 OFF면 `null`. 동기화 중이거나 실패하면 키가 없다, [Notification.md](Notification.md) NT-5).
  - `[제안]` `storeReview.record`(앱 평가 요청 기록 `{ requestedBagIds, lastRequestedAt }`, APP-11).
  - `[제안]` `onboarding-first-trip_device`(기기 단위 첫 실행 기록 `{ status, at }`, OB-11 — 없으면 환영 화면 OB-14를 먼저 띄운다) · `onboarding-first-trip-draft`(로그인 이어가기 초안 — 날짜·여행지·카탈로그 장비, 개인정보 없음, 24시간 유효, OB-12).

### APP-7 스토어 강제 업데이트 게이트 `[제안]`

원격 설정으로 지정한 **최소 지원 버전** 미만의 앱에 대해, 닫을 수 없는 전체 화면 안내를 띄워 스토어 업데이트로 유도한다. (예: 알림 등 네이티브 변경이 든 새 버전으로 유저를 이동시킬 때. OTA로는 네이티브를 못 바꾸므로 스토어 업데이트가 필요하다.)

**수용 기준**

- 앱 시작 시(초기화 시퀀스, APP-1) 원격 설정 `config/app`([DataModel.md](DataModel.md) DM-13)에서 플랫폼별 최소 버전(`iosMinVersion` / `androidMinVersion`, semver 문자열)을 1회 조회한다. 실시간 구독은 하지 않는다.
- 현재 버전은 **`HotUpdater.getAppVersion()`(네이티브 바이너리 버전, `APP_VERSION` 상수)**으로 읽는다. `Constants.expoConfig.version`은 OTA 번들에 박힌 버전이라 **쓰지 않는다** — 최신 번들을 구버전 바이너리에 OTA로 내리면 실제 바이너리 버전과 달라져 판정이 깨진다. `getAppVersion()`은 Hot Updater가 있는 모든 바이너리(2025-09 이후)에서 실제 설치 바이너리 버전을 반환하므로 OTA로 배포돼도 정확하다.
- 이 값이 해당 플랫폼 최소 버전보다 **낮으면** 블로킹 게이트를 표시한다.
- 게이트 UI: 검은 배경 전체 화면 오버레이. 문구 `업데이트가 필요해요` / `최신 버전에서 새 기능을 사용할 수 있어요.` + 단일 버튼 `스토어에서 업데이트`. **닫기·취소 없음**, Android 하드웨어 뒤로가기 무효화.
- 버튼 탭 → 스토어로 이동. iOS `https://apps.apple.com/app/id6751174681`, Android `market://details?id=com.doublejbs.useless`(실패 시 `https://play.google.com/store/apps/details?id=com.doublejbs.useless`). 이동 후에도 게이트는 유지된다(업데이트 후 재실행해야 해제).
- **Fail-open**: 원격 설정 조회 실패·문서/필드 없음·버전 형식 파싱 불가 → 게이트를 표시하지 않고 조용히 통과한다. 어떤 경우에도 정상 유저를 막지 않는다.
- 게이트는 로그인·약관 상태와 무관하게 스플래시 이후 최상위에서 렌더된다(초기화·라우팅보다 우선).
- 웹은 no-op(스토어 개념 없음).
- 운영 주의: 최소 버전은 **해당 버전이 스토어에 실제 공개된 뒤에만** 올린다(안 그러면 최신 유저도 막힘). semver 비교는 `major.minor.patch` 숫자 비교.

> **전달 경로 (pre-1.1.6 유저까지 커버)**: 대상은 1.1.6 이전 바이너리(레거시 iOS 1.0.6 / Android 1.0.5 포함) 유저다. 이 바이너리들은 2026-06 빌드로 현재와 동일 런타임(Expo 54 / RN 0.81 / hot-updater 0.32)이고 2025-09부터 같은 OTA 백엔드를 폴링하므로 OTA 도달이 가능하다. 게이트 번들을 `production` 채널로 **각 라이브 appVersion에 개별 타깃**해 배포한다(`-t 1.0.6`, `-t 1.0.5`, `-t 1.1.6`, 그리고 신규 `-t 1.1.7`). 같은 번들이어도 각 바이너리가 `getAppVersion()`으로 자기 실제 버전을 보고하므로 게이트가 알아서 판정한다.
>
> **구버전 안전성**: 현재 번들은 1.1.7에서 추가된 `expo-notifications`·`@react-native-firebase/messaging` 네이티브를 호출한다. pre-1.1.7 바이너리엔 이 모듈이 없으므로, `NotificationManager`의 동적 `require()`를 try/catch로 감싸 부재 시 `null` 반환(확정 no-op)하도록 **하드닝**한 뒤 배포한다. 배포 전 실제 pre-1.1.6 바이너리(가용 시)에서 크래시 없음·게이트 표시를 검증한다. appVersion OTA 전략은 네이티브 호환을 검증하지 않으므로(APP-2 주의) 이 검증은 필수다.
>
> **운영 타이밍**: 최소 버전은 스토어에 실제 공개된 버전 이하로만 올린다. 예) iOS 스토어에 1.1.6이 이미 공개돼 있으므로 `iosMinVersion`을 1.1.6으로 두면 1.0.6 유저를 지금 바로 1.1.6으로 밀어올릴 수 있다(1.1.7 스토어 공개를 기다릴 필요 없음).

> **운영 기록(2026-09-10, 커뮤니티 2.0.0 OTA 출시에 맞춰 2.0.0 미만 전면 차단)**: `config/app`에 `iosMinVersion: "2.0.0"`, `androidMinVersion: "2.0.0"`을 기록했다(스토어 공개 버전 iOS 2.0.0 2026-08-24, Android 2.0.0). 게이트 코드는 2026-07-22 커밋부터 들어가 **2.0.0 바이너리와 7/23 이후 1.1.9 빌드(85~96)** 에만 있고, 스토어에 나간 2.0.0 미만 EAS 빌드(iOS 1.0.4~1.0.7·1.1.5~1.1.9(빌드 79), Android 1.0.2~1.0.7·1.1.5~1.1.9)에는 없다. 이 바이너리들에는 **레거시 전달 경로**로 무조건 표시 알럿 번들을 OTA로 심는다: `scripts/legacy-force-update/LegacyForceUpdateAlert.ts`(RN 코어 `Alert` — `확인` 버튼 하나, `cancelable: false`, 누르면 `https://lessismore-7e070.web.app/app-install`을 열고 앱으로 돌아오면 다시 표시)를 **그 바이너리를 만든 커밋 위에** 복사해 `app/_layout.tsx` 첫 줄에서 import 하고 `-t <그 appVersion> -c production -f`로 배포한다(`scripts/legacy-force-update/deploy-legacy-gate.sh`; 커밋별 빌드로 네이티브 호환을 보장, Expo 53 커밋은 CLI만 0.32로 덧입혀 번들 문서를 현 스키마로 기록). 사용자 결정으로 실기기 사전 검증은 생략했다. 이 번들은 버전 판정 없이 항상 알럿을 띄우므로 **해당 appVersion 타깃 외에는 절대 배포하지 않는다.**

> **운영 기록(2026-12-23, 2.0.3 스토어 출시 후 2.0.3 미만 차단)**: `config/app`의 `iosMinVersion`·`androidMinVersion`을 2.0.0 → **2.0.3**으로 올렸다(사용자 지시). 양 스토어 2.0.3 공개를 확인했고, 2.0.0~2.0.3의 최소 OS(iOS 16.4 / Android API 26)가 같아 업데이트를 못 받는 기기가 없다. 되돌리려면 두 값을 2.0.0으로 내린다.

### APP-8 커스텀 시트 전환과 Reduce Motion `[제안]`

앱의 커스텀 시트 열림·닫힘은 공용 `hooks/useSheetTransition.ts`를 사용해
일관된 전환감과 접근성 설정을 제공한다.

**수용 기준**

- `BottomMenuModalView`, `LogInView`, `AnnouncementSheetView`, `FeaturePopupSheetView`의
  `translateY` 전환은 `Animated.spring`을 사용한다. 스프링은
  `stiffness: 300` · `damping: 26` · `mass: 1` · `overshootClamping: true`로
  오버슈트 없이 정착하며 `useNativeDriver`를 유지한다.
- 네 시트의 딤은 `Animated.timing`으로 약 220ms 페이드하고, 열림·닫힘 모두
  현재 애니메이션 값에서 이어진다.
- `AccessibilityInfo.isReduceMotionEnabled()`와 `reduceMotionChanged` 리스너를
  공용 훅에서 읽는다. Reduce Motion이 켜져 있으면 시트 위치 전환을 생략하고
  약 200ms의 페이드만 수행한다.
- 네이티브 `animationType='slide'`인
  `SearchGearAddToBagModalView`, `CampSiteBagSelectSheetView`,
  `FeedFilterSheetView`는 일반 전환을 유지하되 Reduce Motion이 켜져 있으면
  `animationType='fade'`를 사용한다.

**수동 검증 체크리스트**

- [ ] 네 커스텀 시트 열림·닫힘이 바운스 없이 스프링으로 정착하고 딤이 함께 페이드된다.
- [ ] 시트가 열리거나 닫히는 중 상태가 바뀌어도 현재 위치에서 이어진다.
- [ ] iOS Reduce Motion 켜짐 → 커스텀 시트는 위치 이동 없이 짧은 페이드만 하고,
      네이티브 세 시트는 fade로 표시된다.
- [ ] iOS Reduce Motion을 시트 표시 중 변경 → 다음 전환부터 즉시 정책이 반영된다.

### APP-9 커뮤니티 탭 재편 `[제안]`

커뮤니티를 최상위 기능으로 추가하되 하단 탭은 다섯 개를 유지한다.

**수용 기준**

- 하단 탭 순서는 `홈 / 탐색 / 지도 / 여행 / 커뮤니티`다.
- 기존 `내 정보` 탭을 제거하고 같은 내용은 `/info` 푸시 화면으로 이동한다([Auth.md](Auth.md) AU-9).
- `커뮤니티` 아이콘은 iOS `person.2.fill`, Android/Web은 같은 의미의 사용자 그룹 아이콘을 사용한다.
- iOS는 `NativeTabs`, Android/Web은 JS `Tabs`라는 APP-5 플랫폼 분기를 유지한다.
- 웹은 지도 탭을 숨기므로 `홈 / 탐색 / 여행 / 커뮤니티` 네 개가 보인다.
- 탭 전환으로 커뮤니티에 재진입하면 이전 피드 스크롤·필터를 유지한다. 탭을 다시 누르는 동작은 후속 정의 전까지 별도 새로고침으로 해석하지 않는다.
- `/info`의 공개 URL은 유지된다. 라우트 그룹만 `(tabs)` 밖으로 이동하므로 기존 링크를 깨뜨리지 않는다.

### APP-10 시작 오버레이 우선순위 `[제안]`

앱 시작 직후 동시에 뜰 수 있는 화면·오버레이를 한 번에 하나만 보여 준다(2026-10-08, 첫 여행 가이드 도입).

**수용 기준**

- 우선순위: `강제 업데이트 게이트(APP-7) > 약관 동의(AU-3) > 환영 화면(OB-14) > 첫 여행 가이드(OB-2) > 신기능 팝업(FP-6) > 텍스트 공지(AN-2)`. 환영 화면(2026-10-08 옵션 A)은 첫 실행에 가이드 대신 먼저 뜨는 한 장이고, 떠 있는 동안 팝업·공지를 막으며 알림 권한을 묻지 않는다(Onboarding OB-15).
- 신기능 팝업·공지 시트는 `OnboardingTripManager.isBlockingPopups()`가 true인 동안 표시하지 않는다 — 로그인 + 약관 미동의, 로그인·동의 사용자의 가이드 판정 전·판정 중, 가이드 표시 중. ~~비로그인 사용자에게는 false(기존 동작).~~ → 2026-10-08 개정: 비로그인 사용자도 **기기 단위 첫 실행 판정(OB-11) 전·판정 중과 가이드 표시 중**에는 true다(가이드가 로그인 전 첫 실행 경험이 됐다). 판정이 끝나 가이드를 띄우지 않으면 false.
- 로그인 이어가기 초안(OB-12)이 있으면 탭 도착 때 그 재개가 첫 여행 가이드 자리를 차지한다(약관 동의 뒤 · 신기능 팝업 앞).
- 알림 권한 시작 시 요청(NT-1)도 가이드 판정이 끝난 뒤에 한다(OB-8) — OS 대화상자가 가이드·약관 화면 위에 겹치지 않는다. 비로그인 가이드를 띄운 세션은 시작 시 요청을 건너뛰고, 로그인 뒤 이어 만들 때 한 번만 묻는다(OB-12).

### APP-11 앱 평가 요청 (OS 기본 평가 창) `[제안]`

여행을 다녀온 직후 앱을 연 사용자에게 OS 기본 평가 창을 띄워 스토어 별점·리뷰를 모은다(2026-11-15, 인스타그램 광고 유입 대응). 커스텀 알럿·문구 없이 OS가 그리는 창만 쓴다.

**수용 기준**

- 모듈: `expo-store-review`(iOS `SKStoreReviewController` / Android Play In-App Review). 네이티브 모듈이라 **새 바이너리(2.0.3)부터** 동작한다 — OTA로 배포하지 않는다.
- 시점: 로그인 사용자가 **홈 탭 로딩을 마쳤을 때**, 본인 배낭 중 **종료일이 지났고 종료 후 7일 이내**(홈의 `종료 직후` 시점, HM-1 `JustFinished`)인 여행이 1개 이상 있으면 요청한다. 화면이 자리 잡은 뒤 뜨도록 약 1.5초 늦춘다.
- 겹침 방지(APP-10): 강제 업데이트 게이트·약관 동의·환영 화면·첫 여행 가이드·신기능 팝업·공지 시트, 시작 시 알림 권한 대화상자(NT-1), 광고 동의 흐름(AD, ATT 안내)이 떠 있으면 요청하지 않고 다음 홈 로딩 때 다시 판정한다. 평가 창은 시작 오버레이 우선순위의 **맨 뒤**다.
- 콜드 스타트에서는 위 판정(강제 업데이트·가이드·팝업·공지)이 홈 로딩보다 늦게 끝날 수 있다 — 판정 **전**이라는 이유로 바로 포기하지 않고, 1.5초 지연 뒤 판정이 끝나기를 최대 10초 기다렸다가 그때 막힘 여부를 본다. 10초 안에 끝나지 않으면 이번에는 건너뛴다.
- 빈도(기기 로컬 AsyncStorage):
  - 같은 배낭으로는 **1번만** 요청한다(요청한 배낭 id 저장).
  - 마지막 요청 뒤 **90일**이 지나야 다시 요청한다. 실제 노출 여부·횟수는 OS가 정한다(iOS는 연 3회 제한) — 앱은 요청만 한다.
- 가용성: `StoreReview.isAvailableAsync()`가 false면(웹, Play 미설치 기기 등) 아무것도 하지 않고 기록도 남기지 않는다.
- 안전장치: 네이티브 모듈이 없는 바이너리(2.0.2 이하)에서 이 코드가 실행돼도 크래시 없이 건너뛴다 — 모듈 로드는 try/catch로 감싼다.
- 지표: 요청할 때 `store_review_request`(`bag_id` 없이, 파라미터 없음)를 남긴다(AN-3). OS가 창을 실제로 보였는지·별점은 앱이 알 수 없다.
- 하지 않는 것: "만족하세요?" 같은 사전 질문, 별점에 따른 분기(리뷰 게이팅), 보상 — 두 스토어 정책 위반이다.

## 4. 데이터

- Firebase 초기화 구성: [DataModel.md](DataModel.md) 1장. 로컬 스토리지 키는 APP-6.

## 5. 플랫폼 분기

| 지점 | iOS | Android | Web |
| --- | --- | --- | --- |
| HotUpdater | 적용 | 적용 | 미적용 |
| Auth persistence | AsyncStorage | AsyncStorage | 브라우저 기본 |
| Toast | 커스텀 | `ToastAndroid` | 커스텀 |
| 탭바 | `NativeTabs`·리퀴드 글래스 | JS Tabs | JS Tabs·높이 65, 지도 숨김 |
| 앱 평가 창 (APP-11) | `SKStoreReviewController` (연 3회 OS 제한, 시뮬레이터·Xcode 개발 빌드는 항상 표시·제출 불가, **TestFlight는 `isAvailableAsync()`=false라 요청 안 함**) | Play In-App Review (Play 설치본만, 내부 앱 공유·사이드로드는 표시 안 될 수 있음) | 미지원(건너뜀) |

## 6. 엣지 케이스

- 초기화 실패/지연: 스플래시가 계속 표시된다(타임아웃 없음).
- 존재하지 않는 라우트: `app/+not-found.tsx`.

## 7. 수동 검증 체크리스트

- [ ] 콜드 스타트: 스플래시 → 홈 탭 진입
- [ ] OTA 배포 후 앱 재시작 → fallback UI → 새 번들 적용 (CLAUDE.md 배포 절차 준수)
- [ ] 강제 OTA를 받는 동안 네이티브 스플래시가 내려가고 `업데이트 중...`과 진행률이 보인다
- [ ] 업데이트가 없을 때 콜드 스타트에 `업데이트 확인 중...` 화면이 깜빡이지 않는다(스플래시 → 앱)
- [ ] 웹 빌드에서 OTA 코드가 동작하지 않음(에러 없음)
- [ ] Alert 확인 버튼의 비동기 작업 완료 후 닫힘
- [ ] Android 토스트가 네이티브 스타일로 노출
- [ ] `[제안]` 탭이 `홈 / 탐색 / 지도 / 여행 / 커뮤니티` 다섯 개이고 웹에서는 지도만 숨김
- [ ] `[제안]` 커뮤니티와 다른 탭을 왕복해도 피드 스크롤·필터가 유지됨
- [ ] `[제안]` APP-11: 종료 후 1~7일 지난 여행이 있는 계정으로 홈 진입 → 약 1.5초 뒤 OS 평가 창 표시(iOS 시뮬레이터·Xcode 개발 빌드 — TestFlight에서는 뜨지 않는 것이 정상)
- [ ] `[제안]` APP-11: 같은 여행으로 다시 홈 진입 → 다시 요청하지 않음 / 다른 종료 여행이 있어도 90일 안이면 요청하지 않음
- [ ] `[제안]` APP-11: 진행 중·계획 중 여행만 있거나 종료 8일 이상 지난 여행만 있으면 요청하지 않음
- [ ] `[제안]` APP-11: 신기능 팝업·첫 여행 가이드가 떠 있을 때는 평가 창이 겹치지 않음
- [ ] `[제안]` APP-11: 웹에서 에러 없이 건너뜀

## 8. 미해결 질문

- 초기화 실패 시 무한 스플래시 — 재시도/에러 안내 정책 필요.
- `Constants.expoConfig.version`(정보 탭 노출)은 cosmetic이라 실제 EAS appVersion과 다를 수 있음 — 사용자 노출 버전의 기준 결정 필요.
- `PretendardText`의 `extraBold` weight는 `Pretendard-ExtraBold` 폰트를 참조하지만 해당 폰트는 로드되지 않는다(현재 사용처 없어 실해는 없음) — 로드 추가 또는 옵션 제거.
