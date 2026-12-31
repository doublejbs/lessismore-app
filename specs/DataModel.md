# 데이터 모델 (Firestore / Storage / Algolia)

| 항목 | 내용 |
| --- | --- |
| 상태 | as-built (2026-06-10 코드 기준) |
| ID 프리픽스 | `DM` |
| 주요 코드 | `model/store/*.ts`, `model/firebase/Firebase.ts`, `model/gear/Gear.ts`, `model/bag/BagItem.ts`, `model/reply/Comment.ts` |
| 관련 스펙 | 모든 도메인 스펙이 이 문서를 참조한다 |

## 1. 개요

앱 데이터는 Firebase 프로젝트 **`lessismore-7e070`** 의 Firestore / Storage / Auth 에 저장되고,
장비 카탈로그 검색은 **Algolia** 인덱스가 담당한다. 이 문서가 모든 컬렉션 경로·필드의 단일 정의처다.
다른 스펙에서는 경로 이름만 적고 필드 정의는 이 문서를 링크한다.

### 장비 이미지 정책 (2026-07-28 결정 → **2026-07-29 개정**)

**앱은 카탈로그 장비 이미지를 제공하지 않되, 사용자가 직접 찍어 올린 자기 장비 사진은 본인에게만 보여준다.**

2026-07-28에는 이미지를 전면 제거했다. 브랜드 공식 사이트에서 크롤링한 이미지가 저작권 리스크였고,
사용자 업로드도 함께 걷어냈다 — 업로드를 남기면 공유 배낭·후기 노출을 통해 같은 리스크가 UGC 형태로
재유입된다고 봤기 때문이다. 2026-07-29 개정은 **리스크의 원인을 "이미지"가 아니라 "남의 저작물"과
"재유포 경로"로 다시 짚는다**: 본인이 찍은 사진을 본인만 보는 것은 두 조건 어디에도 걸리지 않는다.

개정 후 규칙 — 세 갈래를 구분한다.

| 구분 | 정책 | 근거 |
| --- | --- | --- |
| **카탈로그 크롤 이미지** (`gear/{id}.imageUrl`) | **계속 미표시** | 브랜드 저작물 |
| **브랜드 링크 미리보기 이미지** (`gear/{id}.productImageUrl`) | **허용 — 브랜드 링크 미리보기 카드에서만** (2026-08-09 추가, 아래 경계 참고) | 사본을 두지 않고 브랜드 CDN이 직접 전송, 권리자가 `og:image`로 렌더를 유도 |
| **사용자 업로드** (`users/{uid}/gears/{id}.imageUrl`) | **허용 — 업로더 본인 화면에만** | 본인 저작물, 재유포 경로 없음 |
| **공유 갤러리** (DM-8, 한 장비의 사진을 모든 사용자에게) | **폐기 유지 — 재도입하지 않는다** | UGC 재유포 경로 그 자체 |

- **`[2026-08-09 추가]` 브랜드 미리보기 예외의 경계**: 이 예외는 **브랜드 링크 미리보기 카드([GearDetail.md](GearDetail.md) GD-5a) 한 곳에만** 적용된다. 장비 행·피드 카드·검색 결과 등 다른 표면으로 넓히지 않는다 — 넓히는 순간 "링크의 미리보기"라는 성격을 잃고 카탈로그 이미지 복귀가 된다. 예외를 성립시키는 조건은 셋이고 하나라도 빠지면 예외가 아니다: ① 사본을 두지 않고 **브랜드 CDN URL로 직접 렌더**, ② 그 브랜드 페이지로 가는 **링크에 부속**, ③ **출처 도메인 노출**. `imageUrl`(우리 Storage 사본)로 대체하는 것은 ①을 깨므로 금지한다.
  - 참고로 두 이미지는 **같은 파일**이다(백컨트리 시에스타 4P 실측 양쪽 208,890 B). 화면에 보이는 사진이 같아도 위 세 조건이 성립하느냐가 갈림선이다.
- **비공개 원칙**: 사용자 업로드 이미지는 **로그인한 업로더 본인의 화면에만** 나타난다. 공유 배낭 링크([BagDetail.md](BagDetail.md) BD-7)·박지 후기 첨부 배낭([CampSite.md](CampSite.md) CS-8)·배낭 공유 이미지([BagShare.md](BagShare.md)) 등 **제3자가 보는 표면에서는 렌더하지 않는다.** 이 원칙이 깨지면 2026-07-28에 우려한 재유입 경로가 그대로 열린다.
  - 앱 안에서는 **조회 단계에서 막는다** — 제3자가 여는 경로(`BagStore.getSharedBag`)는 사용자 문서를 읽으면서도 소유자용 정규화를 쓰지 않아 `imageUrl`이 애초에 실리지 않는다. 뷰에서 거르면 화면이 늘 때마다 빠뜨릴 수 있다.
  - ~~**`[미해결]` 앱 밖 표면**: 공유 링크(`{WEB_BASE_URL}/bag-share/{bagId}`)를 실제로 여는 웹 랜딩은 **별도 레포**(`lessismore`)이고 Firestore를 직접 읽는다. 이 앱의 조회 차단이 거기엔 적용되지 않으므로, **그쪽에서도 장비 `imageUrl`을 렌더하지 않는지 확인해야 비공개 원칙이 완성된다.** 2026-07-28 제거 작업의 잔여 항목으로도 남아 있었다.~~ **해소(2026-08-14)**: 웹 레포(`lessismore`)를 확인해 장비 `imageUrl`을 렌더하던 표면인 장비 공유 랜딩(`/gear-share/:id`)에서 렌더를 제거했다(웹 레포 커밋 4068e33 — `GearShareView`·`GearShare` 모델에서 제거, 앱 상세 문법 정합 + '앱으로 보기' 딥링크 추가와 함께). 이로써 앱 밖 웹 랜딩도 장비 `imageUrl`을 렌더하지 않아 비공개 원칙이 앱 안팎에서 완성됐다([GearDetail.md](GearDetail.md) GD-7 웹 랜딩 서술 참고).
- **표시 지점은 "본인이 보는 장비 행" 전부**다. 공용 행 컴포넌트(`GearView`)를 쓰는 화면이 자동으로 포함되므로 화면을 하나씩 열거하는 대신 규칙으로 정의한다 — 창고 목록([Warehouse.md](Warehouse.md) WH-1), 배낭 상세 장비 행([BagDetail.md](BagDetail.md) BD-1), 배낭 편집(BD-4)·패킹([Packing.md](Packing.md))·사용 기록(BD-5)의 장비 행, 검색·탐색의 **목록 행**([Search.md](Search.md) SR), 그리고 장비 상세([GearDetail.md](GearDetail.md) GD-1·GD-13).
  - **행과 카드를 구분한다.** 피드의 2컬럼 **카드**(FD-2)는 이미지 없는 텍스트 카드를 유지한다 — 무게가 카드의 시각 앵커인 구조라 썸네일이 들어가면 위계가 무너진다. 검색·탐색은 카드가 아니라 같은 `GearView` **행**을 쓰므로 썸네일이 나온다.
  - 검색 결과는 **보유 장비일 때만** 사진이 붙는다. 카탈로그 조회(Algolia)에는 이미지가 없고, 본인 창고에서 이미 읽어 온 값을 이어 붙이는 방식이라 추가 조회가 없다. 같은 장비가 창고에서는 사진이 있고 검색에서는 없는 불일치를 막기 위한 것이다.
- 업로드 UI는 장비 상세(GD-13)에만 둔다. Storage 경로는 DM-9.
- **소유권은 문서 경로가 아니라 Storage 경로로 판별한다.** `users/{uid}/gears/{id}.imageUrl`이 있다고 본인 사진인 것이 아니다 — 2026-07-28 이전 `GearStore.register()`가 카탈로그 문서를 통째로 복사해 사용자 문서에 저장했고, 그 페이로드에 **브랜드 크롤 이미지 URL이 함께 실렸다.** 카탈로그 이미지 42,369개 대 개인 업로드 819개라 사용자 문서에 남은 값은 오히려 크롤 URL이 다수다. 따라서 Firebase 다운로드 URL에 인코딩된 객체 경로가 **`{userId}/`로 시작할 때만** 본인 사진으로 인정한다(DM-9 경로표). 우리 버킷이 아닌 URL·`/o/` 세그먼트가 없는 URL·디코딩 실패·빈 값은 전부 "본인 것 아님"으로 떨어뜨린다. 이 판별은 **표시(읽기)와 Storage 파일 삭제가 같은 함수를 공유**한다(`model/gear-image/GearImageOwnership.ts`) — 읽기 쪽이 느슨하면 남의 저작물이 본인 사진인 척 표시되고, 삭제 쪽이 느슨하면 전 사용자 공용 크롤 자산을 지워 복구할 수 없다.
- **2024-12-08~2026-07-20에 올라온 기존 업로드(84명·819개 파일)는 삭제하지 않고 그대로 되살린다.** 폐기 기간에도 `users/{uid}/gears.imageUrl` 값을 지우지 않았고, **제거 코드가 사용자에게 배포된 적이 없어**(2026-07-29 확인 — `main` 미포함, 스토어 공개판 1.1.7/2026-07-06, OTA 최신 번들 커밋 2026-06-08) **실제 유실은 0건이다.** 읽기를 복원하면 그대로 다시 보인다.
- 단 이 안전은 "아직 배포 안 됨"에 기댄 것이라 영구적이지 않다. `develop`에는 제거 코드가 이미 들어가 있으므로, **이 개정이 릴리스보다 먼저 또는 함께 나가야 한다.** 릴리스 순서가 뒤집히면 그 시점부터 사용자가 장비를 수정할 때마다 사진이 지워진다(원인과 대응은 DM-11·[GearDetail.md](GearDetail.md) GD-13).
- **데이터 처리(운영)**:
  1. **카탈로그 `gear/{id}.imageUrl` 값은 보존한다(2026-07-28 사용자 결정)** — 향후 **브랜드 직접 제휴로 공식
     이미지를 제공할 가능성**에 대비해 데이터를 지우지 않는다. 앱이 필드를 읽지 않으므로 값이 남아 있어도
     화면에 노출되지 않는다. 일괄 제거가 필요해지는 경우를 위해 `scripts/clear-gear-imageurl.mjs`를
     보관한다(백업 우선, `--apply` opt-in, 비문자열 레거시 값 포함 — 실행은 사용자 확인 후에만).
  2. **개인 업로드(`/{userId}/**`)는 삭제하지 않는다** — 2026-07-29 개정으로 다시 쓰이는 데이터다.
     공유 갤러리 파일(`/gears/{gearId}/**`, 9개 폴더·11건)만 정리 대상으로 남긴다(갤러리는 폐기 유지).
     `/gears/` 직속의 크롤 이미지 42,369개는 위 ①에 따라 보존한다.
  3. `users/{uid}/gears.imageUrl` 잔존 값은 개정 후 **다시 읽는다**(정리 금지).
  4. 크롤 파이프라인(별도 레포)의 `imageUrl` 기록은 앱 동작과 무관하다 — 유지·중단은 제휴 계획과 함께
     별도 레포에서 결정.
- 브랜드 제휴로 공식 이미지를 제공하게 되면 **카탈로그 이미지 정책을 다시 개정**한다(표시 레이어 복원은 새 스펙 작업).
- **보안 규칙 점검 필요** `[운영]`: 2026-07-29 확인 시점에 Storage 루트가 **미인증 목록·메타데이터 조회를 허용**하고 있었다(앱 public config만으로 사용자별 폴더명=uid와 파일 목록을 전부 읽을 수 있었다). 업로드를 다시 여는 이상 **본인 경로만 읽기/쓰기 가능하도록 규칙을 좁혀야 한다** — 사용자 콘솔 작업이며 이 기능의 선행 조건으로 본다.
- **범위 밖**: 여행·박지 사진([BagShare.md](BagShare.md) 필름 카드, [CampSite.md](CampSite.md) 박지 대표 사진·`camp-spot.imageUrl`)은
  장비 이미지가 아니므로 이 원칙과 무관하다.

### 커뮤니티 공개 사진 정책 `[제안]` (2026-09-02)

[Community.md](Community.md)의 게시글 사진은 **다른 사용자에게 공개하기 위한 UGC**다. 위 장비 이미지 정책의
`users/{uid}/gears/{id}.imageUrl`과 목적·경로·노출 범위가 다르며, 비공개 장비 사진을 공개 사진으로 복사하거나
자동 노출하지 않는다.

- 게시자는 직접 촬영했거나 공개할 권리가 있는 사진만 올릴 수 있다.
- 별도 사전 검수 없이 게시 즉시 공개하며, 문제가 있는 사진은 신고 경로로 접수한다(CM-10).
- 위치 좌표를 포함한 EXIF를 제거하고, 장축 2,048px 이하 JPEG·파일당 5MB 이하로 정규화한다(CM-6).
- 게시글 삭제·운영 삭제·회원 탈퇴 시 Storage 원본까지 정리한다. 클라이언트 중단으로 고아 파일이 남지 않도록
  재시도 가능한 서버 정리 경로를 둔다.
- 이 정책은 커뮤니티 게시글 사진에만 적용한다. 폐기한 장비 공유 갤러리(DM-8)를 되살리는 근거로 쓰지 않는다.

## 2. Firestore 컬렉션 맵 (DM-1)

| 경로 | 내용 | 주 사용처 |
| --- | --- | --- |
| `users/{uid}` | 사용자 문서 (약관 동의, 닉네임, 보유 배낭 ID) | `Firebase.ts` |
| `users/{uid}/gears/{gearId}` | 사용자 창고의 장비 | `GearStore` |
| `users/{uid}/bagTemplates/{templateId}` | 배낭 템플릿 — 날짜 없는 재사용 장비 구성 (DM-26) `[제안]` | 배낭 템플릿 ([BagTemplate.md](BagTemplate.md)) |
| `gear/{gearId}` | 전체 장비 카탈로그 (공용) | `GearStore`, Algolia 동기화 원본 |
| ~~`gear/{gearId}/images/{imageId}`~~ | **[폐기]** 장비 공유 이미지 갤러리 — 장비 이미지 미제공 원칙(§1). 기존 문서 정리는 §1 운영 절차 | — |
| `bag/{bagId}` | 배낭 (소유자 무관 단일 컬렉션) | `BagStore` |
| `gear-rank/{gearId}` | 장비 인기도 (보유 count) | `GearStore`(증감), `GearRankStore`(조회) |
| `brand-rank/{brandKey}` | 브랜드 인기도 집계 (보유수 합·제품수) | 탐색 브랜드 디렉토리 (Search SR-8) |
| `gear-comments/{gearId}` | 장비별 댓글 요약 문서 | `ReplyStore` |
| `gear-comments/{gearId}/comments/{commentId}` | 최상위 댓글 | `ReplyStore` |
| `gear-comments/{gearId}/comments/{parentId}/comments/{replyId}` | 답글 (중첩 서브컬렉션) | `ReplyStore` |
| `comment-likes/{userId}_{commentId}` | 댓글 좋아요 (복합 키 문서) | `ReplyStore` |
| `feed-content/{contentId}` | 운영자 작성 콘텐츠 — 홈 추천 큐레이션 (DM-27) `[기획]` | 홈 `useless가 고른 박지` ([Home.md](Home.md) HM-11) |
| `community-posts/{postId}` | 커뮤니티 게시글(패킹·투표 선택 첨부) (DM-28) `[제안]` | 커뮤니티 피드·상세 |
| `community-posts/{postId}/comments/{commentId}` | 커뮤니티 댓글·한 단계 답글 (DM-28) `[제안]` | 커뮤니티 상세 |
| `community-post-likes/{userId}_{postId}` | 커뮤니티 게시글 좋아요 (DM-28) `[제안]` | 커뮤니티 피드·상세 |
| `community-poll-votes/{postId}_{userId}` | 커뮤니티 투표, 게시글·계정당 한 문서 (DM-28) `[제안]` | 커뮤니티 투표 |
| `community-reports/{reportId}` | 커뮤니티 게시글·댓글 신고 (DM-28) `[제안]` | 신고·Firebase 콘솔 처리 |
| `groups/{groupId}` | 그룹 = 여행 1건 (DM-29) `[제안]` | 그룹 목록·상세 |
| `groups/{groupId}/members/{uid}` | 그룹 멤버, 계정당 한 문서 (DM-29) `[제안]` | 멤버 목록 |
| `groups/{groupId}/bags/{uid}` | 멤버 배낭 공개 스냅샷 (DM-29) `[제안]` | 멤버 배낭 열람 |
| `groups/{groupId}/points/{pointId}` | 그룹 지도 포인트 (DM-29) `[제안]` | 그룹 지도 |
| `bag/{bagId}/points/{pointId}` | 개인 여행 지도 포인트 (DM-33) `[제안]` | 배낭 코스 화면 ([BagDetail.md](BagDetail.md) BD-14) |
| `users/{uid}/blocked-users/{blockedUid}` | 내가 차단한 사용자 (DM-38) `[제안]` | UGC 목록 필터·차단 해제 ([Community.md](Community.md) CM-17) |
| `users/{uid}/push-tokens/{tokenId}` | 사용자 푸시 토큰 (DM-34) `[제안]` | 주말 날씨 브리핑·커뮤니티 댓글 알림 ([Notification.md](Notification.md) NT-11·NT-12·NT-14) |
| `config/weekendBriefing` · `weekend-briefing-runs/{weekId}` | 브리핑 설정·실행 기록 — 함수 전용 (DM-35) `[제안]` | 운영 확인 |
| `community-push-events/{eventId}` | 커뮤니티 댓글 알림 중복 발송 방지 선점 문서(`postId`·`commentId`·`createdAt`) — 함수 전용, 클라이언트 읽기·쓰기 금지 (NT-14) | 운영 확인 |
| `groups/{groupId}/routes/{routeId}` | 그룹 코스(GPX) 요약 (DM-29) `[제안]` | 그룹 지도·코스 목록 |
| `users/{uid}/groups/{groupId}` | 내가 속한 그룹 역인덱스 (DM-29) `[제안]` | 그룹 목록 조회 |
| `subscriptions/{uid}` | 광고 제거 구독 서버 기록, 웹훅 함수만 씀 (DM-31) `[제안]` | 운영·통계 ([Subscription.md](Subscription.md)) |
| `config/app` | 앱 원격 설정 (강제 업데이트 최소 버전) | 강제 업데이트 게이트 (AppLifecycle APP-7) |
| `config/announcement` | 인앱 텍스트 공지 (원격 배너) | 공지 시트 (Announcement AN) |
| `config/featurePopup` | 신기능 안내 팝업 (원격 온보딩) | 신기능 팝업 (FeaturePopup FP) |
| `config/feedRotation` | 추천 박지 주간 교체 멱등 가드 — 함수 전용 (DM-27) `[제안]` | 스케줄 함수 `rotateFeedContent`(웹 레포) |
| `feed-rotation-runs/{weekId}` | 추천 박지 주간 교체 실행 기록 — 함수 전용 (DM-27) `[제안]` | 운영 확인 |

## 3. 문서 스키마

### DM-2 `users/{uid}`

| 필드 | 타입 | 비고 |
| --- | --- | --- |
| `termsAgreed` | boolean | 가입 시 false로 생성 |
| `privacyAgreed` | boolean | 가입 시 false로 생성 |
| `marketingAgreed` | boolean | 선택 항목, 가입 시 false로 생성 |
| `personalInfoAgreed` | boolean | 필수 항목, 가입 시점에는 필드 없음 |
| `over14Agreed` | boolean | 필수 항목, 가입 시점에는 필드 없음 |
| `smsAgreed` | boolean | 선택 항목, 가입 시점에는 필드 없음 |
| `agreedAt` | timestamp | 약관 동의 저장 시 기록 |
| `nickname` | string | 가입 시 `hiker{0~9999 난수}` 자동 생성 |
| `createdAt` | timestamp | 가입 일시 |
| `gearOrder` | string[]? | **창고 직접 정렬 순서** — 장비 ID(`users/{uid}/gears/{id}`)를 보여 줄 순서대로 담는다([Warehouse.md](Warehouse.md) WH-9, 2026-12-09). 없거나 빠진 ID·삭제된 ID가 섞여 있을 수 있다(읽을 때 정리). 드래그를 놓을 때마다 배열 전체를 덮어쓴다 |
| `bags` | string[] | 보유 배낭 ID 배열 (`bag/{bagId}` 참조) |

약관 동의 완료 판정: `termsAgreed && privacyAgreed && personalInfoAgreed && over14Agreed` (필수 4종 모두 true).

### DM-3 장비 문서 (`users/{uid}/gears/{gearId}`, `gear/{gearId}` 공통 — `GearData`)

`model/store/GearStore.ts`의 `GearData` 인터페이스가 계약이다.

| 필드 | 타입 | 비고 |
| --- | --- | --- |
| `id` | string | 문서 ID와 동일 |
| `name` | string | **캐논컬 값** — 정렬(`orderBy('name')`)·중복 키용. 카탈로그는 영문 또는 빈 값. 편집 프리필·저장은 표시값 기준이다([GearEdit.md](GearEdit.md) GE-4, 2026-12-09 개정) |
| `nameKorean` | string | 표시용 한글 이름. **표시는 항상 `Gear.getDisplayName()` (= `nameKorean \|\| name`)** |
| `nameJapanese` | string? | 일본어 이름(2026-12-23). 브랜드 일본 공식 표기를 확인한 카탈로그 장비에만 있다. 언어별 표시 규칙은 [Localization.md](Localization.md) L10N-13. 담을 때 사용자 문서로 복사하고, 사용자가 이름을 고치면 비운다 |
| `company` | string | 제조사 (캐논컬) |
| `companyKorean` | string | 제조사 한글명 |
| `weight` | string \| number | **그램(g) 단위**. 인터페이스 선언은 string이지만 `Gear.getData()`는 number(`+this.weight`)로 저장 — 실제 문서에는 양쪽 타입이 혼재할 수 있다. 합산할 때는 `parseGearWeight` 하나로 읽는다 — 소수를 살리고, 쉼표·`g`가 섞인 문자열도 읽으며, 못 읽는 값과 음수는 0이다 |
| `imageUrl` | string? | **문서 경로에 따라 의미가 다르다**(§1, 2026-07-29 개정). `users/{uid}/gears/{id}`: **사용자가 올린 본인 장비 사진**의 Storage 다운로드 URL — 읽고 쓴다(GD-13), 업로더 본인 화면에만 표시. `gear/{id}`(카탈로그): 크롤 이미지라 **읽지 않는다**(값은 보존). 사용자 문서에 값이 없으면 이미지 없음으로 취급하며, **카탈로그 값으로 폴백하지 않는다** |
| `color` | string | 자유 입력 문자열 (영문/원문) |
| `colorKorean` | string? | 색상 한글. **표시는 `colorKorean \|\| color`** (웹 크롤 파이프라인 기록, 옵셔널). `colorKorean`이 없어 원본값으로 떨어질 때는 **첫 글자만 대문자로 정규화해 표시한다** — 크롤 값이 `black`처럼 소문자 영문이라 그대로 노출하면 표시 품질이 떨어진다(2026-07-29 실측). 한글 매핑 확대는 미해결 |
| `size` | string? | 사이즈 (영문/원문, 옵셔널) |
| `sizeKorean` | string? | 사이즈 한글. **표시는 `sizeKorean \|\| size`** (옵셔널) |
| `category` | string | 카테고리 키 (아래 DM-4 — 세분 33키 또는 레거시 11키) |
| `groupId` | string? | 색상·사이즈 변형 그룹 id (크롤 기록). 앱은 표시·그룹핑에만 사용, 쓰지 않음 |
| `specs` | map? | **카테고리별 스펙 객체** (웹 `specs-schema.js`가 계약 — 예: 텐트 `capacity`/`waterproofRating`, 침낭 `fillPower`/`limitTemp`, 배낭 `volume`). 값은 number/string/boolean. 앱은 읽기 전용으로 상세에 표시(GD-8), 스키마 사본은 `model/gear/GearSpecsSchema.ts` |
| `isCustom` | boolean | true: 사용자 직접 등록, false: 카탈로그 출신 |
| `bags` | string[] | 이 장비가 담긴 배낭 ID 배열 |
| `used` | string[] | "사용함"으로 기록된 배낭 ID 배열 |
| `useless` | string[] | "사용 안 함"으로 기록된 배낭 ID 배열 |
| `createDate` | number | 생성 시각 (epoch ms) |
| `memo` | string? | **사용자 장비 메모**(상태·가격·구매일 등 자유 입력, 최대 1,000자 — [GearEdit.md](GearEdit.md) GE-9, 2026-12-09). `users/{uid}/gears/{id}`에만 둔다 — 카탈로그(`gear`)·`gear-rank`·배낭·템플릿·그룹 스냅샷에 **복사하지 않는다**. 읽기는 `imageUrl`처럼 본인 창고 경로(`toOwnerGearExtra`)에서만, 쓰기는 `Gear.getData()`에 넣지 않고 전용 갱신(`updateDoc`)으로 한다(빈 값이면 `deleteField()`). 예외: LighterPack 불러오기(GE-10)는 새 장비 문서를 만드는 같은 쓰기에 `memo`를 함께 넣는다 — 커스텀 장비는 배치, 카탈로그에 연결한 장비는 `gear-rank`·`brand-rank` 집계와 묶은 트랜잭션이다. 집계 문서에는 넣지 않는다. 주의: 현재 보안 규칙상 `users/{uid}/gears`는 다른 사용자도 읽을 수 있어 **비밀 보장은 아니다** — 앱 화면에서만 본인에게 보인다 |
| `coupangUrl` | string | 옵셔널. 쿠팡 파트너스 최저가 구입 링크. 카탈로그 `gear/{id}`에만 두는 상품 속성 — 사용자 사본엔 복사 안 함 (GD-5). **실데이터 27건(0.1%)** |
| `productUrl` | string | 옵셔널. **브랜드 공식몰 상품 페이지 링크**(크롤 파이프라인 기록). `coupangUrl`과 같은 규칙 — 카탈로그에만 두고 사용자 사본엔 복사하지 않는다 (GD-5). **실데이터 37,576건(90.8%)** 으로 커버리지가 쿠팡보다 훨씬 넓다 |
| `productImageUrl` | string | 옵셔널. `productUrl` 페이지의 **`og:image` 절대 URL**(브랜드 CDN). 미리보기 카드(GD-5a) 전용이며 **이 필드만 렌더한다** — 같은 사진이라도 `imageUrl`을 대신 쓰면 안 된다(§1 경계). **백필로 미리 모으지 않는다** — 그 장비를 처음 연 네이티브 클라이언트가 og를 한 번 읽어 채운다(GD-5a). 웹은 CORS로 수집을 못 하지만 채워진 값은 그대로 읽는다 |
| `officialLinks` | map | 옵셔널. 나라별 공식 제품 페이지 — `us`·`jp`·`hq` 각각 `{ url, imageUrl? }`. `imageUrl`은 그 `url` 페이지의 `og:image`이며 규칙은 `productImageUrl`과 같다. 영어·일본어 화면만 쓴다([GearDetail.md](GearDetail.md) GD-5b). |

커버리지는 2026-08-08 전수 스캔(총 41,400건) 기준. **두 링크를 함께 가진 문서는 0건**이다 — `coupangUrl`이 붙은 27건은 크롤 이전에 수동 등록된 문서라 `productUrl`·`specs`·`groupId`가 아예 없다. 즉 GD-5의 두 행이 동시에 보이는 경우는 현재 데이터엔 없지만, 앞으로 생길 수 있으므로 구현은 두 행 모두를 다룬다.

미문서 상태로 남아 있는 크롤 필드(앱이 읽지 않음): `id`(문서 id와 중복 저장, 38,780건), `sourceUrl`·`secondaryCategory`(각 1건). 쓸 일이 생기면 그때 이 표에 올린다.

`/gear` 카탈로그는 정리되어 대부분 `nameKorean`=한글(표시값), `name`=영문/빈 값.
`/users/{uid}/gears`는 마이그레이션하지 않아 옛 형태(`name`=한글)일 수 있다 — `getDisplayName()` fallback으로 양쪽 모두 정상 표시.

### DM-4 카테고리 체계 (`GearFilter` 그룹 + 세분 카테고리)

카테고리는 **2단 체계**다. 웹 크롤 파이프라인(레포 `lessismore`의 `specs-schema.js`)이 `gear.category`에 **세분 카테고리 키(33개)** 를 직접 저장하고, 앱의 1차 필터 11개(`GearFilter`)는 세분 키들의 **그룹**으로 동작한다(2026-07 실데이터: 카탈로그 대부분이 이미 세분 키).

**1차 그룹 (`GearFilter`, `model/gear/GearFilter.ts`)** — 필터 칩·차트·통계 단위. `all`은 필터 전용.

**그룹 → 세분 카테고리 매핑 (`model/gear/GearCategoryGroups.ts`)** — 레거시 그룹 키 자신도 멤버로 포함(구 데이터 호환):

| 그룹 | 세분 카테고리 (키) |
| --- | --- |
| `tent` 텐트 | `tent` 텐트 / `tarp` 타프 / `shelter` 쉘터 / `tent_acc` 텐트ACC |
| `sleeping_bag` 침낭 | `sleeping_bag` 침낭 |
| `mat` 매트 | `mat` 매트 / `pillow` 필로우 |
| `backpack` 배낭 | `backpack` 배낭 / `vest_pack` 베스트 배낭 / `backpack_cover` 배낭 커버 / `pouch` 파우치·수납가방 |
| `clothing` 의류 | `clothing` 일반 / `gloves` 장갑 / `gaiter` 스패츠 / `sunglasses` 선글라스 |
| `furniture` 가구 | `chair` 체어 / `table` 테이블 / `furniture_etc` 그 외 기타 |
| `lantern` 랜턴 | `lighting` 조명 / `headlamp` 헤드랜턴 |
| `cooking` 조리 | `cookware` 코펠·쿡웨어 / `stove` 버너 / `torch` 토치 / `cup` 컵 / `bowl` 그릇 / `cutlery` 수저 / `bottle` 물통 / `cookware_etc` 식기류 기타 |
| `electronic` 전자기기 | `electronic` 전자기기 |
| `food` 음식 | `food` 식품 |
| `etc` 기타 | `etc` 기타 / `towel` 수건 / `hand_warmer` 핫팩 / `shovel` 삽 / `hammer` 망치 / `microspikes` 아이젠 / `trekking_pole` 트레킹폴 |

- **`headlamp`는 2026-08-09에 추가했다.** 그 전에는 랜턴과 헤드랜턴이 `lighting` 하나에 섞여 있었다 — 실데이터 221건 중 98건이 헤드랜턴이라 절반 가까이가 잘못 묶여 있던 셈이다. 기존 문서 이관은 `scripts/migrate-headlamp-category.mjs`(백업 우선, `--apply` opt-in)로 하고, 판정은 이름의 `헤드+램프/랜턴/라이트`에 **모델명 규칙**을 더한다 — 나이트코어 NU·HC 시리즈와 블랙다이아몬드 코스모는 이름에 '헤드'가 없지만 전 모델이 헤드랜턴이다(BD 랜턴 라인은 모지·올빗·아폴로라 겹치지 않는다).
  - 같은 개정에서 **세분 카테고리 `lantern`을 없앴다** — 카탈로그 실데이터 0건이고, 랜턴 그룹은 이제 `조명`·`헤드랜턴` 둘로만 나뉜다. 다만 **그룹 멤버 배열에는 `lantern`을 남긴다**: 커스텀 장비 등록(`CustomGearCategory`)이 아직 이 키를 저장하고 그 문서는 `users/{uid}/gears`에 있어 셀 수 없다. 멤버에서 빼면 그 장비들이 랜턴 필터에서 빠져 `etc`로 떨어진다. 세분 라벨만 지우면 화면은 그룹 라벨(`랜턴`)로 폴백하므로 표시는 그대로다.
  - **사용자 창고 사본도 함께 옮긴다.** 카탈로그만 고치면 같은 장비가 카탈로그에서는 `헤드랜턴`, 내 창고에서는 `랜턴`으로 보인다. 실측 결과 사용자 문서(총 3,279건)에는 `lighting`이 0건이고 **`lantern`이 268건**이었다 — 카탈로그 0건만 보고 판단하면 안 된다. `scripts/migrate-headlamp-user-gears.mjs`로 268건을 `headlamp` 66 / `lighting` 202로 갈랐다. 판정 규칙은 카탈로그 이관과 **같은 모듈**(`scripts/lib/HeadlampRule.mjs`)을 쓴다 — 두 곳이 갈리면 불일치가 다시 생긴다.
  - 사용자 등록 장비는 표기가 제각각(`Black Diamond 스프린트 225`, `크레모아 헤디플러스`)이라 이름 규칙만으로는 샌다. 모델명 규칙에 영문 브랜드명과 축약 표기를 함께 넣은 이유다.
  - **`[미해결]` 크롤 파이프라인**: 새로 들어오는 상품의 `category`는 별도 레포(`lessismore`)의 `specs-schema.js`가 정한다. **거기에도 `headlamp`를 추가하지 않으면 신규 헤드랜턴이 계속 `lighting`으로 쌓인다.**
**2026-08-09 개정 — 레거시 세분 키 정리.** 그룹 키와 이름이 같아 "큰 분류인지 세부 분류인지" 구분이 안 되던 `furniture`·`lantern`·`cooking`을 **세분 카테고리에서 뺐다**. `clothing`은 값을 유지하되 세분 라벨을 **`일반`** 으로 바꿔 같은 문제를 해소했다(22,889건이라 이동 비용이 크고, 그룹 라벨 `의류`와 세분 라벨 `일반`이 겹치지 않으면 그것으로 충분하다).

- **세 키 모두 그룹 멤버 배열에는 남긴다.** 커스텀 장비 등록(`CustomGearCategory`)이 아직 이 키들을 저장하므로, 멤버에서 빼면 그 장비가 필터에서 빠져 `etc`로 떨어진다. 세분 라벨만 지우면 화면은 그룹 라벨로 폴백하므로 표시는 그대로다.
  - **`[함정]` 멤버 배열을 세분 칩에 그대로 넘기지 말 것.** 라벨 없는 레거시 키가 섞여 있어 **글자 없는 빈 칩**이 생긴다(실제로 조리 필터에 빈 칩이 났다). 칩은 `getSelectableFineCategories()`로 라벨 있는 것만 추려서 낸다 — 조회용 `where('category','in', ...)`는 레거시 키가 필요하므로 계속 `getGroupMembers()`를 쓴다. **조회와 표시의 목록이 다르다**는 점이 이 구조의 핵심이다.
- **새 세분 키**: `cookware` 코펠·쿡웨어, `furniture_etc` 그 외 기타. 특히 조리 그룹에는 **코펠 자리가 없어서** 쿡셋·쿠커·포트가 갈 곳 없이 `cooking`에 남아 있었다(카탈로그 475건 중 174건).
- **기존 문서 이관**은 `scripts/migrate-legacy-categories.mjs`(백업 우선, `--apply` opt-in). 카탈로그 475건 + 사용자 창고 838건 = **1,313건**을 규칙(`scripts/lib/CategorySplitRules.mjs`)으로 갈랐다. 카탈로그와 사용자 문서가 **같은 규칙**을 쓴다 — 갈리면 같은 장비가 두 곳에서 다르게 보인다.
- **`[함정]` 한글 뒤에 `\b`를 쓰지 말 것.** `\b`는 ASCII 단어문자 기준이라 `컵\b`가 `싱글컵 320ml`을 못 잡는다(한글도 공백도 비단어라 경계가 서지 않는다). 이 실수로 컵·팬·볼이 전부 `식기류 기타`로 떨어졌었다 — 규칙 수정 시 재발 주의.

- 그룹 필터의 Firestore 쿼리는 `where('category','in', 그룹 멤버 배열)` — 최대 멤버 9개(cooking)로 Firestore `in` 30개 제한 안. 매핑에 없는 미지의 키는 `etc` 그룹으로 폴백.
- 세분 카테고리 한글 라벨은 웹 `CATEGORY_LABELS`와 동일하게 유지한다(위 표). 상세 화면 메타 라인은 세분 라벨을 표시.
- 사용자 직접 등록(`CustomGearCategory`)은 기존 11개 그룹 키를 그대로 저장한다(세분 선택 UI 없음).

### DM-5 `bag/{bagId}`

화면 용어는 **여행**이다([Bag.md](Bag.md) §1 용어). 데이터·코드 이름은 `bag` 그대로 둔다.

| 필드 | 타입 | 비고 |
| --- | --- | --- |
| `name` | string | 배낭 이름 |
| `weight` | number | 총 무게(g). 담긴 장비의 `weight × 수량` 합 ([GearQuantity.md](GearQuantity.md) GQ-1) |
| `gears` | string[] | 담긴 장비 ID 배열 (`users/{uid}/gears` 참조) |
| `gearRoles` | map | 장비별 구분 `{ [gearId]: 'carried' \| 'worn' \| 'consumable' }` ([BaseWeight.md](BaseWeight.md) BW-1). 옵셔널. 기본값(그룹 카테고리 `food`는 `consumable`, 그 외 `carried`)과 같은 값은 저장하지 않는다. 모르는 값과 `gears`에 없는 ID는 무시한다. 복사할 때 함께 옮긴다 `[제안]` |
| `gearQuantities` | map | 장비별 수량 `{ [gearId]: number }` ([GearQuantity.md](GearQuantity.md) GQ-1). 옵셔널. 2~99의 정수만 저장한다. 그 밖의 값과 `gears`에 없는 ID는 무시하고 1로 읽는다. 복사할 때 함께 옮긴다 `[제안]` |
| `startDate` | string | ISO 8601 문자열. 생성·복사가 항상 `toISOString()`으로 쓰지만, **레거시 문서에는 없을 수 있다** — 배낭 목록의 **날짜 정렬**에서 방향과 무관하게 뒤로 보낸다([Bag.md](Bag.md) BAG-6, DM-25) |
| `endDate` | string | ISO 8601 문자열 |
| `editDate` | string | ISO 8601 문자열, 수정 시 갱신 |
| `createdAt` | string | ISO 8601 문자열, **생성 시 1회만** 쓰고 이후 갱신하지 않는다. 배낭 목록의 `최근 추가순` 정렬 기준([Bag.md](Bag.md) BAG-6). **옵셔널** — 2026-07-31 이전에 만든 문서엔 없다. 없으면 `editDate`로 대체한다(수정한 적 없는 배낭은 두 값이 같고, 수정한 배낭은 실제 생성보다 뒤로 잡힌다) |
| `shared` | boolean | 링크 공유 여부 (배낭 공유 BD-7). 후기 첨부 공개와는 별개 |
| `reviewShared` | boolean | 박지 후기에 첨부돼 공개된 배낭 여부 ([CampSite.md](CampSite.md) CS-8, DM-20). `shared`와 독립 플래그. 옵셔널(기존 문서엔 없음) |
| `memo` | string | 옵셔널 |
| `userId` | string | 소유자 uid (공유 조회 시 장비 경로 해석에 사용) |
| `packedGears` | string[] | 패킹 모드에서 챙긴 장비 ID 배열 ([Packing.md](Packing.md) PK-4). 옵셔널(기존 문서엔 없음) |
| `packingStartedAt` | string | 최초 패킹 시작 시각(ISO 8601). 옵셔널 |
| `packingCompletedAt` | string | 패킹 완료 시각(ISO 8601). 옵셔널 — 완료 해제·리셋 시 필드 제거 |
| `location` | object | 배낭 여행지의 단일 원본. `BagLocation` 형태(DM-15). 옵셔널(미설정 시 없음) |
| `weather` | object | `location` 좌표에서 조회한 여행 기간 날씨 스냅샷 캐시. `WeatherSnapshot` 형태(DM-15). 옵셔널 |

패킹 필드는 여행 후에도 보존한다(히스토리 데이터, [Packing.md](Packing.md) §8). 배낭 복사 시에는 복사하지 않는다([Bag.md](Bag.md) BAG-4).

배낭 복사 시 `location`/`weather`는 복사하지 않는다. 여행지 좌표 변경 시에는 새 `location` 저장과 기존 `weather` 제거를 **한 번의 `updateDoc`**으로 처리하고, 새 조회 성공 후 `weather`를 별도 저장한다. 좌표가 같고 표시명·박지 참조만 바뀌면 기존 일별 날씨는 유지하되 `weather.locationName`을 새 이름으로 함께 갱신한다. 상세 동작은 [BagDestination.md](BagDestination.md) DST-6, 날씨 캐시는 [Weather.md](Weather.md) WT-5.

### DM-6 `gear-rank/{gearId}`

| 필드 | 타입 | 비고 |
| --- | --- | --- |
| `id` | string | 장비 ID |
| `count` | number | 보유 사용자 수. `increment(±1)`로 관리 |
| `category` | string | `GearFilter` 값 |
| `updatedAt` | timestamp | 마지막 증감 시각 |

**불변 규칙**: 카탈로그 장비(`isCustom === false`)만 집계한다. 추가 시 +1(없으면 count=1 생성), 제거 시 -1(count ≤ 1이면 문서 삭제).

### DM-7 댓글 (`gear-comments`)

요약 문서 `gear-comments/{gearId}`: `gearId`, `totalCount`, `parentCount`, `lastCommentAt`, `createdAt`, `updatedAt`, 그리고 **별점 집계**(장비 리뷰 별점, [Reply.md](Reply.md) RP-1) `ratingSum`, `ratingCount`, `ratingAvg`.
댓글 카운트와 별점 집계는 댓글 생성/수정/삭제 트랜잭션 안에서 함께 갱신된다.

- `ratingCount` = **별점이 있는 최상위 댓글 수**(답글·레거시 무별점 댓글 제외). `ratingSum` = 그 별점들의 합. `ratingAvg` = `ratingCount>0 ? ratingSum/ratingCount : 0`(소수 1자리). `increment`로 못 구하는 `ratingAvg`는 트랜잭션 내 재계산.

댓글 문서 (`comments/{commentId}`, 답글도 동일 형태 — `model/reply/Comment.ts`):

| 필드 | 타입 | 비고 |
| --- | --- | --- |
| `id` | string | |
| `content` | string | 논리 삭제 시 `'[삭제된 댓글입니다]'` |
| `authorId` / `authorName` | string | 작성자 uid / 닉네임 |
| `authorProfileUrl` | string? | |
| `parentId` | string \| null | 최상위는 null |
| `depth` | number | 0: 최상위, 1: 답글 (스토어 검증: `depth > 2`면 예외) |
| `rating` | number? | 최상위 리뷰 별점 1~5(RP-1). 답글·레거시 댓글에는 없음. 별점 집계는 이 값이 있는 최상위 댓글만 포함 |
| `isDeleted` | boolean | 답글 있는 댓글은 논리 삭제 |
| `likeCount` / `replyCount` | number | 트랜잭션으로 증감 |
| `createdAt` / `updatedAt` / `deletedAt?` | timestamp | |
| `mentionedUserName` / `mentionedUserId` | string? | 답글 @멘션 |

좋아요: `comment-likes/{userId}_{commentId}` = `{ userId, commentId, gearId, createdAt }`. 존재 여부가 좋아요 상태.

### DM-8 `gear/{gearId}/images/{imageId}` `[폐기]`

**장비 이미지 미제공 원칙(§1, 2026-07-28)에 따라 폐기.** 공유 이미지 갤러리(GearDetail GD-4)가 제거되어
더 이상 읽거나 쓰지 않는다. 기존 문서·Storage 파일 정리는 §1 운영 절차를 따른다.
폐기 전 필드: `id` · `url` · `uploadedBy` · `uploadedAt` · `uploaderName`.

### DM-13 `config/app` `[제안]`

앱 원격 설정 단일 문서. 강제 업데이트 게이트(AppLifecycle APP-7)가 앱 시작 시 1회 읽는다.

| 필드 | 타입 | 비고 |
| --- | --- | --- |
| `iosMinVersion` | string? | iOS 최소 지원 버전(semver). 현재 앱 버전이 이보다 낮으면 게이트 표시. 없으면 iOS 게이트 없음 |
| `androidMinVersion` | string? | Android 최소 지원 버전(semver). 없으면 Android 게이트 없음 |

- **읽기**: 로그인 이전에도 조회하므로 미인증 공개 읽기를 허용해야 한다(`gear`/`gear-rank`와 동일 정책). 보안 규칙에 `config/app` 읽기 허용 추가 필요 — **사용자 콘솔/규칙 배포 작업**.
- **쓰기**: Firebase 콘솔에서 수동으로만. 클라이언트는 쓰지 않는다.
- 버전은 app.json `version`(단일 버전 소스)과 같은 체계의 `major.minor.patch` 문자열로 넣는다(예: `1.1.7`).

### DM-14 `brand-rank/{brandKey}`

브랜드 인기도 집계 문서. 탐색 브랜드 디렉토리(Search SR-8)가 `ownerCount desc`로 조회한다.

| 필드 | 타입 | 비고 |
| --- | --- | --- |
| `brandKey` | string | 문서 ID. 정규화된 브랜드 키 (아래 규칙) |
| `companyKorean` | string | 표시용 한글 브랜드명 |
| `company` | string | 영문 브랜드명 (없을 수 있음) |
| `ownerCount` | number | 이 브랜드 소속 장비들의 `gear-rank.count` **합** = 사용자 보유수 합계 (= 인기순 정렬 키). **실시간 증감 대상** |
| `gearCount` | number? | 이 브랜드의 카탈로그 제품 수(`gear` 기준). **백필 시에만 계산**하며 실시간 증감하지 않는다(카탈로그 변경 시 재백필). 표시용 보조 필드 |
| `updatedAt` | timestamp | 마지막 갱신 시각 |

- **brandKey 정규화**: `companyKorean`(없으면 `company`)를 trim + 소문자화한 값. 표시는 항상 `companyKorean || company`. 둘 다 없으면 집계에서 제외.
- **유지 방식**: `GearStore.register`/`remove`의 gear-rank 증감 트랜잭션에서 해당 장비의 `brand-rank/{brandKey}`도 `ownerCount`를 `increment(±1)`한다(카탈로그 장비 `isCustom === false`만, gear-rank와 동일 조건). 문서 없으면 생성(`ownerCount=1`, `gearCount`는 백필이 채움), `ownerCount ≤ 1`에서 -1이면 삭제(gear-rank 규칙과 대칭). `gearCount`는 실시간 갱신하지 않는다.
- **초기 백필**: 기존 데이터는 스크립트 1회로 `gear-rank` × `gear`(company)를 조인·브랜드별 합산해 생성한다. 앱 Firestore 쓰기이므로 **클라이언트 SDK + public config**로 작성(admin 키 불필요, `gear-rank`처럼 미인증 쓰기 허용 경로). 변경 전 백업 JSON 저장([DM-12](#7-운영-스크립트-dm-12) 관례).
- **읽기 규칙**: 브랜드 디렉토리는 로그인 사용자 화면이나, `gear-rank`와 동일하게 공개 읽기 허용을 둔다(보안 규칙 작업).

### DM-15 배낭 여행지·날씨 캐시 (`bag.location`, `bag.weather`)

`bag` 문서 안에 중첩 저장되는 여행지 단일 원본과 그 좌표에서 조회한 날씨 캐시. 여행지 상세 동작은 [BagDestination.md](BagDestination.md), 날씨 조회·신선도는 [Weather.md](Weather.md).

**`BagLocation`** (`bag.location`)

| 필드 | 타입 | 비고 |
| --- | --- | --- |
| `name` | string | 표시용 지명/주소. 자유 위치는 Kakao 지오코딩 결과 또는 검색 장소명, 박지 연결은 선택 당시 `camp-spot.name` 스냅샷 |
| `latitude` | number | WGS84 위도 |
| `longitude` | number | WGS84 경도 |
| `campSpotId` | string? | 연결된 등록 박지(`/camp-spot/{campSpotId}`, DM-17) 참조. 박지 선택 시에만 존재하며 자유 위치로 변경하면 제거한다. 이름·좌표는 참조와 별도로 항상 저장해 박지 삭제·비활성·조회 실패에도 여행지를 유지한다. 기존 문서에 이 필드가 없으면 자유 위치로 간주한다. |

**`WeatherSnapshot`** (`bag.weather`) — 캐시 신선도 판단 메타를 함께 보관

| 필드 | 타입 | 비고 |
| --- | --- | --- |
| `fetchedAt` | string | ISO 8601. TTL 판단용 |
| `kind` | string | `forecast`(예보) / `archive`(실측) / `normal`(평년값) / `mixed`(구간 혼합) |
| `frozen` | boolean | 여행 종료일이 오늘 이전이면 true → 재조회 안 함 |
| `latitude` | number | 스냅샷 당시 좌표(위치 변경 감지용) |
| `longitude` | number | 스냅샷 당시 좌표 |
| `locationName` | string | 스냅샷 당시 지명 |
| `daily` | array | 하루치 배열(`WeatherDaily`) |

**`WeatherDaily`** (`weather.daily[]`)

| 필드 | 타입 | 비고 |
| --- | --- | --- |
| `date` | string | `YYYY-MM-DD` |
| `code` | number | WMO weather_code (한글/아이콘 매핑은 `model/weather/WeatherCode.ts`) |
| `tempMax` | number | 최고기온(℃) |
| `tempMin` | number | 최저기온(℃) |
| `source` | string | `forecast` / `archive` / `normal` (일별 데이터 출처 구분 — UI 배지는 미표시) |
| `precipProb` | number? | 강수확률(%). 예보 구간 |
| `precipSum` | number? | 강수량(mm). 실측/평년 구간 |
| `windSpeedMax` | number? | 최대 풍속(m/s) |
| `windGustMax` | number? | 최대 돌풍(m/s) |

### DM-16 트래킹 기록 (`bag.track`) `[폐기]`

필드샷(여행 사진 공유 이미지) 기능이 기획 단계에서 폐기되어 미구현·미사용 (2026-07-11). 번호는 재사용하지 않는다.

### DM-17 박지 (`camp-spot/{spotId}`) `[기획]`

박지 지도([CampSite.md](CampSite.md))의 박지 카탈로그. 관리 스크립트(`scripts/seed-camp-spots.mjs`)로만 적재하고 클라이언트는 읽기 전용.

| 필드 | 타입 | 비고 |
| --- | --- | --- |
| `name` | string | 박지명 |
| `type` | string | `campground`(야영장) / `shelter`(대피소) / `wild`(노지) — `CampSiteType` enum |
| `location` | map | `{ latitude: number, longitude: number }` (WGS84) |
| `region` | string | 시/도 단위 지역명 (예: `강원`). **좌표 기준**이 진실 — Kakao `coord2regioncode`의 `region_1depth_name`을 축약 표기로 정규화한다(`강원특별자치도`→`강원`, `전남광주통합특별시`→`전남광주`). 큐레이션 원본의 값과 다르면 좌표를 따른다 |
| `city` | string? | 시/군/구 단위 지역명 (예: `평창군`, `보령시`, `옹진군`). Kakao `coord2regioncode`의 `region_2depth_name`. 표시는 `region + city`를 합쳐 `강원 평창군`처럼 낸다(`getCampSpotRegionLabel`). 옛 문서엔 없을 수 있어 옵셔널이며, 없으면 `region`만 표시한다 |
| `description` | string | 자체 작성 설명 |
| `facilities` | string[] | `toilet` / `water` / `deck` / `store` 중 해당 항목 |
| `accessInfo` | string? | 접근 정보 자유 텍스트 (예: `주차장에서 도보 40분`) |
| `tags` | string[]? | 지형·특징 태그 — `mountain`(산)/`beach`(해변)/`valley`(계곡)/`island`(섬)/`lake`(호수)/`plain`(초원·평원)/`forest`(숲), `CampSiteTag` enum. 다중 부여 가능. 큐레이션 spot 위주로 부여하며 없으면 태그 필터에서 제외됨 |
| `warnings` | string? | 주의·규제 문구 (있으면 상세 상단 경고 박스) |
| `imageUrl` | string? | **레거시 대표 사진 URL** — 박지 상세(CS-3 ⑤)·웹 랜딩(CS-7)이 읽는다. 고캠핑 스냅샷의 `firstImageUrl`과 큐레이션 수동 입력값이 들어 있다. **일괄 백필 대상이 아니다**(아래 "대표 사진" ①) — 라이선스 유형을 확인할 수 없는 값이 섞여 있어 표시에 조건이 붙는다([CampSite.md](CampSite.md) CS-10) |
| `source` | string | `gocamping` / `knps` / `curated` — 박지 **레코드**의 출처 표기용 |
| `sourceKey` | string? | 시드 멱등성 키(source별 원본 키 — curated=slug, gocamping=contentId). 문서 id는 무작위 고유값이라 재실행 매칭에 이 필드를 쓴다 |
| `status` | string | `active` / `hidden` — 클라이언트는 `active`만 조회 |
| `updatedAt` | string | ISO 8601 — 적재/갱신 시각 |

문서 id는 **무작위 고유값(Firebase 자동 생성)**이다. 재실행 멱등성은 `(source, sourceKey)` 매칭으로 보장한다(`scripts/seed-camp-spots.mjs`). 구형 `{source}:{key}` id는 `scripts/rekey-camp-spots.mjs`로 재키했다(콜론이 공유 URL 링크화에서 끊기고 slug가 노출되는 문제). 보안 규칙: 읽기 공개, 쓰기 금지(시드 시에만 임시 허용).

**대표 사진 — 이 컬렉션은 갖지 않는다 (2026-08-17 확정)** `[기획]`

① **추천 카드용 사진은 `camp-spot`이 아니라 `feed-content`(DM-27)에 둔다.** **필드 계약은 DM-27 "카드 대표 사진"** 이 갖고, **소스·라이선스 계약은 아래 ②**(두 컬렉션이 공유), **후보 선정·표기 규칙은 [CampSite.md](CampSite.md) CS-10**이 갖는다.

- **근거는 실측 매칭률이다**(2026-08-17, `camp-spot` 532건 중 앞 40건 표본을 KorService2로 매칭):
  - 이름 매칭 + 공공누리 제1유형(`Type1`) + 5km 이내: **6/40 (15%)**
  - 후보 없음: **17/40 (42.5%)**
  - 나머지는 좌표 근접 후보뿐인데 내용이 `구미캠핑장 → 금오시장`, `약수골캠프촌 → 전기필불망비`, `자양보오토캠핑장 → 산청 조식 유적`, `카누글램핑펜션 → 토마토조각공원` 이다. **박지 사진이 아니다.**
- 그래서 **`camp-spot`에 사진 필드 세트를 두지 않는다**: 532건 중 85%가 빈 필드로 남고, 필드가 존재한다는 사실 자체가 "박지에는 대표 사진이 있다"는 **틀린 기대를 코드와 화면에 심는다**(그 기대 위에 밴드·레이아웃을 짜면 대다수 케이스가 예외가 된다).
- 반대로 홈 추천은 **한 번에 최대 5개**이고 운영자가 손으로 고른다 — 사람이 확인해 사진을 붙일 수 있는 규모다. **사람이 고르는 값은 사람이 쓰는 컬렉션에 있어야 한다**: `feed-content`는 웹 CMS가 쓰는 컬렉션이고(DM-27), `camp-spot`은 **클라이언트 쓰기 금지 + 스크립트 전용**이라 발행 흐름에서 사진을 붙일 경로가 애초에 없다.
- **"같은 박지가 홈과 상세에서 다른 사진"은 결함이 아니라 정의다.** 추천 카드의 사진은 `summary`와 같은 성격의 **그 발행의 편집물**(운영자가 이 박지를 소개하며 고른 한 장)이고, `camp-spot.imageUrl`은 **카탈로그의 속성**이다. 두 값이 같을 필요가 없다.
- **기존 `camp-spot.imageUrl`은 그대로 둔다** — 박지 상세·웹 랜딩이 계속 읽는다. 다만 **TourAPI 일괄 백필을 하지 않고**, 라이선스 유형을 확인할 수 없는 값의 표시 조건은 [CampSite.md](CampSite.md) CS-10이 정한다.
- **재시드 유실 방어**(`scripts/backfill-camp-spot-city.mjs`가 남긴 `city`·`region` 되돌아감 이력과 같은 종류):
  - `feed-content`는 `seed-camp-spots.mjs`가 건드리지 않는 컬렉션이라 **이 결정으로 재시드 유실 위험 자체가 사라진다.**
  - `camp-spot` 쪽에도 규칙을 남긴다: **시드는 기존 문서의 이미지 필드를 덮어쓰지 않는다.** 지금 시드는 `setDoc(..., { merge: true })` + "빈 값은 키를 넣지 않는다"(`withOptional`)라 없는 키를 지우지는 않지만, 고캠핑 문서는 재시드마다 페이로드에 `imageUrl`(=`firstImageUrl`)을 실으므로 **사람이 손으로 넣은 값을 되돌린다.** 사람이 확인해 넣은 `imageUrl`이 있는 문서는 그 키를 페이로드에서 빼야 한다(또는 `scripts/camp-spots-curated.json`에 함께 기록한다 — city 백필이 세운 관례).

② **TourAPI 계약** — 소스는 **한국관광공사 TourAPI**(공공데이터포털)의 국문 관광정보 서비스 **KorService2**다. 아래 계약은 `feed-content` 사진(DM-27)과 향후 `camp-spot` 수동 입력이 함께 쓴다.

| 항목 | 값 |
| --- | --- |
| End Point | `https://apis.data.go.kr/B551011/KorService2` |
| 오퍼레이션 | `searchKeyword2`(키워드 검색) · `detailImage2`(`contentId` + `imageYN=Y` → **이미지 갤러리**) · `locationBasedList2`(좌표 + `radius`, 응답에 **`dist`(m)** 포함) · `detailCommon2`(단건 상세) |
| 공통 파라미터 | `serviceKey`, `MobileOS`, `MobileApp`, `_type=json`, `numOfRows` |
| 이미지 필드 | 항목: `firstimage`(첫 사진) / `firstimage2`(썸네일) · 갤러리: `originimgurl`(원본) / `smallimageurl` |
| 좌표 필드 | `mapx`(경도) / `mapy`(위도) |
| 라이선스 필드 | **`cpyrhtDivCd`** — **항목과 개별 이미지가 각각 갖고, 값이 다르다**(아래) |

같은 키로 `PhotoGalleryService1`도 열리지만 **이번 계약은 KorService2 기준**이다(2026-08-17 실호출 확인).

**`firstimage`를 그대로 대표 사진으로 쓰지 않는다 — `detailImage2` 갤러리까지 받아 사람이 고른다.** `firstimage`는 그 장소의 **첫 사진일 뿐**이라 대표성이 보장되지 않는다. 실측(2026-08-17): `안반데기`의 `firstimage`는 **나무 안내판 사진**이었고, `detailImage2`로 갤러리를 받으면 7장이 더 나와 그중 고랭지 밭·풍력발전기가 담긴 광각 풍경이 있다. 파이프라인은 **`searchKeyword2`로 `contentid` 확보 → `detailImage2`로 갤러리 조회 → 이미지 단위 `Type1` 필터 → 사람이 고름** 이다(CS-10). `firstimage`도 후보 풀에 남는다 — 실제로 확정 3건 중 둘은 `firstimage`가 채택됐다(DM-27). 배제하는 것은 **확인 없이 첫 사진을 쓰는 것**이다.

**웹 크롤링은 쓰지 않는다** — §1 장비 이미지 정책이 리스크를 "남의 저작물"과 "재유포 경로"로 짚은 그 기준을 그대로 적용하면, 브랜드·블로그 사진을 긁어 오는 경로는 소스가 박지로 바뀌어도 같은 두 조건에 걸린다. 공공누리 저작물은 권리자가 명시적으로 이용을 허락한 것이라 두 조건 어디에도 걸리지 않는다 — 단 **허락의 범위가 유형마다 다르므로 유형 확인이 이 계약의 핵심 제약**이다(아래). (§1 "범위 밖" 항목이 박지 사진을 장비 이미지 정책 밖으로 둔 것과 별개로, **박지 사진을 쓸 수 있는 근거는 라이선스**다.)

**라이선스는 `cpyrhtDivCd`가 가른다 — 항목이 아니라 이미지 단위로 확인하고, `Type1`만 채택한다.** 이것이 이 계약의 핵심 제약이다.

- ★ **항목의 `cpyrhtDivCd`로 판단하면 위반이다.** 항목(item)과 `detailImage2`의 개별 이미지가 각각 `cpyrhtDivCd`를 갖고 **값이 다르다.** 실측(2026-08-17): `하화도 꽃섬길`은 **항목이 `Type1`인데 갤러리 10장은 전부 `Type3`** 였다. 장소가 제1유형이라고 그 장소의 사진이 제1유형인 것이 아니다.
- 따라서 **채택하는 그 이미지의 `cpyrhtDivCd`를 확인해 함께 기록한다**(`imageLicense`). 항목 값은 후보를 좁히는 참고조차 되지 않으므로 쓰지 않는다.

| `cpyrhtDivCd` | 공공누리 유형 | 채택 | 이유 |
| --- | --- | --- | --- |
| `Type1` | 제1유형 — 출처표시, **변경 허락** | **채택** | 크롭이 허용된다 |
| `Type2` | 제2유형 — 출처표시, **상업적 이용금지** | **제외** | 앱이 상업 서비스다(제휴 링크 노출) |
| `Type3` | 제3유형 — 출처표시, **변경금지** | **제외** | 카드 밴드가 `cover`로 **크롭**한다 = 변경 |
| 값 없음·미지 | — | **제외** | 허락 범위를 확인할 수 없는 저작물은 쓰지 않는다 |

- **`Type3` 제외의 근거는 크롭이다.** 카드 밴드(HM-11)는 고정 높이 110pt에 `contentFit='cover'`로 넣으므로 원본 비율과 다른 영역이 잘린다 — 변경금지 저작물에 할 수 없는 처리다. 밴드를 원본 비율로 그리게 바꾸면 `Type3`도 검토할 수 있지만, 그러면 카드 높이가 사진마다 달라져 캐러셀 문법이 깨진다(HM-11). 현 결론: `Type1`만.
- **`Type2` 제외의 근거는 서비스 성격이다** — 앱이 제휴 링크로 수익을 내는 상업 서비스라 "상업적 이용금지" 조건과 양립하지 않는다. 크롭을 걷어내도 이 유형은 되살아나지 않는다.
- **필터는 스크립트의 필수 단계**다([CampSite.md](CampSite.md) CS-10). `Type1`이 아닌 후보는 사진이 아무리 좋아도 **후보 목록에 올리지 않는다** — 사람이 고르는 화면에 올라오면 언젠가 채택된다.
- **실측(2026-08-17)**: 발행된 추천 3건 중 `구봉도`는 이름이 정확히 일치하는 레코드가 **`Type3`라 탈락**했다. 유형 필터가 없으면 변경금지 저작물을 그대로 크롭해 실었을 케이스다.
- **URL은 `http` → `https`로 치환해 저장한다.** `firstimage`·`originimgurl`이 `http://tong.visitkorea.or.kr/...`로 오는데, iOS ATS와 웹 mixed content가 평문 HTTP 이미지를 막아 밴드가 통째로 폴백된다. **같은 경로가 https로 200을 준다**(2026-08-17 실측). 치환 후 200을 확인하지 못한 URL은 **저장하지 않는다**(깨진 값을 넣지 않는다).
- **사진 우하단에 한국관광공사 워터마크가 박혀 있다**(2026-08-17 실측). 출처가 사진 자체에 들어 있는 셈이지만, **표기는 워터마크에 의존하지 않는다** — 카드 밴드는 `cover`로 크롭해 하단이 잘릴 수 있어 워터마크가 사라질 수 있다. 그래서 **캡션 표기가 정본**이고, 워터마크가 잘리는 것은 허용한다. 반대로 **워터마크를 일부러 지우거나 가리는 처리(블러·덮기·리터칭)는 금지**한다 — 그건 출처 표시를 능동적으로 제거하는 것이다. 표기가 반드시 화면에 함께 보이는지는 수용 기준으로 확인한다([CampSite.md](CampSite.md) CS-10, [Home.md](Home.md) HM-11).
- 필드별 매핑(`originimgurl` → `imageUrl` 등)은 필드를 소유한 **DM-27 "카드 대표 사진"** 표에 있다.

③ **저장 방식은 제공기관 URL 직접 참조다** — 우리 Storage로 복사하지 않는다.

- 공공누리 제1유형은 **저장·변형을 허용하므로 사본을 두는 것도 적법하다.** 즉 이것은 라이선스 제약이 아니라 **복잡도 판단**이며, [Bag.md](Bag.md) BAG-1 지도 밴드의 "서버 저장 금지"(NCP 약관상 **금지**)와는 성격이 다르다. 두 규칙을 같은 것으로 읽지 말 것.
- 직접 참조를 고른 이유: (a) `tong.visitkorea.or.kr` URL은 서명·만료 쿼리가 없는 **정적 CMS 경로**라 프리사인 만료 위험이 없다(`.../cms/resource/{nn}/{id}_image2_1.jpg` 형태), (b) 사본을 두면 Storage 경로(DM-9)·공개 읽기 권한·교체 시 이전 파일 삭제까지 따라오는데, 지금 Storage 보안 규칙은 §1 `[운영]`에 따라 **본인 경로만 허용하도록 좁히는 방향**이라 공개 읽기 이미지 경로를 새로 여는 것과 충돌한다, (c) 사진이 없거나 깨져도 화면은 폴백으로 정상 동작한다(HM-11·CS-10) — 가용성 요구가 낮다, (d) **대상이 소수**다(발행 5건 규모) — 사본 관리 비용을 정당화할 물량이 아니다.
- **위험도 함께 적는다**: 이 호스트는 우리 통제 밖이다. 서명 URL이 아니라 **핫링크 차단을 언제든 켤 수 있고**(Referer·UA 기반), CMS 재구성으로 경로가 바뀌면 조용히 404가 된다. 그때 화면은 밴드 없는 폴백으로 떨어져 **깨지지는 않지만 사진이 사라진다** — 즉 이 결정의 리스크는 "장애"가 아니라 "조용한 소실"이며, 그래서 재검증이 필요하다(§8).
- **Storage 사본으로 승격할 조건**(하나라도 충족하면 후속 기획):
  1. 재검증에서 **로드 실패(404·경로 변경)가 5%를 넘을 때**.
  2. `tong.visitkorea.or.kr`가 **핫링크 차단**·인증 요구·https 미지원으로 앱에서 로드가 막힐 때.
  3. 응답이 느려 카드 밴드가 체감상 비어 보일 때(측정 근거 필요).
- 승격하면 DM-9에 `/feed-content/{contentId}/{fileName}` 경로를 더하고 **출처 필드는 그대로 유지한다** — 공공누리 표기 의무는 사본에도 따라온다. 공공누리 제1유형이 저장·변형을 허용하므로 사본 자체는 언제든 적법하다.

④ **매칭은 발행 시점 1회이고, 자동 채택이 없다** — 앱은 런타임에 TourAPI를 호출하지 않는다. 스크립트는 **후보만 제시**하고 채택은 사람이 한다. **좌표 근접 폴백은 폐기했다**(실측 근거·규칙은 [CampSite.md](CampSite.md) CS-10).

⑤ **TourAPI 키는 앱 번들에 넣지 않는다.** 런타임 호출이 없으므로 클라이언트가 키를 가질 이유가 없다. **저장소 루트 `.env`의 `TOUR_API_KEY`**(gitignore 대상)를 스크립트에서만 읽고, `EXPO_PUBLIC_` 접두사를 **쓰지 않는다**(그 접두사는 값이 번들에 인라인된다). 기존 `GOCAMPING_KEY` 관례와 같다 — 같은 포털 키를 쓸 수 있어도 변수를 분리해 둔다(고캠핑 스냅샷과 사진 후보 조회는 독립 실행이다).

### DM-18 박지 후기 캐시 (`camp-spot-review/{spotId}`) `[기획]`

> **2026-12-23 개정**(GD-6·CS-3): `reviews`는 항상 빈 배열로 쓴다(이전 앱이 배열을 기대하므로 필드는 남긴다). `queryVersion`을 3으로 올려 네이버 결과가 담긴 캐시를 버린다. 저장 조건은 "유튜브 조회 성공"이다. DM-19는 언어별 문서로 나눈다 — ko는 `{gearId}`, en·ja는 `{gearId}__en`·`{gearId}__ja`.

박지 상세([CampSite.md](CampSite.md) CS-3) 후기(네이버 블로그·유튜브) 검색 결과의 **공유 캐시**. 외부 검색 API를 상세 진입마다 호출하지 않도록 결과를 저장해 두고, **7일이 지난 캐시는 상세 진입 시 클라이언트가 재조회해 갱신**한다(read-through, 주 1회 최신화).

| 필드 | 타입 | 비고 |
| --- | --- | --- |
| `reviews` | array | `CampSiteReview[]` — `{ title, summary, bloggerName, postDate, link }` |
| `videos` | array | `CampSiteVideo[]` — `{ videoId, title, channelName, thumbnailUrl }` |
| `updatedAt` | string | ISO 8601 — 마지막 최신화 시각 (TTL 판정 기준) |
| `queryVersion` | number? | 결과를 만든 **검색·필터 규칙 버전**. 없으면 레거시(버전 1 이전, `0`으로 취급) |

- 문서 id = `camp-spot/{spotId}`의 spotId. 갱신은 문서 통째 덮어쓰기(setDoc).
- **두 소스 모두 조회에 성공했을 때만 저장**한다(0건 포함). 한쪽이라도 실패(키 미설정·HTTP 오류)하면 저장하지 않아 기존 캐시가 오염되지 않고, 다음 진입에서 재시도된다.
- 갱신 실패 시 기존(만료된) 캐시를 그대로 표시한다 — 후기는 정확도보다 가용성 우선.
- **캐시의 `queryVersion`이 앱의 현재 버전보다 낮으면**(없으면 `0`) TTL과 무관하게 만료로 보고 재조회한다. 이때 기존 캐시는 **표시하지 않는다** — 위의 "가용성 우선"은 같은 규칙으로 담긴 값이 낡은 경우에만 적용되고, 규칙이 바뀌어 이미 부적합으로 판정된 결과는 노출 대상이 아니다. 검색어·관련성 필터 규칙을 바꿀 때마다 코드의 상수를 올려 캐시를 자연 무효화한다(일괄 삭제 스크립트 불필요).
- **더 높은 버전의 캐시는 그대로 쓴다**(같지 않다고 만료로 보지 않는다). 공유 캐시를 여러 앱 버전이 함께 쓰므로, `불일치 = 만료`로 판정하면 신·구 버전이 서로의 결과를 무효화하며 왕복 재조회를 일으켜 유튜브 쿼터를 태운다. 구버전 앱은 신버전이 담은(더 엄격한 규칙의) 결과를 그대로 표시하는 편이 안전하다.
- 보안 규칙: 읽기·쓰기 공개(캐시 특성상 클라이언트가 직접 갱신, 2026-07-12 실측 확인).

### DM-19 장비 외부 후기 캐시 (`gear-review/{gearId}`) `[기획]`

장비 상세([GearDetail.md](GearDetail.md) GD-6) 외부 후기(네이버 블로그·유튜브)의 공유 캐시. **필드·TTL(7일)·갱신 정책은 DM-18과 동일**하며 컬렉션과 문서 id(gearId)만 다르다. 공용 모듈(`model/review/`)이 두 캐시를 함께 다룬다.

### DM-20 박지 유저 후기 (`camp-spot-user-review/{spotId}` + `/reviews/{userId}`) `[기획]`

박지 상세([CampSite.md](CampSite.md) CS-8)의 **유저 작성 후기**(별점·글·다녀온 배낭). DM-18(외부 블로그·유튜브 캐시)과 별개의 유저 생성 콘텐츠다. 요약 문서 + 후기 서브컬렉션 구조(장비 댓글 `gear-comments` DM-7 패턴 재사용)로, 별점 집계를 요약 문서에 트랜잭션으로 유지한다.

**요약 문서 `camp-spot-user-review/{spotId}`**

| 필드 | 타입 | 비고 |
| --- | --- | --- |
| `spotId` | string | `camp-spot/{spotId}` |
| `reviewCount` | number | 후기 수 |
| `ratingSum` | number | 별점 합(평균 산출용) |
| `ratingAvg` | number | 평균 별점(소수 1자리, `ratingSum/reviewCount`) |
| `updatedAt` | string | ISO 8601 |

**후기 문서 `camp-spot-user-review/{spotId}/reviews/{userId}`** — 문서 id = 작성자 uid라 **박지당 유저 1개**가 구조적으로 보장된다(재작성=덮어쓰기).

| 필드 | 타입 | 비고 |
| --- | --- | --- |
| `authorId` | string | 작성자 uid (== 문서 id) |
| `authorName` | string | 작성 시점 닉네임 스냅샷(`Firebase.getNickname()`) |
| `rating` | number | 1~5 정수(필수) |
| `content` | string? | 후기 글(선택, 최대 1000자) |
| `bagId` | string? | 다녀온 배낭 id(선택) — 첨부 시 해당 `bag.reviewShared=true`로 설정(링크 공유 `shared`와 별개) |
| `bagName` | string? | 첨부 배낭 이름 스냅샷 |
| `bagDate` | string? | 첨부 배낭 날짜 스냅샷("YYYY.MM.DD" 또는 범위) |
| `bagWeight` | string? | 첨부 배낭 무게 스냅샷(kg) |
| `createdAt` | string | ISO 8601 |
| `updatedAt` | string | ISO 8601 |

- 작성/수정/삭제는 **`runTransaction`**으로 후기 문서 + 요약 문서를 함께 갱신한다(DM-11). 신규=요약 `reviewCount+1`·`ratingSum+rating`, 수정=`ratingSum`에 별점 차이 반영, 삭제=`reviewCount-1`·`ratingSum-rating`(0건이면 요약 문서 삭제). `ratingAvg`는 매 갱신 시 재계산.
- 첨부 배낭 정보는 **스냅샷 비정규화**(원본 배낭 변경·삭제에 견고). 배낭 열람은 `bagId`로 앱 내 읽기전용 뷰어(CS-8 `/shared-bag/{bagId}`)에서 `bag.reviewShared` 또는 `bag.shared`가 `true`인 배낭을 로드한다(`BagStore.getSharedBag`가 두 플래그를 함께 허용).
- **후기용 공개는 `reviewShared` 전용 플래그**로 링크 공유(`shared`)와 분리한다. 같은 배낭이 여러 박지 후기에 첨부될 수 있어(유저당 박지별 1개지만 박지가 다르면 별개) **후기 삭제 시 `reviewShared`를 되돌리지 않는다**(레퍼런스 카운트 없이 안전). 남아 있어도 링크 공유 노출과 무관하고 참조하는 후기가 없으면 발견되지 않는다.
- 보안 규칙(콘솔 관리): 읽기 공개, 후기 문서 쓰기는 **인증 유저이고 문서 id == `request.auth.uid`**일 때만(작성자 위조 방지). 요약 문서는 클라이언트 트랜잭션 갱신 허용. 클라이언트 SDK에서도 `authorId==uid` 재검증.

### DM-21 박지 즐겨찾기 (`users/{uid}/camp-favorites/{spotId}`) `[기획]`

박지 즐겨찾기([CampSite.md](CampSite.md) CS-9). 사용자 하위 컬렉션(`users/{uid}/gears` 패턴)이며 문서 id = 박지 id라 토글이 멱등이다.

| 필드 | 타입 | 비고 |
| --- | --- | --- |
| `name` | string | 즐겨찾기 시점 박지명 스냅샷(박지 삭제 후에도 표시용) |
| `createdAt` | string(ISO) | 등록 시각 |

- 토글 on = `setDoc`, off = `deleteDoc`. 목록은 로그인 사용자의 지도 진입 시 1회 `getDocs`.
- 박지 문서(`/camp-spot`) 변경·삭제를 자동 반영하지 않는다 — 필터 시 활성 박지와 조인해 자연히 걸러진다(CS-9).
- 탈퇴 시 사용자 문서 트리와 함께 삭제 대상(AU-8 정책 따름).

### DM-22 배낭 운동 기록 (`bag.activity`) `[기획]`

배낭 여행의 실측 운동 기록([HealthActivity.md](HealthActivity.md) HA-5). **건강 데이터 원본은 저장하지 않는다** — 기기의 건강 허브(HealthKit / Health Connect)에 있는 운동을 가리키는 **참조와 표시용 요약값만** 둔다.

`bag` 문서 안의 옵셔널 객체이며, 연결된 기록이 없으면 필드 자체가 없다.

| 필드 | 타입 | 비고 |
| --- | --- | --- |
| `workoutIds` | string[] | 건강 허브의 운동 식별자(iOS: HKWorkout UUID / Android: Health Connect record id). 1박 2일이 날짜별로 나뉜 경우를 위해 복수 |
| `platform` | string | `healthkit` / `healthconnect` — 식별자 체계가 달라 어느 소스에서 연결했는지 구분 |
| `distance` | number | 총 이동 거리(m). 표시용 스냅샷 |
| `duration` | number | 총 소요 시간(초) |
| `elevationGain` | number? | 누적 상승고도(m). 소스에 없으면 생략 |
| `activeEnergy` | number? | 소모 활동 에너지(kcal) |
| `linkedAt` | string(ISO) | 연결 시각 |

- **요약값을 스냅샷으로 두는 이유**: 기기 교체·권한 회수·건강 허브 데이터 삭제 후에도 배낭 목록·타일 부제에 요약을 계속 보여주기 위함이다. 상세(경로·심박·페이스)는 매번 기기에서 다시 읽으므로, 읽을 수 없으면 상세만 비고 요약은 남는다(HA-5).
- **거리·시간 외 시계열(심박 배열, 경로 좌표)은 절대 저장하지 않는다.** 건강 데이터의 서버 보관은 심사·프라이버시 부담이 크고 이 기능에 불필요하다.
- `workoutIds`는 **기기 로컬 식별자**라 다른 기기에서는 해석되지 않는다. 플랫폼을 바꾼 사용자(iOS→Android)는 재연결이 필요하다.
- 탈퇴 시 배낭 문서와 함께 삭제된다(AU-8 정책 따름).

### DM-23 인앱 공지 배너 (`config/announcement`) `[기획]`

인앱 배너 원격 제어 단일 문서([Announcement.md](Announcement.md)). 앱이 `onSnapshot`으로 실시간 구독한다.

| 필드 | 타입 | 비고 |
| --- | --- | --- |
| `id` | string | 공지 식별자. 닫음 상태의 단위(AN-4) — 값이 바뀌면 새 공지로 보고 다시 띄운다 |
| `active` | boolean | 표시 여부. `false`면 배너 없음 |
| `message` | string | 배너 텍스트(필수). 빈 값이면 배너 없음 |
| `link` | string? | 탭 시 이동. 앱 내부 경로(`/bag` 등) 또는 `http(s)://` URL. 없으면 탭 이동 없음 |
| `startAt` | string?(ISO) | 노출 시작. 없으면 시작 제한 없음 |
| `endAt` | string?(ISO) | 노출 종료. 없으면 종료 제한 없음 |

- **읽기**: 로그인 이전에도 조회하므로 미인증 공개 읽기를 허용한다(`config/app`과 동일 정책). 보안 규칙에 `config/announcement` 읽기 허용 추가 필요 — **사용자 콘솔/규칙 배포 작업**.
- **쓰기**: Firebase 콘솔에서 수동으로만. 클라이언트는 쓰지 않는다.
- 닫음 상태(닫은 `id`)는 서버에 저장하지 않고 기기 로컬(AsyncStorage)에만 둔다.

### DM-24 신기능 안내 팝업 (`config/featurePopup`) `[기획]`

신기능 온보딩 팝업 원격 제어 단일 문서([FeaturePopup.md](FeaturePopup.md)). 앱이 `onSnapshot`으로 실시간 구독한다.

| 필드 | 타입 | 비고 |
| --- | --- | --- |
| `id` | string | 팝업 식별자. 닫음 단위(FP-5) — 값이 바뀌면 새 팝업으로 보고 다시 띄운다 |
| `active` | boolean | 표시 여부. `false`면 팝업 없음 |
| `title` | string | 제목(필수). 빈 값이면 팝업 없음 |
| `subtitle` | string? | 부제목. 없으면 표시 안 함 |
| `items` | array? | 아이템 목록. **앞에서 최대 3개**만 렌더(FP-3). 각 원소는 아래 형태 |
| `items[].imageUrl` | string? | 썸네일 원격 이미지. 없거나 로드 실패면 빈 박스 |
| `items[].title` | string | 아이템 제목(필수). 없으면 그 아이템 스킵 |
| `items[].description` | string? | 아이템 설명 |
| `items[].link` | string? | 탭 시 이동. 앱 내부 경로(`/bag` 등) 또는 `http(s)://`. 없으면 탭 비활성 |
| `buttonLabel` | string? | 메인 버튼 라벨. 없으면 기본값 `확인` |
| `buttonLink` | string? | 메인 버튼 이동 대상(내부 경로/`http(s)`). 없으면 닫기만 |
| `showSkip` | boolean? | 건너뛰기 노출 여부. 기본(미지정)은 노출, `false`면 숨김. `forced=true`면 무시 |
| `forced` | boolean? | 강제(차단) 모드(FP-7). `true`면 닫기 불가·닫음 저장 안 함·아이템 탭 비활성·버튼은 이동만(`buttonLink` 없으면 숨김). 기본(미지정) 일반 모드 |
| `startAt` | string?(ISO) | 노출 시작. 없으면 시작 제한 없음 |
| `endAt` | string?(ISO) | 노출 종료. 없으면 종료 제한 없음 |

- **읽기**: 로그인 이전에도 조회하므로 미인증 공개 읽기를 허용한다(`config/app`과 동일 정책). 보안 규칙에 `config/featurePopup` 읽기 허용 추가 필요 — **사용자 콘솔/규칙 배포 작업**.
- **쓰기**: Firebase 콘솔에서 수동으로만. 클라이언트는 쓰지 않는다.
- 닫음 상태(닫은 `id` 목록)는 서버에 저장하지 않고 기기 로컬(AsyncStorage)에만 둔다.

### DM-26 배낭 템플릿 (`users/{uid}/bagTemplates/{templateId}`) `[제안]`

배낭 템플릿([BagTemplate.md](BagTemplate.md)) — **날짜 없는 재사용 장비 구성**. 배낭 저장(BT-1 — 배낭 목록 카드 `⋯` 메뉴·배낭 상세 `⋯` 메뉴 두 진입점)으로만 생성되고, 템플릿 상세(BT-4)에서 수정되며, 템플릿에서 배낭 생성(BT-3)의 원본이 된다. `users/{uid}/gears`와 같은 **소유자 전용 서브컬렉션 패턴**이며 공유 경로가 없다.

| 필드 | 타입 | 비고 |
| --- | --- | --- |
| `name` | string | 템플릿 이름 |
| `gears` | string[] | 장비 ID 배열 (`users/{uid}/gears` 참조 — 카탈로그 `/gear` 아님) |
| `weight` | number | 저장 시점 합계 무게(g) 캐시 |
| `gearRoles` | map | 장비별 구분. DM-5 `gearRoles`와 같은 모양이고 여행에서 그대로 옮긴다. 옵셔널 ([BaseWeight.md](BaseWeight.md) BW-4) `[제안]` |
| `gearQuantities` | map | 장비별 수량. DM-5 `gearQuantities`와 같은 모양이고 여행에서 그대로 옮긴다. 옵셔널 ([GearQuantity.md](GearQuantity.md) GQ-5) `[제안]` |
| `createdAt` | string | 생성 시각 ISO 8601 |
| `editDate` | string | 마지막 수정 시각 ISO 8601 |

- **템플릿은 `gear.bags[]` ↔ `bag.gears[]` 양방향 불변식(DM-11) 대상이 아니다.** 템플릿 저장·수정·삭제와 장비 삭제 어느 쪽도 상대를 갱신하지 않는다 — 장비 삭제 후 템플릿에 남는 stale ID는 템플릿에서 배낭을 만드는 시점([BagTemplate.md](BagTemplate.md) BT-3)에 걸러진다(존재하는 장비만 담고 `weight` 재계산).
- **수정 경로는 템플릿 상세(BT-4)의 두 가지뿐이며, 어느 쪽이든 템플릿 문서 하나만 갱신한다**:
  - **이름 수정**: `name` + `editDate`(수정 시점 ISO).
  - **장비 편집 확정**: `gears`(저장된 목록에 이번에 담거나 뺀 장비만 반영) + `weight`(담긴 장비의 `weight × 수량` 합으로 재계산 — 캐시 갱신) + `editDate`. 담거나 뺀 장비의 `gearRoles`·`gearQuantities` 값은 지운다. 장비 문서의 `bags`는 건드리지 않는다(위 불변식 항목). 문서는 1개지만 수량 저장과 겹칠 수 있어 저장된 값을 다시 읽는 트랜잭션으로 쓴다(GQ-2).
  - **수량 저장**: 바뀐 장비의 `gearQuantities` 값 + `weight` + `editDate`(GQ-2).
- **BT-3 생성은 템플릿의 `gears`를 중복 제거(Set)한 뒤 사용한다** — 배열에 같은 ID가 중복으로 남아 있어도 새 배낭의 `gears`에 한 번만 담기고, 같은 장비 문서에 배치 update가 중복으로 걸리거나 `weight`가 이중 합산되지 않는다(방어 처리 — BT-1 저장은 배낭의 `gears`를 그대로 복사하므로 원본에 중복이 있으면 템플릿에도 남는다).
- `weight`는 저장·수정 시점 캐시라 이후 장비 무게 수정을 따라가지 않는다 — BT-3 생성 시 재계산되므로 목록·상세 표시용으로만 쓴다. BT-4 장비 편집 확정 시에도 재계산돼 캐시가 갱신된다.
- **보안 규칙 확인 필요**: 규칙 파일이 이 레포에 없어(콘솔 관리) `users/{uid}/bagTemplates` 읽기/쓰기 허용 여부를 구현 전에 확인해야 한다 — [BagTemplate.md](BagTemplate.md) §8 미해결 질문.

### DM-27 운영자 콘텐츠 (`feed-content/{contentId}`) `[기획]`

**홈 추천 큐레이션**([Home.md](Home.md) HM-11 `useless가 고른 박지`)의 운영자 작성 콘텐츠 — 운영자가 매번 선정해 발행하는 박지 소개(`spot_intro`)로, 홈 추천 섹션의 유일한 소스다(2026-08-15 확정 — 카탈로그 최신순 자동 노출은 폐기). **요약 카드가 전부다**(A안 확정 2026-08-15) — 글 전문(`body`)·인앱 뷰어가 없고, 카드 탭은 관련 박지 상세로 직행한다. 목록 정렬 기준은 **`publishedAt` 내림차순**이다. 앱은 읽기 전용이며, 작성·발행 도구는 **별도 레포(lessismore 웹)의 AdminView를 CMS로 확장**해 만든다 — 운영 도구는 웹 레포 몫이고, 이 레포는 스키마 계약과 읽기 경로만 다룬다.

**2026-08-17 — 유효한 유형은 `spot_intro` 하나다.** 홈 추천 장비 섹션(HM-12)이 폐기되면서 `gear_intro`의 소비처가 사라졌다(§ 아래 `[폐기]` 항목).

| 필드 | 타입 | 비고 |
| --- | --- | --- |
| `type` | string | `spot_intro`(박지 소개 → HM-11 `useless가 고른 박지`) — string enum `FeedContentType`. **`gear_intro`는 `[폐기]`**(2026-08-17, 아래 참고). `article`(독립 글)은 이번 범위 제외(HM-13 `[폐기]` 이력 — 전문 뷰어가 필요해 도입 시 후속 기획) |
| `title` | string | 제목 |
| `summary` | string | 운영자 요약 (홈 카드 본문 — 콘텐츠의 전부. 카드에서 2줄로 클램프한다, HM-11) |
| `relatedSpotId` | string? | `type == 'spot_intro'`면 **필수** — `camp-spot/{spotId}`(DM-17) 참조. 카드 탭의 도착지(지도 탭 박지 상세) |
| `relatedGearId` | string? | **`[폐기]`** — `gear_intro` 전용 필드였다(`gear/{gearId}`, DM-3 참조). 앱은 더 이상 읽지 않는다 |
| `publishedAt` | string? | ISO 8601 — 발행 시각. 목록 정렬 기준(내림차순). **발행된 적 있는 문서에만 있다** — 주간 교체 대기 문서(`rotationState: 'queued'`)에는 없다(아래 "주간 자동 교체") |
| `published` | boolean | 발행 여부. **클라이언트는 `true`만 조회**한다 — `false`는 CMS의 초안·주간 교체 대기·내림 문서 |

**`gear_intro` `[폐기]` (2026-08-17)** — 홈 추천 장비 섹션(HM-12) 폐기로 이 유형을 읽는 화면이 없어졌다.

- **새로 발행하지 않는다.** 웹 CMS의 유형 선택지에서 `gear_intro`를 걷는다 — **후속 작업이며 별도 레포(lessismore 웹) 몫**이다.
- **기존 발행 6건은 미발행(`published: false`) 처리 대상**이다 — **후속 작업이며 별도 스크립트 몫**이다. 앱이 유형으로 걸러 읽으므로 남아 있어도 화면에 나타나지는 않지만(무해), CMS 목록에 "발행 중"으로 남아 운영자를 혼동시킨다.
- 문서·필드(`relatedGearId`)는 **스키마에서 지우지 않고 폐기 표기로 남긴다** — 기존 문서가 그 필드를 갖고 있고, 되살릴 일이 생기면 계약이 필요하다.

- 앱 조회는 `orderBy('publishedAt', 'desc')` + `limit(50)`으로 콘텐츠를 받아 클라이언트에서 `published === true`인 **`spot_intro`** 만 남기고 5개로 제한한다([Home.md](Home.md) HM-11·HM-14). 초안(`published === false`)이 최신 구간을 잠식할 수 있어 limit을 50으로 넉넉히 잡는다. `published` equality 필터와 `publishedAt` 정렬을 함께 사용한 기존 쿼리는 2026-08-17 실측에서 failed-precondition(`The query requires an index`)으로 실패했으므로, 필터를 클라이언트로 옮긴 현재 쿼리는 자동 단일 필드 색인만으로 복합 색인이 필요 없다.
- `relatedSpotId`는 `spot_intro`에서 **필수**다. **참조만 저장**한다(이름 스냅샷 없음) — 카드의 대상 정보(박지 이름·유형·지역)는 앱이 참조를 따라가 조회하고, 발행 시 유효 참조 보장은 CMS(웹 몫) 책임이며, 대상 부재(hidden·삭제) 처리는 진입 경로의 기존 규칙을 따른다(HM-11).

**카드 대표 사진 (2026-08-17 확정)** `[기획]`

홈 추천 카드의 사진 밴드([Home.md](Home.md) HM-11)가 읽는 사진은 **이 컬렉션이 갖는다**(`camp-spot`이 아니다 — 근거는 DM-17 "대표 사진" ①: 실측 자동 매칭률 15%, 사람이 고르는 값은 CMS가 쓰는 컬렉션에). 소스·라이선스·URL 규칙은 DM-17 "대표 사진" ②가 정본이다.

| 필드 | 타입 | 비고 |
| --- | --- | --- |
| `imageUrl` | string? | 대표 사진 URL — 후보는 `detailImage2` 갤러리(`originimgurl`)와 항목 `firstimage` **둘 다**이고, **사람이 내용을 보고 고른 한 장**이다(`firstimage`를 무조건 쓰지 않는다 — 대표성이 없을 때가 많다, DM-17 ②). **`http` → `https` 치환 후 저장**하고 200을 확인한다. 우리 Storage 사본이 아니라 **제공기관 URL 직접 참조**(DM-17 ③) |
| `imageSource` | string? | 제공기관명 — `한국관광공사`. 구조화된 값. `imageUrl`이 있으면 **필수** |
| `imageLicense` | string? | **채택한 그 이미지의** `cpyrhtDivCd` → string enum `ImageLicense`(`model/feed/ImageLicense.ts`). **유효값은 `kogl-type1`(공공누리 제1유형) 하나**다 — 제2·제3유형·값 없음은 애초에 저장하지 않는다. **항목 수준 값으로 채우면 위반**이다(DM-17 ②). `imageUrl`이 있으면 **필수** |
| `imageAttribution` | string? | 화면이 **그대로 내는 표기 문구** — `사진: 한국관광공사 (공공누리 제1유형)`. 문구를 뷰 코드가 조립하지 않게 저장 시점에 확정한다(소스·유형이 늘어도 화면을 고치지 않는다). `imageSource`·`imageLicense`와 겹치는 것은 **의도된 중복**이며, 없으면 그 둘로 조립하는 폴백을 둔다. `imageUrl`이 있으면 **필수** |
| `imageContentId` | string? | TourAPI `contentid` — 재조회·재검증·매칭 근거 추적용. 개별 이미지 식별자는 URL 경로에 들어 있다 |
| `imageUpdatedAt` | string? | ISO 8601 — 사진 필드 세트를 채운 시각. 재검증 기준 |

- **사진 필드는 세트로만 쓴다** — `imageUrl`을 쓰는 쓰기는 `imageSource`·`imageLicense`·`imageAttribution`·`imageContentId`·`imageUpdatedAt`을 **함께** 쓴다. `imageUrl`만 갱신해 표기 문구가 다른 사진을 가리키는 상태(=출처 표시 위반)를 만들지 않는다.
- **`imageUrl`은 필수가 아니다 — 없는 것이 정상 상태다.** 실측 자동 매칭률이 15%이고 나머지는 사람이 확인해야 하므로, 사진 없는 발행이 다수일 수 있다. 카드는 사진 없이 성립한다(HM-11 폴백).
- **쓰기 경로는 웹 CMS다**(DM-27 본문 — 쓰기 admin 전용). 이 레포의 스크립트는 **후보를 제시만** 하고 Firestore에 쓰지 않는다([CampSite.md](CampSite.md) CS-10). CMS에 사진 URL 입력 칸과 후보 붙여넣기를 만드는 일은 **별도 레포(lessismore 웹) 후속 작업**이다.
- **사람이 검증해 확정한 값 3건**(2026-08-17 — 전부 이미지 단위 `Type1` · https 200 · 내용 육안 검증). 후속 시드·발행이 **이 값을 그대로 쓴다**:

  | 박지 | `imageContentId` | `imageUrl` | 내용 |
  | --- | --- | --- | --- |
  | 안반데기 | `2714439` | `https://tong.visitkorea.or.kr/cms/resource/56/3537656_image2_1.jpg` | 고랭지 밭·풍력발전기 광각 (`detailImage2` 갤러리에서 고름 — `firstimage`는 안내판이었다) |
  | 하화도 | `2381140` | `https://tong.visitkorea.or.kr/cms/resource/35/3018735_image2_1.jpg` | 꽃섬길 데크·바다 |
  | 구봉도 | `2761294` | `https://tong.visitkorea.or.kr/cms/resource/88/3563488_image2_1.jpg` | 개미허리아치교 해질녘 |

  - **구봉도는 예외 경로의 실례다** — 이름이 같은 항목(`구봉도`·`구봉도 낙조전망대`)이 전부 `Type3`라 탈락했고, 실제 낙조 코스의 일부인 **개미허리아치교**를 사람이 판단해 채택했다. 스크립트가 자동으로 할 수 없는 판단이고(CS-10 근접 폴백 폐기), 그래서 채택은 사람 몫이다.
  - **하화도는 "한 항목 안에서 이미지마다 유형이 갈린다"는 실례다**(2026-08-17 실측 정정) — 채택한 사진은 `하화도 꽃섬길`(`contentid` `2381140`)의 **`firstimage`(`3018735`)이고 이것이 `Type1`** 인데, **같은 `contentid`의 `detailImage2` 갤러리 10장은 전부 `Type3`** 다. 다른 항목에서 나온 것이 아니라 **같은 항목의 다른 이미지**다. 그래서 후보를 항목 단위로 통과·탈락시킬 수 없고, **채택하는 그 이미지의 `cpyrhtDivCd`를 그때그때 확인**해야 한다(위 ② ★).
- **보안 규칙(콘솔 관리)**: **읽기 공개 확정**(2026-08-15 사용자 확정 — 비로그인 홈 노출의 전제, HM-14) + **쓰기는 웹 CMS 운영자 uid 허용 목록만**(2026-10-08 배포). `request.auth.uid`가 웹 레포 `src/common/AllowedUids.ts`의 `ALLOWED_UIDS`(CMS 관리 화면 진입 가드와 같은 목록)에 있을 때만 create·update·delete를 허용한다. 두 목록은 손으로 맞춘다 — CMS 운영자를 늘리면 규칙의 목록도 함께 고친다. 예약 함수 `rotateFeedContent`(admin SDK)와 웹 레포 `scripts/queue-feed-content.mjs`(프로젝트 소유자 OAuth REST)는 규칙을 거치지 않으므로 영향이 없다. **비로그인 클라이언트 SDK로 쓰던 옛 시드 스크립트(이 레포 `scripts/seed-feed-content.mjs`·`recurate-feed-content.mjs`·`set-feed-content-image.mjs`)는 이후 거부된다** — 다시 쓰려면 소유자 OAuth REST로 옮긴다. 이전에는 전용 규칙 없이 맨 끝 전면 개방 절에 걸려 누구나 쓸 수 있었다(홈 추천을 바꿔치기할 수 있는 상태). `feed-content/{id}` 아래 하위 컬렉션은 열지 않는다(지금 쓰는 곳 없음 — 생기면 전용 규칙을 더한다).

**주간 자동 교체 (2026-10-08 사용자 결정)** `[제안]`

추천 박지를 **매주 스케줄 함수가 자동으로 바꾼다.** 운영자는 콘텐츠를 **대기열(queue)** 에 미리 쌓아 두고, 함수가 정해진 시각에 대기열 앞쪽을 발행하고 오래된 발행분을 내린다. 사용자(운영자)는 **첫 대기열 묶음만 검토**하고 이후 교체는 사람 손을 거치지 않는다.

- **앱 조회는 바꾸지 않는다.** 앱은 지금처럼 `orderBy('publishedAt','desc').limit(50)` + 클라이언트 `published === true && type === 'spot_intro'` 필터 + 5개 제한으로 읽는다. 함수는 **`published`를 뒤집고 `publishedAt`을 쓰는 것만으로** 홈 노출을 바꾼다 — 앱 릴리스·OTA가 필요 없다.
- 교체 규칙·시각·운영 지침은 [Home.md](Home.md) HM-11 "주간 교체"가 정본이다. 함수 구현은 **별도 레포(lessismore 웹) `functions/`의 `rotateFeedContent`** 이다.

대기열 필드 (`spot_intro` 문서에 더한다 — 셋 다 옵셔널, 앱은 읽지 않는다):

| 필드 | 타입 | 비고 |
| --- | --- | --- |
| `rotationState` | string? | string enum `FeedRotationState`: `queued`(발행 대기) / `live`(함수가 발행함) / `retired`(함수가 내림). **값이 없으면 수동 관리 문서**(CMS·기존 스크립트가 쓴 것)다 |
| `queueOrder` | number? | 대기열 순서 — **작은 값이 먼저 발행**된다. `queued`일 때만 의미가 있다. 사이에 끼워 넣을 수 있게 10 간격(10, 20, 30…)으로 매긴다. 같은 값이면 문서 ID 오름차순 |
| `retiredAt` | string? | ISO 8601 — 함수가 내린 시각. 감사·재발행 판단용 |

- **`scheduledFor`(발행 예정일)는 두지 않는다.** 순서는 `queueOrder`가, 시각은 주간 주기가 정하므로 날짜를 문서마다 박으면 두 값이 어긋날 자리만 생긴다(대기열이 비거나 함수가 한 주 멈추면 예정일이 전부 틀어진다). "몇째 주에 나갈지"는 대기열 순서 × 주 2개로 계산해 검토표에 적는다.
- **대기 문서(`queued`)에는 `publishedAt`을 쓰지 않는다.** Firestore `orderBy`는 정렬 필드가 없는 문서를 결과에서 빼므로, 대기열이 아무리 길어도 앱 조회의 `limit(50)` 창을 차지하지 않는다. 함수가 발행할 때 처음 쓴다. → 위 기본 표의 `publishedAt`은 "발행된 적 있는 문서에만 있다"로 읽는다.
- **`publishedAt`은 계속 ISO 8601 string이다** — 함수도 Firestore timestamp가 아니라 `new Date().toISOString()` 문자열을 쓴다. 타입이 섞이면 Firestore 정렬이 타입 순서(timestamp < string)로 갈라져 최신순이 깨진다.
- **같은 회차에 발행하는 두 건**은 `publishedAt`을 1초 간격으로 쓴다 — `queueOrder`가 작은 쪽이 더 최신(=캐러셀 앞)이다.
- **내림 대상은 `rotationState`와 무관하게 발행 중인 모든 `spot_intro`** 다. 기존 수동 발행분(2026-08-17 3건)도 최신 5개 밖으로 밀리면 함수가 `published: false` + `rotationState: 'retired'`로 내린다 — 상한 5를 수동·자동 구분 없이 지키기 위해서다. `gear_intro`(`[폐기]`)는 건드리지 않는다.
- 내린 문서는 지우지 않는다(`publishedAt` 유지). 다시 내보내려면 `rotationState: 'queued'` + 새 `queueOrder`를 주고 `published: false`인 채로 두면 된다 — 함수가 발행할 때 `publishedAt`을 새로 쓴다.

**`config/feedRotation`** (함수 전용 — admin SDK만 쓴다, 앱은 읽지 않는다):

| 필드 | 타입 | 비고 |
| --- | --- | --- |
| `lastRunWeekId` | string | 마지막으로 **처리 완료한** 회차의 ISO 주 ID(KST 기준, 예 `2026-W42`). **멱등 가드** — 같은 주에 재시도·중복 실행이 와도 다시 발행하지 않는다 |
| `lastRunAt` | string | ISO 8601 — 마지막 처리 시각 |
| `lastPublishedIds` / `lastRetiredIds` | string[] | 마지막 회차에 발행·내린 문서 ID |
| `queueRemaining` | number | 마지막 회차 처리 후 남은 대기 건수 — 보충 시점 판단용(HM-11) |

**`feed-rotation-runs/{weekId}`** (함수 전용 실행 기록, 회차당 한 문서): `weekId`·`ranAt`·`status`(`published` / `queue_empty`)·`publishedIds`·`retiredIds`·`queueRemaining`. 대기열이 비어 아무것도 하지 않은 회차도 `queue_empty`로 남긴다.

- **함수 조회는 단일 필드 equality만 쓴다** — 대기열은 `where('rotationState','==','queued')`, 발행분은 `where('published','==',true)`로 받고 `type` 필터·`queueOrder`/`publishedAt` 정렬은 코드에서 한다. 대상이 수십 건 규모라 복합 색인을 만들 이유가 없다(앱 조회가 복합 색인을 피한 것과 같은 판단).
- 가드·발행·내림·실행 기록은 **한 트랜잭션**에서 쓴다 — 중간에 실패하면 전부 롤백되어 재시도가 처음부터 다시 판단한다. 대기열이 비어도 가드는 기록한다(그 주는 처리 완료로 본다 — 같은 주 안에서 운영자가 대기열을 채워도 즉시 발행되지 않고 다음 회차에 나간다).
- **보안 규칙**: 두 경로 모두 클라이언트 읽기·쓰기를 거부한다. 함수는 admin SDK라 규칙을 거치지 않는다. 규칙 파일 끝의 전면 개방 절이 남아 있어 "기본 거부"가 저절로 되지 않으므로 명시적으로 뺀다 — `feed-rotation-runs`는 잠금 컬렉션 목록에, `config/feedRotation`은 개방 절의 문서 단위 예외로 둔다(`config`의 다른 문서는 기존대로 열려 있다). 2026-10-08 배포.
- **대기열 적재**는 웹 레포 `scripts/queue-feed-content.mjs`가 한다(DRY-RUN 기본, `--apply`로 쓰기, 쓰기 전 `feed-content` 전체 백업). 적재 문서는 `published: false`, `rotationState: 'queued'`, `queueOrder`, `type`·`title`·`summary`·`relatedSpotId`를 갖고 **`publishedAt`·사진 필드는 비운다**(사진 없는 카드가 정상 상태 — HM-11). 문서 ID는 `rot-{relatedSpotId}`로 고정해 재실행해도 중복 생성되지 않고(이미 있으면 덮어쓰지 않는다), 이미 `feed-content`에 있는 박지·비활성 `camp-spot`은 건너뛴다.

### DM-28 커뮤니티 `[제안]`

[Community.md](Community.md)의 공개 UGC 계약이다. 게시글·사진·댓글은 등록 성공 즉시 `published` 상태로
일반 사용자에게 공개한다. 단, 답글 연결을 보존하는 삭제 댓글은 `authorName`·본문을 제거한 `deleted` 자리표시만
공개할 수 있다(`authorId`는 경로 정리·감사를 위해 유지). 작성자는 자기 콘텐츠를 만들고 수정·삭제할 수 있지만 `hidden` 상태는 운영자만 쓸 수 있다.

#### `community-posts/{postId}`

| 필드 | 타입 | 비고 |
| --- | --- | --- |
| `type` | string | string enum `CommunityPostType`. **새 글은 항상 `post`**(2026-09-05 첨부 모델). 레거시 값 `bag_review`/`poll`은 읽기 호환만 하며 필터·표시에 쓰지 않는다 |
| `hasBagSnapshot` | boolean | 패킹 첨부 여부. `bagSnapshot` 존재와 항상 일치(규칙 검증). 필터 인덱스용 |
| `hasPoll` | boolean | 투표 첨부 여부. `poll` 존재와 항상 일치(규칙 검증). 필터 인덱스용 |
| ~~`isTripRecord`~~ / ~~`recordBagId`~~ | — | 여행 기록(CM-16)용으로 2026-10-10 추가했다가 같은 날 폐기. 규칙에서 다시 제거했고 콘솔의 복합 인덱스 3개(isTripRecord…·authorId+recordBagId)는 남아 있어도 무해 — 정리 가능 |
| `status` | string | string enum `CommunityContentStatus`: `published` / `hidden` / `deleted` |
| `authorId` | string | Firebase Auth uid. 익명 게시 없음 |
| `authorName` | string | 작성 시점 닉네임 스냅샷 |
| `title` | string | trim 후 2~80자 |
| `body` | string | 첨부가 없으면 trim 후 5~5,000자(2026-09-05), 패킹 또는 투표가 첨부되면 빈 값 허용·최대 5,000자 |
| `images` | array | 공개 사진 0~4장, 배열 순서가 표시 순서이며 첫 항목이 대표 사진 |
| `images[].id` | string | 게시글 안에서 고유한 이미지 ID. Storage 파일명과 연결 |
| `images[].url` | string | 커뮤니티 Storage 다운로드 URL. 개인 장비 `imageUrl` 사용 금지 |
| `images[].storagePath` | string | 삭제·소유권 검증용 객체 경로 |
| `images[].width` / `images[].height` | number | 정규화된 JPEG 픽셀 크기 |
| `bagSnapshot` | map? | `hasBagSnapshot == true`일 때 필수, false면 없음. 아래 스키마 |
| `poll` | map? | `hasPoll == true`일 때 필수, false면 없음. 아래 스키마 |
| `likeCount` | number | 좋아요 수 비정규화 캐시, 기본 0 |
| `commentCount` | number | 삭제 자리 제외 댓글·답글 수 비정규화 캐시, 기본 0 |
| `createdAt` | timestamp | 서버 작성 시각, 피드 정렬 기준 |
| `updatedAt` | timestamp | 마지막 내용 수정 시각 |

커뮤니티 피드 복합 인덱스는 아래 쿼리를 지원한다.

- `community-posts (status asc, likeCount desc, createdAt desc)`
- `community-posts (status asc, hasBagSnapshot asc, createdAt desc)` / `(status asc, hasBagSnapshot asc, likeCount desc, createdAt desc)` — 패킹 필터(2026-09-05)
- `community-posts (status asc, hasPoll asc, createdAt desc)` / `(status asc, hasPoll asc, likeCount desc, createdAt desc)` — 투표 필터(2026-09-05)
- ~~`(status, type, …)`~~ 유형 인덱스 2개는 첨부 모델 전환으로 폐기(레거시 데이터 마이그레이션 후 삭제)
- `community-posts (authorId asc, status asc, createdAt desc)` — 내가 쓴 글 목록([Community.md](Community.md) CM-13, 2026-09-04)

게시글의 `updatedAt`은 게시글 내용 수정 시각이며 댓글 생성·수정·삭제로 갱신하지 않는다. 댓글 자체의 `updatedAt`만 댓글 수정·소프트 삭제 때 갱신한다.

클라이언트 게시글 수정에서 `poll.expiresAt`를 `null`로 전달하면 `poll` 맵 교체 시 해당 필드가 사라지고, 날짜를 전달하면 새 마감 시각으로 저장한다. 필드를 전달하지 않으면 기존 마감 시각을 유지한다.

**배낭 스냅샷 `bagSnapshot`**

| 필드 | 타입 | 비고 |
| --- | --- | --- |
| `name` | string | 작성 시점 배낭 이름 |
| `startDate` / `endDate` | string? | `YYYY-MM-DD`. 날짜 없는 배낭이면 생략 |
| `destinationName` | string? | 공개 가능한 표시 이름만. 좌표·상세 주소 없음 |
| `campSpotId` | string? | 여행지가 등록 박지일 때만 저장하는 공개 카탈로그(`/camp-spot/{id}`) 참조. 자유 위치에는 저장하지 않음 |
| `weather` | map? | 날씨 캐시가 있을 때 여행 기간 내 일자만 복사한 텍스트 스냅샷. 좌표·`fetchedAt`·`source`·강수·풍속은 포함하지 않음 |
| `weather.locationName` | string? | 날씨 조회 당시 공개 가능한 표시 이름 |
| `weather.days` | array | 여행 기간 내 일별 날씨 스냅샷 |
| `weather.days[].date` | string | `YYYY-MM-DD` |
| `weather.days[].code` | number | WMO weather code |
| `weather.days[].tempMax` / `weather.days[].tempMin` | number | 최고/최저기온(℃) |
| `totalWeight` | number | 장비 총 무게(g) |
| `itemCount` | number | 스냅샷 장비 수 |
| `gears` | array | 아래 공개 텍스트 장비 스냅샷. 사용자 장비 문서 ID·사진 없음 |
| `gears[].gearId` | string? | **카탈로그 장비(`/gear/{gearId}`)일 때만** 그 공개 카탈로그 ID(2026-09-05, CM-4 장비 상세 이동용). 사용자 정의 장비(`isCustom`)는 키를 넣지 않는다 — `users/{uid}/gears` 문서 ID는 절대 저장하지 않는다 |
| `gears[].company` | string | `companyKorean || company` 표시값 |
| `gears[].name` | string | `nameKorean || name` 표시값 |
| `gears[].weight` | number | 한 개 무게(g) |
| `gears[].quantity` | number? | 수량. 2 이상일 때만 넣는다. `totalWeight`는 수량을 곱한 값이다 ([GearQuantity.md](GearQuantity.md) GQ-7) |
| `gears[].category` | string | DM-4 카테고리 키 |

- `bagSnapshot`에는 원본 `bagId`, 사용자 정의 장비 ID, 좌표, 경로, 건강 활동, 메모,
  `users/{uid}/gears/{id}.imageUrl`을 넣지 않는다.
- 원본 배낭과 동기화하지 않는다. 게시글 수정에서 배낭을 다시 선택했을 때만 맵 전체를 교체한다.
- `weather.days`는 등록 시점 `bag.weather.daily`에서 `startDate`~`endDate` 범위로 필터한 값만 복사한다. `bag.weather`가 없거나 기간 내 일자가 없으면 `weather` 필드를 생략한다.

**투표 `poll`**

| 필드 | 타입 | 비고 |
| --- | --- | --- |
| `options` | array | 2~4개, 배열 순서가 표시 순서 |
| `options[].id` | string | 게시글 안에서 고유한 선택지 ID |
| `options[].text` | string | trim 후 1~60자, 같은 투표 안에서 중복 금지 |
| `options[].voteCount` | number | 선택지 득표 수 비정규화 캐시, 기본 0 |
| `totalVoteCount` | number | 전체 **참여자 수**(투표 문서 수) 비정규화 캐시, 기본 0. 복수 선택 투표에서는 선택지 `voteCount` 합보다 작을 수 있다 |
| `allowMultiple` | boolean | 복수 선택 허용(2026-09-05, CM-5). 기본 `false`. 첫 표 이후 잠금. 레거시 문서에 없으면 `false`로 읽는다 |
| `expiresAt` | timestamp? | 없으면 무기한, 있으면 이 시각 이후 투표 생성 금지 |

- 첫 투표 문서가 생긴 뒤에는 `poll.options`, `poll.expiresAt`과 투표 첨부 제거(`hasPoll`)를 클라이언트가 바꿀 수 없다. 제목·본문·사진·패킹 첨부는 계속 수정할 수 있다(2026-09-05, CM-5).
- 비율은 저장하지 않고 `option.voteCount / totalVoteCount`로 계산한다(복수 선택은 합이 100%를 넘을 수 있다).

#### `community-posts/{postId}/comments/{commentId}`

댓글과 답글을 같은 서브컬렉션에 평평하게 저장한다. `parentId`가 없으면 최상위 댓글, 있으면 답글이다.
답글의 `parentId`는 반드시 같은 게시글의 최상위 댓글을 가리켜 깊이를 한 단계로 제한한다.

| 필드 | 타입 | 비고 |
| --- | --- | --- |
| `status` | string | `CommunityContentStatus`. 공개 목록은 `published`와 개인정보가 제거된 `deleted` 자리표시 |
| `authorId` | string | 작성자 uid |
| `authorName` | string | 작성 시점 닉네임 스냅샷 |
| `body` | string | trim 후 1~1,000자 |
| `parentId` | string? | 최상위 댓글이면 없음, 답글이면 최상위 댓글 ID |
| `mentionedUserId` / `mentionedUserName` | string? | 답글 대상. 답글에 다시 답할 때도 `parentId`는 최상위 유지 |
| `deletedReason` | string? | `deleted` 자리표시의 사유 — string enum `CommunityCommentDeletedReason`: `author`(작성자 삭제, 표시 `삭제된 댓글입니다`) / `withdrawal`(회원 탈퇴, 표시 `탈퇴한 사용자의 댓글입니다` — CM-12) / `operator`(운영 처리). `published`·`hidden`에는 없음 |
| `createdAt` | timestamp | 서버 작성 시각 |
| `updatedAt` | timestamp | 마지막 수정 시각 |

#### 좋아요·투표·신고

| 경로 | 필드 | 규칙 |
| --- | --- | --- |
| `community-post-likes/{userId}_{postId}` | `userId`, `postId`, `createdAt` | 문서 존재가 좋아요 상태. 생성·삭제와 게시글 `likeCount`를 원자적으로 갱신 |
| `community-poll-votes/{postId}_{userId}` | `postId`, `userId`, `optionIds` (string[], 1개 이상; 단일 선택 투표는 항상 1개), `createdAt`, `updatedAt?` | 결정적 문서 ID로 계정당 한 문서. 생성 또는 `optionIds` 변경(update)과 선택지 카운트를 같은 트랜잭션에서 원자적으로 갱신하고, 삭제는 금지한다. **2026-09-05 `optionId`(string) → `optionIds`(배열)로 교체** — 기존 문서는 마이그레이션(`scripts/migrate-community-poll-votes.mjs`)으로 배열화한다. 변경 시 이전 선택지 `voteCount -1`·새 선택지 `+1`, `totalVoteCount`는 불변이다. `updatedAt`은 변경 시각(선택)이다. |
| `community-reports/{reportId}` | `reporterId`, `targetType`, `targetPostId`, `targetCommentId?`, `targetAuthorId`, `reason`, `detail?`, `status`, `createdAt`, `resolvedAt?`, `resolvedBy?` | `targetType`: `post` / `comment` / `gear_comment` / `camp_review` / `user` / `trip`(공개 배낭, TX-5) / `trip_comment`(공개 배낭 질문·댓글, TX-13); `reason`: `spam` / `harassment` / `sexual_violence` / `copyright` / `privacy` / `other` / `blocked`(`user` 전용, CM-17); `status`: `open` / `reviewing` / `actioned` / `dismissed`. 같은 `(reporterId, targetType, targetId)` 중복 생성 금지 |

신고 문서 ID는 결정적으로 `{reporterId}_{targetType}_{targetId}`를 사용한다. 대상별 `targetId`·필드(2026-10-16): `post`는 게시글 id. `comment`·`gear_comment`는 댓글 id(Firestore 자동 생성 ID라 장비가 달라도 겹치지 않는다) — `gear_comment`는 `targetPostId`=장비 id·`targetCommentId`=댓글 id. `camp_review`는 `targetId`=`{박지 id}_{작성자 uid}`(후기 문서 id가 작성자 uid라 uid만 쓰면 같은 사람의 다른 박지 후기 신고가 중복으로 묻힌다)이고 `targetPostId`=박지 id·`targetCommentId`=작성자 uid. `user`는 `targetId`=차단 uid이고 `targetPostId`·`targetCommentId`에 차단한 자리(게시글·장비·박지 id와 댓글 id, 없으면 생략)를 남긴다 — 해제 후 같은 사람을 다시 차단해 결정적 ID 문서가 이미 있으면 `{reporterId}_user_{uid}_{epoch ms}`로 새 문서를 만들어 운영자에게 다시 알린다. `trip`(2026-12-16, [TripExchange.md](TripExchange.md) TX-5)은 `targetId`=`targetPostId`=배낭 id(`public-trips/{bagId}`), `targetAuthorId`=소유자 uid다. `trip_comment`([TripExchange.md](TripExchange.md) TX-13)는 `targetId`=댓글 id, `targetPostId`=배낭 id, `targetCommentId`=댓글 id다. `targetAuthorId`는 모두 대상 작성자 uid다(없으면 빈 문자열).

#### 조회·보안·인덱스

- **게시글 읽기**: `published`는 미인증 포함 공개 읽기. `hidden`·`deleted`는 일반 목록에서 읽지 않는다.
- **게시글 쓰기**: 인증 사용자가 자기 `authorId`·현재 닉네임으로 `published` 문서를 생성하고 본인 내용만
  수정·삭제할 수 있다. 작성자·카운트는 임의 변경할 수 없고 `hidden` 상태 변경은 운영자만 가능하다.
- **댓글 읽기/쓰기**: 부모 게시글이 `published`일 때 `published` 댓글과 개인정보가 제거된 `deleted`
  자리표시를 읽는다. 인증 사용자는 본인 `authorId`·현재 닉네임으로 `published` 댓글을 생성하고 본인 내용만
  수정(`body`·`updatedAt`)할 수 있다. 삭제는 항상 소프트 삭제(`deletedReason: author`)이며, 답글 없는 자리표시는 화면에서 숨기고 물리 제거는 서버 스케줄에 위임한다. `hidden` 상태 변경은 운영자만 가능하다.
- **신고**: 신고자는 생성과 자기 신고 조회만 가능하다. 전체 목록·상태 변경은 운영자만 가능하다.
- 필요한 복합 인덱스: 게시글 `(status, createdAt desc)`, `(status, likeCount desc, createdAt desc)`, `(status, hasBagSnapshot, createdAt desc)`, `(status, hasBagSnapshot, likeCount desc, createdAt desc)`, `(status, hasPoll, createdAt desc)`, `(status, hasPoll, likeCount desc, createdAt desc)`, `(authorId, status, createdAt desc)` (2026-09-05 첨부 모델 기준)
  댓글 `(status, createdAt asc)`, 신고 `(status, createdAt asc)`. 실제 콘솔 생성 링크가 나오면 배포 목록에 기록한다.
  서버 탈퇴 정리(CM-12)를 위해 **컬렉션 그룹 `comments`의 `authorId` 인덱스**도 필요하다.
- **서버 정리 작업의 위치(2026-09-02 사용자 결정)**: 게시글 삭제·운영 숨김 연쇄 정리, 회원 탈퇴 정리, 고아 사진 정리는
  별도 레포 `lessismore`의 `functions/`(Firebase Cloud Functions, 프로젝트 `lessismore-7e070`, 리전 `asia-northeast3`)에 둔다 —
  `onCommunityPostStatusChanged`(status → deleted/hidden 시 댓글·좋아요·투표·Storage 사진 정리 + 툼스톤), `onCommunityCommentHidden`(운영 숨김 댓글 카운트 보정), `onCommunityUserDeleted`(Auth 삭제 트리거),
  `cleanupOrphanCommunityImages`(일 1회 스케줄), `pruneCommunityCommentPlaceholders`(일 1회 스케줄, 답글 없는 `deleted` 자리표시 물리 삭제). 클라이언트는 소프트 삭제(`status: deleted`)만 하고 물리 정리를 기다리지 않는다.
- **서버 전용 필드**(Functions만 쓰고 클라이언트는 읽기만·쓰기 금지): 게시글 `hiddenCleanedAt`(운영 숨김 사진 정리 완료)·`deletedCleanedAt`(삭제 연쇄 정리 완료 — 각각 멱등 가드; `hidden`이던 글이 `deleted`가 되면 두 번째 정리가 따로 돈다), 댓글 `hiddenCountAdjustedAt`(운영 숨김 카운트 보정 완료), 댓글 `withdrawalProcessedAt`(탈퇴 정리 완료). `deleted` 툼스톤은 경로 정리·감사를 위해 `authorId`와 `createdAt`을 유지하고 `title`·`body`·`authorName`을 빈 값으로, `images`를 `[]`로, `bagSnapshot`·`poll`을 제거해 개인정보·콘텐츠를 남기지 않는다. 탈퇴자 멘션의 `mentionedUserName`은 서버가 빈 값으로 정리한다. `community-reports.reporterId`는 운영 기록을 위해 보존한다. `hidden` 게시글·댓글의 카운트 드리프트는 알려진 한계이며 서버 보정 작업에서 다룬다.
- Storage 공개·쓰기 계약은 DM-9를 따른다. 객체 목록 조회는 허용하지 않는다.
- 회원 탈퇴·게시글 삭제의 연쇄 정리는 [Community.md](Community.md) CM-9·CM-12를 따른다. 탈퇴자 투표 정리(`onCommunityUserDeleted`)는 투표 문서 `optionIds` 배열의 각 선택지 `voteCount -1`, `totalVoteCount -1`(참여자 1명분)로 보정하며 레거시 `optionId` 문자열도 원소 하나로 읽는다(2026-09-10 — 서버가 `optionId`만 읽어 배열 문서의 카운터가 빠지지 않던 불일치 수정).

### DM-29 그룹 `[제안]`

그룹은 **여행 1건**이며([Group.md](Group.md) GRP-2), 앱에서 처음으로 **특정 사용자 집합에게만 보이는 데이터**를 도입한다. 기존 가시성은 `공개`(커뮤니티·박지 카탈로그), `본인만`(`users/*`), `링크를 아는 사람 전부`(`bag.shared`) 세 가지뿐이었다.

#### `groups/{groupId}`

| 필드 | 타입 | 비고 |
| --- | --- | --- |
| `name` | string | trim 후 2~40자 |
| `startDate` / `endDate` | string | `YYYY-MM-DD`. 시작 ≤ 종료, 최대 30일 |
| `ownerId` | string | 방장 uid. 변경 불가(위임 없음) |
| `memberIds` | string[] | **보안 규칙의 멤버십 판정 소스**. 최대 20. `members` 하위 문서와 항상 일치 |
| `memberCount` | number | `memberIds.size()`와 일치하는 캐시 |
| `campSpotId` | string? | 등록 박지(DM-17) 참조. 자유 위치는 키 없음 |
| `destinationName` | string? | 여행지 표시 이름. **자유 위치의 좌표는 저장하지 않는다** |
| `meetingNote` | string? | 집합 안내 한 줄, 최대 200자. 좌표를 갖지 않는다 |
| `inviteEnabled` | boolean | 초대 링크 잠금. 기본 `true` |
| `pointCount` / `routeCount` | number | 하위 문서 수 캐시, 기본 0 |
| `createdAt` / `updatedAt` | timestamp | 서버 시각 |

- **`groupId` 자체가 초대 비밀이다.** Firestore 자동 생성 20자 ID를 쓰고 별도 토큰을 두지 않는다(GRP-3). 문서 읽기는 인증 사용자면 허용하되, 하위 컬렉션은 멤버만 읽는다 — 초대 화면에서 이름·기간·멤버 수를 보여주려면 비멤버도 그룹 문서를 읽어야 한다.
- 참여는 `memberIds`에 **자기 uid 하나만** 추가하는 update로 처리한다. 규칙이 `affectedKeys`를 `memberIds`·`memberCount`·`updatedAt`으로 제한하고, 추가 원소가 `request.auth.uid`인지, 크기가 정확히 1 늘었는지, 상한 20을 넘지 않는지 검증한다. Cloud Function 없이 규칙만으로 성립한다.

#### `groups/{groupId}/members/{uid}`

| 필드 | 타입 | 비고 |
| --- | --- | --- |
| `uid` | string | 문서 ID와 동일. 계정당 한 문서가 구조적으로 보장된다 |
| `nickname` | string | 참여 시점 닉네임 스냅샷. 닉네임은 유니크하지 않다(DM-2) |
| `role` | string | string enum `GroupMemberRole`: `owner` / `member` |
| `bagId` | string? | 연결한 배낭. 해제하면 키 제거 |
| `joinedAt` | timestamp | 참여 시각 |

#### `groups/{groupId}/bags/{uid}` — 멤버 배낭 공개 스냅샷

문서 ID가 uid라 멤버당 하나로 고정된다. 스키마는 **DM-28 `bagSnapshot`과 같은 계약**을 쓴다.

| 필드 | 타입 | 비고 |
| --- | --- | --- |
| `bagId` | string | 원본 배낭 ID. 그룹원은 이 ID로 `bag/{bagId}`를 읽지 않는다 |
| `name` | string | 배낭 이름 |
| `startDate` / `endDate` | string? | `YYYY-MM-DD` |
| `destinationName` | string? | 여행지 표시 이름 |
| `totalWeight` | number | g |
| `itemCount` | number | 장비 수 |
| `gears` | array | `{ gearId?, company, name, weight, category, quantity? }` — DM-28과 동일 |
| `syncedAt` | timestamp | 마지막 동기화 시각. 화면에 노출해 신선도를 알린다 |

- **담지 않는 것: 메모, 정확한 좌표, 이동 경로, 건강·활동 기록(DM-22), 개인 장비 `imageUrl`, 사용자 정의 장비 문서 ID.** DM-28의 제외 목록과 같다.
- **원본을 따라간다.** 커뮤니티 스냅샷은 불변 복사본이지만 그룹 스냅샷은 배낭이 바뀌면 다시 쓴다(GRP-5). 갱신은 클라이언트가 쓰기 시점에 수행하며 실시간 구독이 아니다.
- `bag` 문서에 그룹원 읽기 권한을 주지 않는 이유는 배낭이 메모·좌표·건강 기록을 함께 담기 때문이다. 공개 범위를 **데이터 모양으로 고정**해 규칙을 그룹 컬렉션 안에서 닫는다.
- 빌더는 `CommunityBagSnapshotBuilder`를 재사용하거나 같은 계약의 그룹 전용 빌더를 둔다. 제외 목록이 두 곳으로 갈라지지 않게 한 곳에서 파생한다.

#### `groups/{groupId}/points/{pointId}` — 지도 포인트

| 필드 | 타입 | 비고 |
| --- | --- | --- |
| `type` | string | string enum `PointType` (2026-10-10 `components/point/`·`model/point/`로 공용화 — BD-14): `water` / `shelter` / `caution` / `note` |
| `latitude` / `longitude` | number | WGS84 |
| `title` | string | 1~40자 |
| `description` | string? | 최대 200자 |
| `authorId` / `authorName` | string | 작성자 uid와 닉네임 스냅샷 |
| `createdAt` / `updatedAt` | timestamp | 서버 시각 |

- 그룹당 50개 상한. 좌표는 **그룹 안에서만** 보이며 공개 박지 카탈로그(`camp-spot`)에 기여하지 않는다(DM-17은 운영자 큐레이션 전용).

#### `groups/{groupId}/routes/{routeId}` — 코스(GPX)

| 필드 | 타입 | 비고 |
| --- | --- | --- |
| `name` | string | 파일명 또는 `<trk><name>`, 최대 40자 |
| `storagePath` | string | `groups/{groupId}/routes/{routeId}.gpx` |
| `sourceBagId` / `sourceBagRouteId` | string? | 배낭 코스를 `그룹에 올리기`로 복사했을 때의 원본(DM-30) 참조. 배낭 코스 화면이 **같은 코스를 두 번 보여 주지 않으려고** 쓴다([BagDetail.md](BagDetail.md) BD-11 중복 접기, 2026-10-13 `[제안]`). GPX를 직접 올린 그룹 코스엔 없다 |
| `fileSize` | number | 바이트, 5MB 이하 |
| `distance` | number | m |
| `elevationGain` | number? | m |
| `elevationLoss` | number? | m, 하강 합. 코스를 뒤집어 볼 때의 상승 값이다(GRP-8). **옵셔널** — 2026-09-23 이전 코스엔 없다 |
| `pointCount` | number | 원본 트랙포인트 수 |
| `bounds` | map | `{ minLat, maxLat, minLng, maxLng }` |
| `simplified` | array | 지도 렌더용 축약 좌표 `{ lat, lng, ele? }`, **2~500점**. 최소 2점은 규칙과 클라이언트 검증이 함께 강제한다 — 점이 하나뿐인 GPX는 선이 되지 않아 `코스를 읽지 못했어요`로 거절한다. `ele`(m)는 고도 그래프가 쓰며 GPX에 고도가 없으면 키를 생략한다. 규칙은 리스트 길이만 보므로 원소 키가 늘어도 계약이 깨지지 않는다 |
| `source` / `drawnPoints` / `updatedAt` | string? / array? / timestamp? | 배낭 코스(DM-30)와 같다 — 그린 코스 표시·찍은 점·수정 시각(RouteDraw RD-7, 2026-10-14) |
| `authorId` / `authorName` | string | 올린 사람 |
| `createdAt` | timestamp | 서버 시각 |

- **원본 트랙포인트 전체를 Firestore에 넣지 않는다.** 1MB 문서 한도와 렌더 성능 때문이며, 원본은 Storage 파일로만 보관한다.
- 그룹당 5개 상한.
- [HealthActivity.md](HealthActivity.md) HA-5가 금지하는 것은 **기기 건강 허브에서 읽은 개인 이동 기록**의 서버 저장이다. 그룹 코스는 사용자가 일행에게 보여주려고 올리는 계획 경로이므로 별개다. 건강 기록 경로를 그룹 코스로 옮기는 경로는 두지 않는다.

### DM-30 배낭 코스 `bag/{bagId}/routes/{routeId}` `[제안]`

배낭에 붙이는 계획 경로(GPX). 그룹 코스(DM-29 `groups/{groupId}/routes`)와 **필드 구조가 같고 사는 곳만 다르다** — 같은 파서·같은 그래프·같은 목록 행을 쓴다.

| 필드 | 타입 | 비고 |
| --- | --- | --- |
| `name` | string | 1~40자. 파일명 또는 `<trk><name>`에서 오며 초과분은 자른다 |
| `storagePath` | string | `bags/{bagId}/routes/{routeId}.gpx` |
| `fileSize` | number | 바이트, 5MB 이하 |
| `distance` | number | m |
| `elevationGain` | number? | m. GPX에 고도가 없으면 키 생략 |
| `elevationLoss` | number? | m, 하강 합. 코스를 뒤집어 볼 때의 상승 값이다(GRP-8). GPX에 고도가 없으면 키 생략. **옵셔널** — 2026-09-23 이전 코스엔 없다 |
| `pointCount` | number | 원본 트랙포인트 수 |
| `bounds` | object | `{ minLat, maxLat, minLng, maxLng }` |
| `simplified` | array | `{ lat, lng, ele? }`, 2~500점 |
| `source` | string? | `'drawn'` = 지도에서 그린 코스(RouteDraw RD-1·RD-7, 2026-10-14). 없으면 GPX 가져오기 |
| `drawnPoints` | array? | 그린 코스의 찍은 점 `{ lat, lng }`, 2~100개 — 수정(RD-7)에서 다시 연다. `source == 'drawn'`일 때만 |
| `updatedAt` | timestamp? | 그린 코스를 수정했을 때(RD-7) |
| `createdAt` | timestamp | |

- 배낭당 **5개**, 파일 **5MB** — 그룹과 같은 상한이다. 수치를 갈라 두면 사용자가 둘을 다르게 기억해야 한다.
- `authorId`·`authorName`은 **두지 않는다.** 배낭 코스는 소유자 한 사람의 것이라 작성자를 적을 이유가 없다(그룹 코스는 여럿이 올리므로 필요하다).

#### 접근 범위 — 이 컬렉션의 가장 중요한 계약

**`bag/{bagId}` 문서는 `shared == true`면 비로그인 공개 문서다**([BagDetail.md](BagDetail.md) BD-7). 그런데 GPX는 그 사람이 언제 어디를 지날지를 미터 단위로 담는다.

- `bag/{bagId}/routes`는 **소유자(`bag.userId`)만 읽고 쓴다.** 배낭 공유·박지 후기 첨부·커뮤니티 패킹 스냅샷 어디로도 따라가지 않는다.
- 현재 배포 규칙은 `bag`이 전면 개방 절에 걸려 있다. `users`와 같은 방식으로 **`bag`을 개방에서 뺀 뒤 문서 자체는 다시 열고 하위 `routes`만 닫는다**(병합 방법은 `docs/firebase/README.md`).
- Storage `bags/{bagId}/routes/`도 같다. 소유자 판정은 `firestore.get(/databases/(default)/documents/bag/$(bagId)).data.userId`로 한다.
- 배낭 스냅샷(DM-28·DM-29)의 제외 목록에 **코스를 명시적으로 더한다.** 스냅샷 빌더가 `bag` 문서만 읽고 하위 컬렉션을 읽지 않으므로 구조적으로도 새지 않지만, 계약은 적어 둔다.

#### 생명주기

- **배낭 복사(BAG-4·BD-8) 시 코스를 복사하지 않는다.** 패킹 기록을 복사하지 않는 것과 같은 이유이고, Storage 파일까지 복제하면 사용자가 인지하지 못한 채 용량이 는다.
- **배낭 삭제 시** 하위 `routes` 문서와 Storage 파일을 서버가 정리한다(`onBagDeleted` 트리거). 클라이언트는 배낭 문서만 지운다.
- 코스를 그룹에 올리면 `groups/{gid}/routes`로 **복사된다**(GRP-8). 원본을 지워도 그룹 코스는 남는다.

#### `groupInvites/{groupId}` — 초대 공개 요약 (서버가 유지한다)

초대 링크를 연 웹 랜딩이 읽는 **유일한 공개 문서**다. 그룹 문서는 로그인한 사용자만 읽을 수 있고 웹 랜딩은 비인증이므로, 초대 화면에 필요한 값만 따로 복제한다.

| 필드 | 타입 | 비고 |
| --- | --- | --- |
| `name` | string | 그룹 이름 |
| `startDate` / `endDate` | string | `YYYY-MM-DD` |
| `destinationName` | string? | 여행지 표시 이름 |
| `memberCount` | number | 정원 안내용 |
| `inviteEnabled` | boolean | 잠금 안내용 |
| `updatedAt` | timestamp | 미러 갱신 시각 |

- **여기에 담지 않는 것: `meetingNote`, `memberIds`, `ownerId`, `campSpotId`, `pointCount`, `routeCount`.** 집합 메모는 여러 사람이 실제로 언제 어디서 모이는지를 담고, 링크는 전달될 수 있다 — 초대 단계에서 보여줄 이유가 없는데 노출 범위만 가장 넓다. 초대 화면에 필요한 값만 복제한다는 것이 이 컬렉션의 규칙이다.
- **클라이언트는 이 컬렉션에 쓰지 못한다.** `groups/{groupId}` 쓰기 트리거가 미러를 만들고 갱신하며, 그룹 문서가 지워지면 함께 지운다. 클라이언트 쓰기를 열면 잠금·정원 표시를 위조할 수 있고, 무엇보다 미러가 원본과 갈라진다.
- 읽기는 **비인증 허용**이다. `groupId` 자체가 초대 비밀이라는 전제는 그룹 문서와 같다.
- 미러는 결과적 일관성이다 — 그룹을 만든 직후 아주 잠깐 문서가 없을 수 있다. 웹 랜딩은 그 경우 그룹 정보 없이 `앱에서 열기`만 있는 축소 형태로 떨어진다(GRP-3).

#### `users/{uid}/groups/{groupId}` — 역인덱스

| 필드 | 타입 | 비고 |
| --- | --- | --- |
| `name` / `startDate` / `endDate` | string | 목록 표시용 스냅샷 |
| `role` | string | `owner` / `member` |
| `joinedAt` | timestamp | 참여 시각 |
| `ownerId` | string | 방장 표시·권한 판정 |
| `memberCount` | number | 목록 행의 `멤버 N명` |
| `campSpotId` | string? | 박지 연결 여부 |
| `destinationName` | string? | 목록 행의 여행지 |
| `hasBag` | boolean | 내 배낭 연결 여부 |
| `bagId` | string? | 연결한 배낭 ID. 배낭이 바뀌었을 때 **어느 그룹 스냅샷을 다시 써야 하는지**를 그룹 문서를 읽지 않고 알기 위한 값이다(GRP-5 갱신 시점 ①②) |

- `groups`를 `array-contains memberIds` 로 직접 쿼리할 수도 있지만, 본인 문서 하위를 읽는 편이 규칙이 단순하고 목록 조회에 그룹 문서 읽기가 필요 없다. 그룹 이름·기간이 바뀌면 방장 쓰기 시점에 멤버 전원의 역인덱스를 갱신해야 하므로 **서버 작업으로 처리한다**.
- 역인덱스는 GRP-1 목록 행이 요구하는 값(여행지·멤버 수·배낭 연결 여부)을 전부 담는다 — 목록을 그리려고 그룹 문서를 N번 읽지 않는다는 것이 이 컬렉션의 존재 이유다. `hasBag`은 본인만 쓰는 값이라 클라이언트가 배낭 연결·해제 시 함께 갱신한다.
- 역인덱스로 만든 `Group`은 **요약본**이다: `memberIds`에는 조회자 본인만 들어가고 `pointCount`/`routeCount`는 0, `inviteEnabled`는 true다. 화면은 요약본과 상세를 구분해 다뤄야 하며, 멤버 목록·포인트·코스가 필요하면 그룹 문서를 다시 읽는다.

#### 인덱스

- `users/{uid}/groups` 는 `startDate` 정렬과 `bagId` 동등 조회(배낭이 바뀌었을 때 갱신할 그룹을 고른다)를 쓴다. 둘 다 단일 필드라 자동 인덱스로 충분하다.
- `groups/{groupId}/points` 는 `createdAt` 정렬, `routes` 도 `createdAt` 정렬. 복합 인덱스는 필요 없다.
- ~~여행 기록 조회 인덱스(CM-16·CS-11·HM-17)~~ — CM-16 폐기(2026-10-10). 생성된 인덱스 3개는 미사용.

#### 서버 작업

- 그룹 해산·멤버 탈퇴·회원 탈퇴의 연쇄 정리와 역인덱스 갱신은 커뮤니티와 같은 위치(별도 레포 `lessismore`의 `functions/`, 리전 `asia-northeast3`)에 둔다.
- 필요한 트리거: 그룹 문서 삭제 시 하위 컬렉션·Storage GPX·**전 멤버 역인덱스**·**초대 미러** 정리, 그룹 정보 수정 시 멤버 역인덱스 갱신, `memberIds` 변경 시 역인덱스 생성·삭제, **`groups/{groupId}` 쓰기 시 `groupInvites/{groupId}` 미러 유지**, Auth 삭제 시 소속 그룹 정리(방장이면 해산).
- **`memberIds`가 바뀌면 멤버 전원의 역인덱스 `memberCount`를 다시 쓴다.** 클라이언트는 남의 문서를 못 쓰므로 참여·탈퇴·내보내기 때 본인 것만 갱신되고, 그대로 두면 다른 멤버의 목록 행에 `멤버 N명`이 낡은 값으로 굳는다. 같은 트리거에서 이름·기간·여행지 변경분과 함께 배포한다.
- 해산은 **그룹 문서를 즉시 지운다**(소프트 삭제를 두지 않는다). onDelete 트리거는 삭제 직전 스냅샷으로 `memberIds`를 읽을 수 있으므로 **전 멤버의 역인덱스 삭제**를 같은 트리거에서 처리한다 — 이것이 빠지면 남은 멤버의 목록에 해산된 그룹이 유령으로 남는다. 하위 문서 삭제는 본래 멱등이라 별도 가드 필드를 두지 않는다(규칙은 예방 차원에서 `deletedCleanedAt` 쓰기를 계속 막는다).

#### 선행 보안 작업

현재 배포된 규칙은 커뮤니티 4개 컬렉션을 제외한 나머지가 전면 개방(`allow read, write: if !isCommunityCollection()`)이다. `groups/*`는 신규라 처음부터 멤버십 기반으로 잠글 수 있지만, `bag`·`users`가 열려 있는 한 "그룹원만 본다"는 약속은 앱 화면 안에서만 성립한다. 그룹 출시와 별개로 기존 컬렉션을 좁히는 작업이 필요하다.


### DM-37 `bag`·`users` 접근 좁히기 (2026-10-15 제안, 2026-12-23 운영 적용)

> **운영 적용됨** — 룰셋 `27bc84ed`(되돌릴 때는 직전 룰셋 `f31bfb17`). 사용자 문서에 새 필드를 쓰는 기능을 만들면 규칙의 `userDocKeys()`에도 넣고 **앱보다 먼저** 배포한다. 빠뜨리면 그 저장만 조용히 거부된다(`gearOrder`가 그럴 뻔했다).

> 사용자 결정 — "쓰기 규칙 먼저 정리해줘". 지금 `bag/{bagId}`·`users/{userId}`는 `allow read, write: if true`라 누구나 남의 배낭·사용자 문서를 고치거나 지울 수 있다(DM-29 "선행 보안 작업"). 클라이언트 조사(앱 2.0.1·2.0.2, 웹) 결과 정상 경로의 쓰기는 **전부 본인 문서**다.

**규칙**

- `bag/{bagId}`
  - 주인 = `resource.data.userId == auth.uid` **하나로만** 판정한다. `userId`가 없는 옛 문서는 2026-10-15 주인이 확인되는 21건에 `userId`를 채웠고, 남은 14건(어느 사용자 목록에도 없는 고아)은 ID를 아는 로그인 사용자가 읽고 **`weight`·`gears`만** 고칠 수 있다(2026-12-23 — 사용자 2명의 장비가 아직 이 배낭을 가리켜, 막으면 그 장비의 삭제·무게 수정이 실패한다). `userId`는 넣을 수 없다. 사용자 문서의 `bags` 목록으로 주인을 대신 판정하지 않는다 — 누구나 자기 `bags`에 남의 ID를 넣을 수 있어 고아 문서를 가로챌 수 있다.
  - `get`: 문서가 없거나, 주인이거나, `shared == true` 또는 `reviewShared == true`(비로그인 공유 링크 BD-7·CS-8).
  - `list`: 주인 문서만.
  - `create`: 로그인 + `userId == auth.uid`.
  - `update`: 주인 + 바뀐 뒤에도 `userId == auth.uid`(`updateShared`·`updateReviewShared`가 같은 값을 다시 쓴다).
  - `delete`: 문서가 없거나 주인(회원 탈퇴 일괄 삭제에 지운 ID가 섞여도 통과).
- `users/{userId}`: 읽기·쓰기 모두 본인만(`list` 금지). 갱신은 바뀌는 키만 검사한다(`termsAgreed`·`privacyAgreed`·`marketingAgreed`·`personalInfoAgreed`·`over14Agreed`·`smsAgreed`·`agreedAt`·`createdAt`·`nickname`·`bags`·`gearOrder`). 하위 컬렉션(`groups`·`push-tokens` 제외 — 각자 규칙이 있다)은 **읽기는 그대로 열고 쓰기는 본인만** 한다 — 비로그인 공유 배낭이 `users/{owner}/gears`를 읽고, 앱·웹의 하위 컬렉션 쓰기는 모두 본인 uid다(2026-10-15 조사).

**앱 선행 변경 — 배낭 목록은 문서마다 읽는다**

- `BagStore.getBags(ids)`는 `where('__name__', 'in', 30개 청크)` 쿼리 대신 **ID마다 `getDoc`을 병렬로** 부르고, 없는 문서는 건너뛴다. 결과 순서·모양은 기존과 같다.
- 이유(에뮬레이터 실측, 2026-10-15): 주인 조건이 걸린 `list`는 문서마다 규칙을 평가하는데 ① 없는 ID가 하나라도 섞이면 **쿼리 전체가 거부**되고 ② 한 쿼리에서 문서 접근이 20을 넘으면 거부된다(배낭 20개 이상 사용자 2명, 최대 47개 — 운영 한도는 더 낮을 수 있다). `getDoc`은 문서 하나씩 판정되어 둘 다 해당하지 않는다.
- 배포 순서: 앱 변경(2.0.1 OTA · 2.0.2 빌드 116) → 규칙 배포. 규칙이 먼저 나가면 위 두 경우의 사용자는 배낭 탭·홈·알림 동기화가 빈다.

**깨지는 것(감수)**

- 웹 `/celebrate`의 사용자 수 집계(`users` 전체 count, 비로그인) — 이미 실패 시 임의 숫자로 떨어진다. 실제 값이 필요하면 함수가 공개 문서(`config/stats`)에 쓴다(후속).
- `scripts/migrate-gear-rank.ts`(비인증 클라이언트로 `users` 전체 조회) — 일회성 스크립트, 다시 쓸 일이 있으면 소유자 OAuth로 바꾼다.

### DM-31 구독 `subscriptions/{uid}` `[제안]`

광고 제거 구독의 **서버 기록**([Subscription.md](Subscription.md) SUB-6). RevenueCat 웹훅을 받는 Cloud Function(`revenuecatWebhook`)만 쓴다. 앱의 광고 판단은 이 문서가 아니라 RevenueCat SDK가 소스다(SUB-4) — 이 문서는 운영·통계용이다.

문서 id = Firebase uid(= RevenueCat `app_user_id`). 사용자 문서(`users/{uid}`)에 두지 않는 이유: `users/{uid}`는 본인 클라이언트가 쓰는 문서라, 구독 필드만 쓰기 금지로 가르는 규칙이 번거롭고 실수하기 쉽다. 컬렉션을 갈라 **클라이언트 쓰기 전면 금지**로 둔다.

| 필드 | 타입 | 비고 |
| --- | --- | --- |
| `active` | boolean | `premium` 권한(구 `no_ads` — [Subscription.md](Subscription.md) SUB-1 개정)이 지금 살아 있는지. 체험 중도 `true` |
| `productId` | string | `useless_plus_monthly`(SUB-1 — 스토어에 구 ID가 이미 있으면 그 값) |
| `store` | string | `app_store` \| `play_store` (RevenueCat `store` 값 소문자) |
| `environment` | string | `production` \| `sandbox` — 통계에서 샌드박스를 거른다 |
| `willRenew` | boolean | 해지 예약이면 `false` |
| `isTrial` | boolean | 7일 무료 체험 기간 중(RevenueCat `period_type == TRIAL`) — SUB-10 |
| `billingIssue` | boolean | 결제 실패 유예 중 |
| `expiresAt` | Timestamp \| null | 현재 기간 만료 시각 |
| `originalPurchasedAt` | Timestamp | 첫 구매 시각 |
| `lastEventType` | string | 마지막으로 반영한 RevenueCat 이벤트 타입 |
| `lastEventId` | string | 멱등 처리용 |
| `lastEventAt` | Timestamp | 이벤트 시각(`event_timestamp_ms`) — 이보다 오래된 이벤트는 무시 |
| `updatedAt` | Timestamp | 서버 시각 |

- **보안 규칙(콘솔 관리)**: 읽기는 `request.auth.uid == uid`(본인)만, **쓰기는 전면 금지**(Admin SDK인 함수만 쓴다). 운영 화면이 생기면 그때 읽기를 넓힌다.
- 삭제: 회원 탈퇴 정리 함수가 지운다(SUB-7).
- 인덱스: 없음(단건 조회·콘솔 조회만). 통계 쿼리가 생기면 `active`·`environment` 복합 인덱스를 추가한다.
### DM-33 배낭 지도 포인트 `bag/{bagId}/points/{pointId}` `[제안]`

개인 여행의 코스 화면에 찍는 지도 포인트([BagDetail.md](BagDetail.md) BD-14). 그룹 포인트(DM-29 `groups/{groupId}/points`)와 **필드 구조가 같고 사는 곳만 다르다** — 같은 유형 enum·입력 시트·마커를 쓴다.

| 필드 | 타입 | 비고 |
| --- | --- | --- |
| `type` | string | string enum `PointType`(기존 `GroupPointType`에서 이름만 바꿔 공유): `water` / `shelter` / `caution` / `note` |
| `latitude` / `longitude` | number | WGS84 |
| `title` | string | 1~40자 |
| `description` | string? | 최대 200자, 없으면 키 생략 |
| `createdAt` | timestamp | |
| `updatedAt` | timestamp? | 수정 시 |

- 배낭당 **50개**(그룹과 같은 상한). `authorId`·`authorName`은 **두지 않는다**(소유자 한 사람의 것 — DM-30 코스와 같은 이유).
- **접근 범위는 DM-30 코스와 같다**: `bag/{bagId}/points`는 **소유자(`bag.userId`)만 읽고 쓴다.** 배낭 공유(`shared == true`)·박지 후기·커뮤니티 스냅샷·배낭 복사 어디로도 따라가지 않는다. 보안 규칙에서 `bag` 하위 개방 절(`subCollection != 'routes'`)을 **`routes`·`points` 둘 다 제외**로 고치고 `points` 전용 규칙(소유자 판정은 `get(/databases/(default)/documents/bag/$(bagId)).data.userId == request.auth.uid`)을 둔다. 규칙 배포는 Rules REST(운영 절차 — DM-27 참고).
- 생명주기: 배낭 삭제 시 `onBagDeleted` 트리거가 `routes`와 함께 `points`도 정리한다(함수 수정 — 웹 레포). 배낭 복사는 포인트를 복사하지 않는다. 그룹에 코스를 올려도 포인트는 복사하지 않는다(BD-14).
- 인덱스: `createdAt` 정렬만. 복합 인덱스 불필요.
- 오프라인 저장([Offline.md](Offline.md) OF-1)은 이 컬렉션 전체를 스냅샷에 포함한다.

### DM-34 푸시 토큰 `users/{uid}/push-tokens/{tokenId}` `[제안]`

사용자 단위 원격 푸시([Notification.md](Notification.md) NT-11·NT-12)를 위한 FCM 등록 토큰. 문서 id = 토큰 SHA-256 앞 32자(원문을 id로 두지 않는다).

| 필드 | 타입 | 비고 |
| --- | --- | --- |
| `token` | string | FCM 등록 토큰 원문 |
| `platform` | string | `ios` / `android` |
| `briefingEnabled` | boolean | 주말 날씨 브리핑 수신 가능(앱 토글 ON ∧ OS 권한 허용) |
| `communityEnabled` | boolean? | 커뮤니티 댓글·답글 알림 수신 가능(`커뮤니티 알림` 토글 ON ∧ OS 권한 허용, NT-14). **없으면 켜진 것으로 본다**(이전 앱 버전 토큰) |
| `tripCommentEnabled` | boolean? | 둘러보기 여행 댓글 알림 수신 가능(같은 토글 ON ∧ OS 권한 허용, 언어 무관 — TX-13). **없으면 `communityEnabled` 규칙을 따른다**(이전 앱 버전 토큰) |
| `locale` | string? | 앱 언어(`ko`/`en`/`ja`) — 문구 선택용. 언어가 바뀌면 다시 쓴다 |
| `appVersion` | string? | 등록 시점 앱 버전 |
| `updatedAt` | timestamp | |

- **해외판**([Localization.md](Localization.md) L10N-15): 앱 언어가 한국어가 아니면 토글·권한과 무관하게 `briefingEnabled`를 `false`로 쓰고(`communityEnabled`는 2026-12-23부터 언어와 무관), 한국어로 돌아오면 원래 규칙(토글 ON ∧ OS 권한 허용)으로 다시 쓴다. 기기의 토글 저장값은 바꾸지 않는다.
- **보안 규칙**: 본인(`request.auth.uid == uid`)만 읽고 쓴다. `users/{uid}/{subCollection}` 개방 절에 걸리면 **다른 로그인 사용자도 토큰을 읽을 수 있으므로** `groups`처럼 개방에서 빼고 전용 규칙을 둔다(Rules REST 배포).
- 삭제: 로그아웃 시 클라이언트가 그 기기 문서를, 탈퇴 시 서버 정리 함수가 트리를 지운다(AU-8). 함수가 FCM 거절(`UNREGISTERED`) 토큰도 지운다(NT-11).
- 인덱스: 컬렉션 그룹 쿼리 `push-tokens where briefingEnabled == true` — **컬렉션 그룹 단일 필드 인덱스**(`briefingEnabled`, COLLECTION_GROUP)를 콘솔에서 켠다.

### DM-35 주말 브리핑 설정·실행 기록 `[제안]`

**`config/weekendBriefing`**(함수 전용, 없으면 기본값): `enabled`(기본 true — 킬 스위치), `maxTargets`(기본 2000). (시각 가드 `hourKst`/`minuteKst`는 2026-10-10 리뷰로 제거 — 스케줄은 함수 코드의 `every thursday 18:30` 하나다.)

**`weekend-briefing-runs/{weekId}`**(함수 전용, 회차당 1문서, `weekId`=`YYYY-Www`): `ranAt`·`targets`·`sent`·`skippedNoSpot`·`skippedNoWeather`·`failed`·`sentUids`(발송 uid 배열 — 멱등 재실행용, 2,000 상한 안이면 배열로 충분)·`spotWeatherCacheHits`.

- 두 경로 모두 클라이언트 읽기·쓰기 금지(개방 절에서 명시적으로 제외 — DM-27 `config/feedRotation`·`feed-rotation-runs`와 같은 방식).

### DM-36 `config/onboarding-destinations` `[제안 2026-11-01]`

첫 여행 가이드 2단계의 `요즘 많이 가는 박지` 칩 목록([Onboarding.md](Onboarding.md) OB-5). 운영자가 고른 박지 id의 **순서 있는 목록** 한 문서다.

| 필드 | 타입 | 비고 |
| --- | --- | --- |
| `spotIds` | string[] | `camp-spot/{id}`(DM-17) 참조, 배열 순서 = 표시 순서. 최대 12개(앱은 중복 id를 제거하고 앞 12개만 읽어 `status === 'active'`인 것 중 앞 8개만 그린다 — 비활성·삭제분 여유) |
| `updatedAt` | timestamp | 마지막 수정 |
| `note` | string? | 운영 메모(선정 이유·계절). 앱은 읽지 않는다 |

- **읽기**: 로그인 이전(비로그인 가이드 OB-11)에도 읽으므로 미인증 공개 읽기 — `config/app`과 같은 정책(2026-11-01 확인: 배포 규칙이 `config/*` 미인증 읽기를 허용한다 — 없는 문서 조회가 403이 아니라 404). 박지 본문은 `camp-spot` 공개 읽기 그대로. 규칙 변경 없음.
- **쓰기**: Firebase 콘솔 또는 운영 스크립트(`scripts/`, 클라이언트 SDK + 콘솔 로그인 계정). 클라이언트는 쓰지 않는다.
- **선정 기준(운영)**: 최근 4주 여행지로 많이 쓰인 박지 + 계절(11~2월은 대피소·눈 명소 우선). 문서가 없거나 `spotIds`가 비면 앱은 구획을 숨긴다 — 킬 스위치를 겸한다. 자동 선정은 `click_camp_site.spot_id`(AN-3)가 쌓인 뒤 검토.
- **초기값(2026-11-01 제안 — 웹 백패킹 추천 기사·커뮤니티에서 반복 언급되는 박지를 `camp-spot` 등록분과 대조, 11월 시즌 우선)**: 선자령 `eCwfMtOW0Had75GJRQUt` · 굴업도 개머리언덕 `g1vAXSt5e0pQ8UYSBaZu` · 민둥산 `OhwXUCKhxAbE4w9PIqsn` · 덕적도 서포리해변 `F0Ea3ityeebBmquySnBF` · 장봉도 가막머리 `bA1mhnUbtVUnDt9M6Rlb` · 비양도 `L61F6BGdM4JkaehpJqmM` · 소백산 제2연화봉대피소 `sjUCd2VeWhTjY6MP9M44` · 강천섬캠핑장 `LPGjHbjpheAjNDWvZoLd`. 후보(교체용): 간월재 억새평원 `OWi56uzThY7TKvmfk4xf` · 천관산 억새평원 `oWdLxHiNnTbQmhegTHyH` · 승봉도 `ZsJve8L0s2l8PeeLusyN`. 억새 박지(민둥산)는 11월 중순 이후 겨울 박지(태백산·덕유산 향적봉대피소 `8N1ihSu1paC4AtlN6SoW` 등)로 교체한다.


## 4. Storage 경로 (DM-9)

| 경로 패턴 | 용도 | 상태 |
| --- | --- | --- |
| `/{userId}/{fileName}` | **개인 장비 이미지** (장비 상세에서 업로드, [GearDetail.md](GearDetail.md) GD-13) | **사용** (2026-07-29 개정) |
| `/gears/{fileName}` | 크롤 파이프라인이 적재한 카탈로그 이미지 | 보존, 앱은 읽지 않음 (§1) |
| `/gears/{gearId}/{imageId}` | 장비 공유 이미지 갤러리 | **폐기** (DM-8, 재도입 안 함) |
| `/community/{userId}/{postId}/{imageId}.jpg` | 공개 커뮤니티 게시글 사진 (DM-28, CM-6) | `[제안]` |
| `/groups/{groupId}/routes/{routeId}.gpx` | 그룹 코스 GPX 원본 (DM-29, GRP-8) | `[제안]` |

- 업로드는 **본인 경로(`/{userId}/`)에만** 쓴다. 파일명은 충돌하지 않게 생성하고, 업로드 후 받은 다운로드 URL을 `users/{uid}/gears/{id}.imageUrl`에 저장한다(DM-3).
- 이미지를 **교체·삭제할 때 이전 Storage 파일도 함께 지운다** — 참조가 끊긴 파일이 쌓이면 용량만 늘고 회수 경로가 없다(현재 819개 중 상당수가 이미 그런 상태일 수 있다).
- **삭제는 본인 경로(`/{userId}/`)의 파일만 대상으로 한다.** 사용자 문서의 `imageUrl`이 크롤 이미지(`/gears/{fileName}`)를 가리킬 수 있으므로(§1 소유권 판별), 소유 경로가 아니면 아무것도 하지 않고 성공으로 돌아간다. 크롤 자산은 전 사용자 공용이라 오삭제 시 복구 경로가 없다.
- 보안 규칙은 §1의 `[운영]` 항목 참고 — 본인 경로만 읽기/쓰기로 좁혀야 한다.
- 커뮤니티 사진은 인증 사용자가 자기 `userId` 경로에만 업로드·교체·삭제 요청할 수 있다. MIME은
  `image/jpeg`, 파일 크기는 5MB 이하만 허용하고 경로 목록 조회는 금지한다.
- 커뮤니티 사진은 게시글 등록 성공과 함께 공개한다. 연결 게시글이 `hidden`·`deleted`가 되거나 게시글 삭제·탈퇴가
  일어나면 서버 정리 대상이다.
- 개인 장비 경로와 커뮤니티 경로 사이 복사·폴백은 없다. 다운로드 URL만 보고 공개 사진으로 인정하지 않고
  `storagePath`가 해당 작성자의 `/community/{userId}/{postId}/` 아래인지 함께 검증한다.

## 5. Algolia (DM-10)

| 항목 | 값 |
| --- | --- |
| App ID | `BWS6CWRXRM` |
| 인덱스 | `useless-gear-search` |
| API 키 | 클라이언트 코드에 포함된 search-only 공개 키 (`model/search/SearchStore.ts`) |
| 페이지 크기 | `hitsPerPage: 100` |
| 동기화 | Firestore `/gear` 쓰기 → Firebase 익스텐션이 자동 동기화 |
| 검색 속성 | `searchableAttributes`에 `nameKorean` 포함 — `name`이 비어도 한글 검색 동작 (인덱스 설정은 Algolia 대시보드 관리라 코드로는 검증 불가, CLAUDE.md 기록 기준). `nameJapanese`는 없다 — 일본어 검색어는 앱이 영문으로 바꿔 함께 찾는다([Search.md](Search.md) SR-14) |

검색 hit에서 사용하는 필드: `objectID`, `name`, `nameKorean`, `nameJapanese`, `company`, `companyKorean`, `weight`, `color`, `category`.
(`imageUrl`은 장비 이미지 미제공 원칙(§1)으로 hit에서 더 이상 읽지 않는다 — 인덱스에 남아 있어도 무시.)
hit → `Gear` 변환 시 `useless: []`, `used: []`, `bags: []`, `createDate: Date.now()`를 로컬에서 채운다.

인기 검색어: Algolia Analytics API (`/2/searches?index=useless-gear-search&limit=10&orderBy=searchCount&direction=desc`).

### 커뮤니티 게시글 인덱스 `useless-community-posts` (2026-09-04, [Community.md](Community.md) CM-14)

| 항목 | 값 |
| --- | --- |
| 인덱스 | `useless-community-posts` |
| 동기화 | Firestore `community-posts` → `firestore-algolia-search` 익스텐션 두 번째 인스턴스(`firestore-algolia-search-community`, asia-northeast3, 기존 문서 백필 포함) |
| 인덱스 필드 | `title`, `body`, `authorName`, `authorId`, `type`, `status`, `hasBagSnapshot`, `hasPoll`, `createdAt` — 카드 렌더용 무거운 필드(`images`, `bagSnapshot`, `poll`)는 넣지 않는다 |
| 검색 속성 | `searchableAttributes`: `title`, `body`, `authorName` (순서 = 가중치) |
| 필터 속성 | `attributesForFaceting`: `filterOnly(status)`, `filterOnly(hasBagSnapshot)`, `filterOnly(hasPoll)`, `filterOnly(authorId)`. 클라이언트는 항상 `status:published`를 붙인다 |
| 히트 사용 | `objectID`(= 게시글 문서 ID)만 쓴다. 카드 렌더는 `objectID` 목록을 Firestore `community-posts`에서 `documentId() in` 10개 단위로 다시 읽어 `CommunityPost`로 만들고 히트 순서를 유지한다(삭제·숨김으로 못 읽은 ID는 건너뜀) |
| 페이지 | `hitsPerPage: 20`, `page` 증가로 더 보기 |
| 제한 | 본문 5,000자(한글 ≈ 15KB)는 Algolia 레코드 크기 제한(플랜별 10KB~100KB)에 걸릴 수 있다 — 동기화 실패가 보이면 변환 함수로 `body`를 잘라 넣는다(미해결) |

## 6. 일관성 규칙 (DM-11)

여러 문서를 함께 바꾸는 연산은 반드시 트랜잭션/배치를 쓴다. 현재 사용처:

| 연산 | 방식 | 함께 갱신되는 문서 |
| --- | --- | --- |
| 배낭 장비 저장 `BagStore.save` | `runTransaction` | `bag/{id}`(gears, weight) + 추가 장비의 `bags` + 제거 장비의 `bags`/`used`/`useless` |
| 여행 장비 수량 저장 `BagStore.updateGearQuantities` | `runTransaction` | `bag/{id}`의 바뀐 `gearQuantities` 키 + `weight`. 같은 여행의 담기·빼기 저장과 순서대로 실행한다 ([GearQuantity.md](GearQuantity.md) GQ-2) |
| 배낭에 장비 1개 추가 `BagStore.addGear` | `runTransaction` | `bag/{id}` + 장비 문서 |
| 배낭 삭제 `BagStore.delete` | 배치 | 장비들의 `bags`/`used`/`useless` 정리 + `bag/{id}` 삭제 + `users/{uid}.bags`에서 제거 |
| 배낭 복사 `BagStore.copy` | `writeBatch` | 새 `bag` 문서 생성 + 담긴 장비들의 `bags`에 새 ID 추가 + `users/{uid}.bags`에 추가 ([Bag.md](Bag.md) BAG-4) |
| 장비 등록 `GearStore.register` | `writeBatch` | `users/{uid}/gears` + `gear-rank` 증가 |
| 장비 삭제 `GearStore.remove` | `writeBatch` | 장비 문서 삭제 + 소속 배낭들의 `gears`/`weight` 갱신 + `gear-rank` 감소. 같은 여행의 다른 저장과 순서대로 실행한다 |
| 장비 무게 수정 | `GearStore.update` 후 `BagStore.updateBagsWeight` `runTransaction` | 소속 배낭들의 `weight`(전부 반영되거나 전부 그대로). 같은 여행의 담기·빼기·수량 저장과 순서대로 실행한다 |
| 댓글 생성/수정/삭제/좋아요 | `runTransaction` | 댓글 문서 + 요약 문서(카운트 + 별점 집계 `ratingSum`/`ratingCount`/`ratingAvg`) + 부모 `replyCount` / `likeCount` (별점 수정은 요약 델타 반영 위해 updateComment도 트랜잭션) |
| 박지 유저 후기 생성/수정/삭제 | `runTransaction` | 후기 문서 + 요약 문서(`reviewCount`/`ratingSum`/`ratingAvg`) (DM-20) |
| 커뮤니티 게시글 좋아요 | `runTransaction` | `community-post-likes` + 게시글 `likeCount` (DM-28) |
| 커뮤니티 댓글 생성/삭제 | `runTransaction` | 댓글 문서 + 게시글 `commentCount` (DM-28) |
| 커뮤니티 투표 | 클라이언트 `runTransaction` + 보안 규칙 검증 | 신규: `community-poll-votes` 생성(`optionIds:[id]`) + 선택지 `voteCount +1` + `totalVoteCount +1`; 단일 선택 전환: 투표 문서 `optionIds:[a]→[b]`·`updatedAt` 갱신 + a `-1`·b `+1`(`totalVoteCount` 불변); 복수 선택 토글(`allowMultiple`): 문서 `optionIds`에 원소 하나 추가/제거 + 그 선택지 `±1`(`totalVoteCount` 불변, 결과 배열 길이 ≥1). 규칙이 카운터 ±1과 배열 diff의 일치를 검증한다 (2026-09-05) |
| 커뮤니티 게시글 삭제·회원 탈퇴 | 재시도 가능한 서버 작업 — `lessismore` 레포 Cloud Functions (DM-28 참조) | 게시글·댓글·좋아요·투표 + Storage 사진 + 관련 카운트 (CM-9·CM-12) |
| 회원 탈퇴 `Firebase.deleteUserData` | 청크 `writeBatch` | `gear-rank` 감소 + `bag` 문서들 + `users/{uid}/gears` 전체 + `comment-likes` + `users/{uid}` 삭제 ([Auth.md](Auth.md) AU-8) |

**양방향 참조 불변식**: `gear.bags[]` ↔ `bag.gears[]`는 항상 쌍으로 갱신되어야 한다. `bag.weight`는 담긴 장비의 `weight × 수량` 합과 일치해야 한다.

**문서 갱신은 모르는 필드를 지우지 않는다**: 장비 수정(`GearStore.update`)은 `Gear.getData()`가 만든 페이로드로 문서를 쓰는데, **전체 덮어쓰기(`setDoc` 무옵션)를 쓰면 페이로드에 없는 필드가 전부 사라진다.** 실제로 이 경로로 `imageUrl`이 유실될 뻔했다(§1). 크롤 파이프라인이 넣는 `specs`·`groupId`·`colorKorean`·`sizeKorean`처럼 앱이 모델에 담지 않는 필드도 같은 위험에 있다. **부분 갱신(`setDoc(..., { merge: true })` 또는 `updateDoc`)을 쓴다** — 모델이 아는 필드만 갱신하고 나머지는 건드리지 않는다.

### DM-36 코스 그리기 무료 기록 `route-draw-quota/{uid}` `[제안]`

무료 사용자의 **평생 1회** 코스 그리기([RouteDraw.md](RouteDraw.md) RD-8). 문서 id = uid.

| 필드 | 타입 | 비고 |
| --- | --- | --- |
| `freeRoute` | map | `{ kind: 'bag' \| 'group', parentId, routeId }` — 무료로 그린 그 코스. 이 코스만 무료로 계속 수정할 수 있다 |
| `claimedAt` | timestamp | 서버 시각 |

- **쓰기는 함수만**(`claimFreeRouteDraw`, Admin SDK). 클라이언트 쓰기 전면 금지 — `users/{uid}`는 규칙상 열려 있어 횟수를 두면 되돌릴 수 있다. 읽기는 본인만. `isLockedCollection()`에 추가.
- `confirmed` | boolean — 그 코스 문서가 실제로 만들어졌는지. 함수 트리거(`onDrawnBagRouteCreated`·`onDrawnGroupRouteCreated`, `bag/{bagId}/routes/{routeId}`·`groups/{groupId}/routes/{routeId}` 생성 시 `source == 'drawn'`이고 작성자의 기록과 같으면 `true`)가 세운다.
- `claimFreeRouteDraw` 규칙: 기록이 없으면 새로 정한다. 같은 코스(`kind`·`parentId`·`routeId`)를 다시 요청하면 그대로 통과(재시도). **`confirmed == false`이면 다른 코스로 다시 정할 수 있다**(업로드가 실패해 코스가 생기지 않은 경우). `confirmed == true`면 거절 — 그 뒤로 코스를 지워도 다시 정하지 않는다(지우고 다시 그리기 방지).
- 회원 탈퇴 시 정리(구독 정리 함수와 같은 자리).

### DM-38 `users/{uid}/blocked-users/{blockedUid}` `[제안 2026-10-16]`

내가 차단한 사용자 한 명당 한 문서([Community.md](Community.md) CM-17). 문서 ID = 차단한 사용자 uid.

| 필드 | 타입 | 비고 |
| --- | --- | --- |
| `blockedUserName` | string | 차단 당시 닉네임(해제 목록 표시용, 갱신하지 않음) |
| `surface` | string | `community_post` / `community_comment` / `gear_comment` / `camp_review` / `trip_exchange`(공개 배낭, TX-5) |
| `createdAt` | timestamp | 서버 시각 |

- 보안 규칙: 지금은 `users/{uid}/{subCollection}` 개방 절에 얹힌다(규칙 변경 없이 배포 가능). DM-37 규칙 정리 때 **본인만 읽고 쓰기**로 좁힌다 `[제안]`.
- 회원 탈퇴 시 하위 컬렉션째 지운다(AU-8). 앱도 탈퇴 정리(`deleteUserData`)에서 best-effort로 지운다. 차단당한 사람이 탈퇴해도 문서는 남지만 콘텐츠가 없으니 영향 없다.

### DM-39 여행 둘러보기 — `trip-exchange-consents/{uid}` · `public-trips/{bagId}` `[제안 2026-12-16]`

[TripExchange.md](TripExchange.md)의 계약이다. 원본 `bag`·`users/{uid}/gears`는 그대로 두고, **공개용 사본**을 함수가 만든다. 공유 = 웹 공개다(TX-11).

**`trip-exchange-consents/{uid}`**

| 필드 | 타입 | 쓰는 쪽 | 비고 |
| --- | --- | --- | --- |
| `enabled` | boolean | 본인 | 공유 켜짐. 끄면 함수가 그 사람의 `public-trips`를 전부 지운다 |
| `termsVersion` | number | 본인 | 동의한 공유 범위 버전(현재 `2` — 2026-12-16 여행지 이름·날씨·댓글 추가). 앱 상수보다 낮으면 다시 동의를 받는다 |
| `agreedAt` | timestamp | 본인 | 마지막 동의 시각 |
| `eligible` | boolean | **함수만** | `enabled && sharedTripCount >= 1` (TX-3). 운영자 숨김(`hidden`) 여행은 `sharedTripCount`에 세지 않는다 |
| `sharedTripCount` | number | **함수만** | 현재 공유 중인 여행 수 |
| `maxTripGearCount` | number | **함수만** | 빼지 않은 내 여행 중 장비 수 최댓값 — 자격 미달 안내의 "지금 N개" |
| `updatedAt` | timestamp | 함수 | |

**`public-trips/{bagId}`** — 문서 id는 원본 배낭 id. **함수만 쓴다. 읽기 공개.**

| 필드 | 타입 | 비고 |
| --- | --- | --- |
| `ownerId` | string | 소유자 uid (내 여행 제외·차단 필터·신고 대상) |
| `ownerName` | string | 스냅샷 시점 닉네임 |
| `name` | string | 여행 이름 |
| `month` | string? | `YYYY-MM` (시작일 기준, KST). 시작일이 없으면 없음 |
| `season` | string? | `spring`·`summer`·`autumn`·`winter` (3–5·6–8·9–11·12–2월). 시작일이 없으면 없음 |
| `nights` | number? | 박 수(KST 날짜 차이, 당일 0). 날짜가 없으면 없음 |
| `nightsBucket` | string? | 검색용 `day`·`1`·`2`·`3plus` (TX-4) |
| `totalWeight` | number | 그램. `gears`의 `weight × quantity` 합 |
| `gearCount` | number | |
| `gears` | array | `{id, name, nameKorean, company, companyKorean, category, weight(number, 한 개 g), isCustom, quantity?}` — `quantity`는 2 이상일 때만 넣는다([GearQuantity.md](GearQuantity.md) GQ-7). 원본 장비 문서의 표시 필드만. `memo`·`imageUrl`·`used`·`useless`·`bags`는 넣지 않는다 |
| `gearIds` | string[] | `isCustom == false`인 장비 id만(중복 제거) — 웹 장비별 페이지 `/trips/gear/{gearId}`(TX-11) `array-contains` 쿼리용. 앱은 더 이상 쓰지 않는다(TX-10 폐기 2026-12-16). 필드·색인은 유지 |
| `campSpotName` | string? | `bag.location.campSpotId`가 있을 때만 그 박지 이름(버전 1 범위 — 유지) |
| `locationName` | string? | `bag.location.name`(등록 박지·직접 고른 위치 모두, 앞뒤 공백 제거·최대 60자)에서 끝의 번지 토큰(`산`·숫자·`12-1`·`58번지` 등)을 떼어 낸 이름 — 주소형 이름이 좌표 수준으로 정밀해지지 않게. **소유자 `termsVersion >= 2`일 때만.** 좌표는 넣지 않는다 |
| `campSpotId` | string? | `bag.location.campSpotId`. `termsVersion >= 2`일 때만 |
| `weather` | array? | `[{code, tempMin, tempMax, precipSum, windSpeedMax}]` — `bag.weather.daily`를 날짜순으로, **`date`·좌표·`source`는 빼고**. `bag.weather.frozen == true` && `termsVersion >= 2`일 때만. 최대 14일 |
| `commentCount` | number? | 삭제되지 않은 댓글·답글 수. **함수만** 쓰고 스냅샷을 다시 써도 유지한다 |
| `sharedAt` | timestamp | 사본을 **처음 만든** 시각(최근 공유순 정렬). 내용 갱신으로는 바뀌지 않는다 |
| `hidden` | boolean? | 운영자 숨김(신고 처리). true면 앱·웹·사이트맵에서 빠진다. 함수가 스냅샷을 다시 써도 유지한다 |

- 정확한 `startDate`·`endDate`, 좌표, 예정 여행의 날씨, `memo`, 패킹 필드, 코스·포인트는 **넣지 않는다**(TX-1).

**`public-trips/{bagId}/comments/{commentId}`** — 질문·댓글(TX-13). 필드·검증은 커뮤니티 댓글(`community-posts/{postId}/comments`, DM-28 계열)과 같다: `status`(`published`·`deleted`), `authorId`, `authorName`, `body`(1~1,000자), `parentId`(최상위는 **필드 생략**(null 아님), 답글은 최상위 댓글 id), `mentionedUserId`·`mentionedUserName`(답글 대상, 옵셔널), `createdAt`, `updatedAt`, `deletedReason`.

- 규칙: 읽기는 부모 `public-trips/{bagId}`가 있을 때 누구나. 생성은 로그인 사용자가 `authorId == auth.uid`·본문 길이·허용 필드만으로. 삭제(소프트)는 작성자만. 수정 없음. `commentCount`는 함수가 관리한다.
- 함수: 댓글 생성 시 알림(TX-13)과 `commentCount` 증가, 삭제 시 감소 — 증감은 이벤트 id로 멱등하다. 소유자 탈퇴 시, 그리고 배낭 삭제 시에도 그 여행의 하위 댓글을 지운다.
- 스냅샷 대상: 소유자 `enabled == true` && `bag.tripExchangeExcluded != true` && 장비 5개 이상. 조건을 벗어나면 문서를 지운다.
- `bag/{bagId}.tripExchangeExcluded`(boolean, 옵셔널) — 소유자가 여행별로 뺄 때 쓴다(TX-1·TX-6). 배낭 복사 시 복사하지 않는다.
- 갱신 트리거: `bag/{bagId}` 쓰기·삭제, `users/{uid}/gears/{gearId}` 쓰기(그 장비의 `bags` 배열에 있는 배낭만), 동의 문서 쓰기(무한 루프 방지 — 함수가 쓰는 필드만 바뀐 쓰기는 무시), `users/{uid}.nickname` 변경(`ownerName` 갱신). 철회·탈퇴와 동기화가 겹쳐도 사본이 남지 않아야 한다 — 사본을 쓴 뒤 동의를 다시 확인하고, 탈퇴 정리는 동의 문서를 먼저 지운다. 회원 탈퇴(`auth.user().onDelete`) 시 동의 문서와 스냅샷 전부 삭제.
- 보안 규칙: 동의 문서는 본인만 읽고, 본인은 `enabled`·`termsVersion`·`agreedAt`만 쓸 수 있다. `public-trips`는 읽기 `true`, 쓰기 `false`.
- 쿼리와 복합 색인(`hidden`은 쿼리 조건에 넣지 않고 클라이언트에서 거른다 — 숨김은 드물다):
  - 목록(무게 조건 없음): `[season ==] [nightsBucket ==] orderBy sharedAt desc`
  - 목록(무게 조건): `[season ==] [nightsBucket ==] totalWeight <= X orderBy totalWeight asc`
  - 장비별(웹 `/trips/gear/{gearId}` 전용 — 앱은 TX-10 폐기로 쓰지 않음): `gearIds array-contains {id} orderBy sharedAt desc`
  - 색인: (season, sharedAt↓), (nightsBucket, sharedAt↓), (season, nightsBucket, sharedAt↓), (season, totalWeight↑), (nightsBucket, totalWeight↑), (season, nightsBucket, totalWeight↑), (gearIds CONTAINS, sharedAt↓). 이 레포 `docs/firebase/deployed/firestore.indexes.json`(배포 병합본)과 `community-firestore.indexes.json`에 둔다. 인덱스 배포는 파일에 없는 인덱스를 지우려 하므로 신규 7개만 개별 생성해도 된다.

### DM-40 콘텐츠 번역 캐시 `content-translations/{key}` · `content-translation-usage/{day}` `[제안 2026-12-23]`

[Translation.md](Translation.md) TR-4. **함수(Admin SDK)만 읽고 쓴다** — 보안 규칙의 `isLockedCollection`에 두 컬렉션을 넣어 개방 절에서 뺀다. 열어 두면 누구나 가짜 번역을 심을 수 있으므로 **규칙을 함수보다 먼저 배포한다**.

| 필드 | 타입 | 비고 |
| --- | --- | --- |
| (문서 id) | string | SHA-256(프롬프트 버전 + 언어 + 종류 + 그 항목의 원문 필드 전체) hex |
| `lang` | string | `ko`·`en`·`ja` |
| `fields` | map | 필드 키 → 번역문 |
| `model` | string | 번역한 모델 |
| `createdAt` | timestamp | |
| `expireAt` | timestamp | 만든 날 + 30일. Firestore TTL 정책 대상 — 원문이 삭제된 뒤 번역만 남지 않게 한다. 만료된 문서는 함수가 쓰지 않는다 |

원문·작성자·콘텐츠 id는 저장하지 않는다. `content-translation-usage/{YYYY-MM-DD}`(KST)는 `{ calls, updatedAt }` — 하루 모델 호출 상한용. 부르는 사람별 상한은 `{YYYY-MM-DD}_{uid 또는 IP의 해시}`에 같은 모양 + `expireAt`(2일 뒤, TTL)으로 센다. uid·IP 원문은 저장하지 않는다.

### DM-41 여행지 검색 함수 `searchPlaces` · 캐시 `place-search-cache/{key}` `[2026-12-23 운영 배포]`

[Localization.md](Localization.md) L10N-15 해외판 여행지 검색. callable, `asia-northeast3`, 비로그인 허용.

- 요청 `{ query: string(앞뒤 공백 제거 후 1~100자), lang: 'en' | 'ja' }`. 글자나 숫자가 하나도 없거나 형식이 틀리면 `invalid-argument`.
- 응답 `{ places: [{ name, latitude, longitude, subtitle? }] (최대 12건), attribution: { text, url } }`. 결과가 없으면 빈 배열이다.
- 제공자 호출은 **앱 전체에서 초당 1회를 넘지 않는다.** 함수 인스턴스를 하나로 묶고(`maxInstances: 1`) 그 안에서 한 줄로 세워 간격을 둔다. 줄이 길거나(대기 3건·6초), 한 사람이 끝나지 않은 검색을 2건 넘게 갖거나 분당 10회를 넘기면 `resource-exhausted`, 제공자 오류·시간 초과는 `unavailable`. 제공자가 429를 주면 1분, 403이면 30분 호출을 멈춘다(`Retry-After`가 있으면 그 값, 5초~24시간). 최악 응답 시간은 앱의 대기 시간(20초)보다 짧은 16초 이내로 둔다. 자동 재시도는 하지 않는다.
- 같은 검색어가 동시에 오면 제공자는 한 번만 부른다. 캐시 적중은 제공자를 부르지 않는다.
- 함수 로그에 검색어·결과·IP를 남기지 않는다(플랫폼 요청 로그는 별개). 사용자 정보(uid·IP)를 제공자에 보내지 않는다.

캐시는 **함수(Admin SDK)만 읽고 쓴다** — 보안 규칙의 `isLockedCollection`에 넣고, **규칙을 함수보다 먼저 배포한다**(열려 있으면 누구나 가짜 장소를 심을 수 있다).

| 필드 | 타입 | 비고 |
| --- | --- | --- |
| (문서 id) | string | SHA-256(제공자·정렬 버전 + 언어 + 정규화한 검색어) hex. 검색어 원문은 저장하지 않는다 |
| `places` | array | 응답의 `places`와 같은 모양. 0건도 저장한다 |
| `createdAt` | timestamp | |
| `expireAt` | timestamp | 만든 날 + 30일(0건은 1일). TTL 정책 대상이고, 만료된 문서는 함수가 쓰지 않는다 |

### DM-25 `in` 쿼리 30개 상한

ID 배열로 문서를 모아 읽는 경로는 모두 Firestore `in` 절의 **값 30개 상한**에 걸린다. 상한 초과는 네트워크 오류가 아니라 **쿼리 생성 시점의 클라이언트 검증 예외**라, 해당 문서에서는 매번 결정적으로 실패한다.

- 이런 경로는 `IN_QUERY_CHUNK_SIZE`(30) 단위로 **청크 분할해 병렬 조회한 뒤 병합**한다. 현재 대상: 배낭 목록 `users/{uid}.bags` → `bag`([Bag.md](Bag.md) BAG-1, [GearDetail.md](GearDetail.md) GD-10), 배낭 장비 `bag.gears` → `users/{userId}/gears`([BagDetail.md](BagDetail.md) BD-1).
- **`orderBy`는 청크별로만 걸리므로 청크 분할 경로에서는 서버 정렬에 의존하지 않는다.** 병합 뒤 클라이언트에서 정렬하고, 기준은 Firestore와 결과가 같도록 둔다 — **문자열 필드는 코드포인트 순**(`localeCompare` 아님), 날짜·숫자는 값 비교(ISO 8601 날짜는 epoch 변환 비교가 문자열 비교와 동치라 어느 쪽이든 무방).
  - 동률 항목은 **문서 ID 오름차순**으로 타이브레이크한다 — Firestore가 `orderBy` 동률에서 `__name__` 오름차순을 주므로, 그래야 청크 분할 전후 순서가 같다.
  - **정렬 필드가 없는 문서에 주의한다.** Firestore `orderBy(F)`는 `F`가 없는 문서를 결과에서 **제외**하지만, 클라이언트 정렬은 포함한다 — 청크 분할을 도입하면 이전에 안 보이던 문서가 나타날 수 있다. 각 경로에서 이 문서들을 어디에 둘지 스펙에 명시한다(현재 두 경로 모두 **뒤로**).

## 7. 운영 스크립트 (DM-12)

- Firestore 일괄 변경은 admin 키가 없어 **클라이언트 SDK + public config**로 작성한다 (`scripts/migrate-name-korean.mjs`, `scripts/swap-namekorean.mjs`, `scripts/migrate-gear-rank.ts` 참고).
- `/gear`·`/gear-rank`는 보안 규칙상 미인증 쓰기가 허용된다. **변경 전 반드시 백업 JSON을 먼저 저장**한다 (`scripts/backup-*.json` 관례).
- Hot Updater OTA 백엔드는 별도 프로젝트 `useless-ota` — 그 admin 키로는 앱 Firestore에 쓸 수 없다.
- **추천 카드 사진 후보 제안** `[기획]` `scripts/suggest-feed-content-image.mjs` — TourAPI KorService2로 박지 이름·좌표에 맞는 **`Type1` 이미지 후보를 조회해 목록으로 출력**한다(`searchKeyword2` → `detailImage2` → 이미지 단위 `Type1` 필터 → 거리 검증). **Firestore에 쓰지 않는다** — `feed-content` 쓰기는 admin 전용이고 채택은 사람이 CMS에서 한다(DM-27). 키는 저장소 루트 `.env`의 **`TOUR_API_KEY`**(`EXPO_PUBLIC_` 접두사 금지 — 번들에 인라인된다). 규칙은 [CampSite.md](CampSite.md) CS-10.
- **추천 박지 대기열 적재** `[제안]` — 웹 레포 `scripts/queue-feed-content.mjs`가 검토를 마친 `pool.json`을 `feed-content`에 `published: false` + `rotationState: 'queued'`로 넣는다. `feed-content` 쓰기는 admin 전용이라 클라이언트 SDK가 아니라 **firebase-tools 소유자 OAuth 토큰 + Firestore REST**로 쓴다. DRY-RUN이 기본이고 `--apply`에서만 쓰며, 쓰기 전 `feed-content` 전체를 백업 JSON으로 저장한다. 발행·내림은 스크립트가 아니라 스케줄 함수 몫이다(DM-27 "주간 자동 교체").
- **`/camp-spot`은 기본 보안 규칙상 클라이언트 쓰기가 막혀 있다** — 시드·백필 스크립트는 `permission-denied`를 잡아 콘솔에서 규칙을 임시 허용하라는 안내를 내고 정상 종료한다(`seed-camp-spots.mjs`·`backfill-camp-spot-city.mjs` 관례). 적재 후 규칙을 원복한다.

## 8. 미해결 질문

- 탈퇴 시 댓글(`gear-comments`)·박지 유저 후기(`camp-spot-user-review` DM-20)는 남는다 — 완전 삭제 정책은 [Auth.md](Auth.md) AU-8 미해결 질문 참조.
- **`feed-content`(DM-27) 보안 규칙 배포 확인** — 읽기 공개는 **확정**(2026-08-15 사용자 확정)이나, 규칙은 콘솔 관리라 실제 배포된 규칙이 그와 일치하는지 이 레포에서 확인 불가. 쓰기 admin(운영자) 전용 구성과 웹 CMS(AdminView)가 어떤 인증으로 쓰기를 할지(admin SDK 경유 서버·특정 uid 허용 등)를 구현 전 확인 필요 — [Home.md](Home.md) HM-11·HM-12.
- **추천 카드 사진(DM-27) 재검증 주기 미정** `[기획]` — URL 직접 참조라 원본이 사라지거나 핫링크가 막히면 밴드가 조용히 폴백된다(화면은 정상이지만 사진이 사라진다). 실패율은 Storage 사본 승격 조건(DM-17 ③, 5%)의 기준값이므로 **언제·어떻게 재검증할지**(수동 재실행 vs 주기 배치, HEAD 샘플링 범위)를 정해야 한다. 고캠핑 스냅샷 갱신 주기가 미정인 것과 같은 성격의 운영 항목이다([CampSite.md](CampSite.md) §8).
- **레거시 `camp-spot.imageUrl`의 라이선스 유형 미확인** `[기획]` — 고캠핑 `firstImageUrl`·큐레이션 수동 입력으로 이미 들어간 값들은 **이미지 단위 `cpyrhtDivCd`를 확인한 적이 없다**(고캠핑 `basedList` 응답에는 그 필드 자체가 없다). 박지 상세가 이 값을 계속 렌더하고 있으므로 **표시 조건을 어떻게 걸지가 미해결**이다 — 유형 미확인 값을 계속 보여줄지, 확인된 것만 남길지, 전수 확인이 가능한지(건수 실측 필요). 상세는 크롭하지 않으므로 변경금지(`Type3`)여도 표시 자체는 성립할 수 있어, 카드(크롭)와 같은 기준을 그대로 적용할 필요는 없다 — 결정 전까지 **현행 표시를 유지**한다([CampSite.md](CampSite.md) CS-10).
- **커뮤니티 신고만 제공하는 심사 위험** `[제안]` — 사용자 결정으로 자동 필터·사전 검수·사용자 차단·별도 운영 도구를 MVP에서 제외했다. 신고는 Firebase 콘솔에서 수동 처리한다. Apple App Review Guideline 1.2의 필터링·차단 요구와 차이가 있어 iOS 심사 보완 가능성이 있으며, 필요 시 [Community.md](Community.md) CM-10을 먼저 개정한다.
- **커뮤니티 Storage 규칙 배포** `[제안]` — 이 레포에는 Storage 규칙 파일이 없고 기존 루트 규칙의 미인증 목록 허용 이력이 있다(§1). 개인 장비 경로는 소유자 전용, 커뮤니티 경로는 게시 상태 기반 공개 읽기로 분리한 실제 콘솔 규칙을 구현 전에 확인해야 한다.
- ~~**`camp-spot`(DM-17) 등록 시각 필드 부재** — 홈 새로운 박지 섹션의 "최근 등록순"에 쓸 필드가 없다(`updatedAt`은 재시드마다 갱신). `createdAt` 추가·백필 여부 미확정.~~ — **자동 소스 폐기로 해소(2026-08-15)**: 홈 섹션이 운영자 추천(`feed-content`, [Home.md](Home.md) HM-11)으로 전환돼 정렬은 `publishedAt`이 담당한다. `camp-spot`에 등록 시각 필드를 더할 이유가 없어졌다.
- ~~`bag` 목록 조회(`where('__name__', 'in', bagIds)`)는 Firestore `in` 절 30개 제한의 영향권~~ → DM-25로 규칙화(청크 분할). 배낭 목록은 [Bag.md](Bag.md) BAG-1, 장비 상세의 함께한 여행 타임라인은 [GearDetail.md](GearDetail.md) GD-10, 배낭 장비는 [BagDetail.md](BagDetail.md) BD-1에서 해소.
