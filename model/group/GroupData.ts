import { RouteData } from '@/model/route/RouteData';
import GroupMemberRole from './GroupMemberRole';
import PointType from '@/model/point/PointType';

// DM-29 그룹 문서 스키마의 타입 표현.
// `exactOptionalPropertyTypes`가 켜져 있으므로 옵셔널 필드는 값이 없으면 키를 생략한다.

export interface GroupData {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  ownerId: string;
  memberIds: string[];
  memberCount: number;
  campSpotId?: string;
  destinationName?: string;
  meetingNote?: string;
  inviteEnabled: boolean;
  pointCount: number;
  routeCount: number;
  createdAt: Date;
  updatedAt: Date;
  // 역인덱스(users/{uid}/groups)로만 만든 요약본인지 — 요약본은 memberIds·카운트가 비어 있다.
  summary?: boolean;
  // 역인덱스가 들고 있는 "내 배낭 연결 여부"(GRP-1 목록 행). 그룹 문서에는 없는 값이다.
  hasMyBag?: boolean;
  // 역인덱스가 들고 있는 "내가 연결한 배낭 ID"(GRP-5 한 배낭 = 한 그룹). 그룹 문서에는 없는 값이다.
  myBagId?: string;
}

export interface GroupMemberData {
  uid: string;
  nickname: string;
  role: GroupMemberRole;
  bagId?: string;
  joinedAt: Date;
}

export interface GroupBagSnapshotGear {
  // 카탈로그 장비만 id를 싣는다 — 사용자 정의 장비 문서 ID는 싣지 않는다(DM-28·DM-29 제외 목록).
  gearId?: string;
  company: string;
  name: string;
  // 한 개 무게(g).
  weight: number;
  category: string;
  // 2개 이상일 때만 있다(GQ-7).
  quantity?: number;
}

// 스냅샷의 "내용" — Firestore에 쓰기 전 빌더가 만드는 모양(syncedAt은 서버 시각이라 쓰기 시점에 붙인다).
export interface GroupBagSnapshotContent {
  bagId: string;
  name: string;
  startDate?: string;
  endDate?: string;
  destinationName?: string;
  totalWeight: number;
  itemCount: number;
  gears: GroupBagSnapshotGear[];
}

export interface GroupBagSnapshot extends GroupBagSnapshotContent {
  // 문서 ID(uid). Firestore 필드로는 저장하지 않고 읽을 때 채운다.
  uid: string;
  syncedAt: Date;
}

export interface GroupPointData {
  id: string;
  type: PointType;
  latitude: number;
  longitude: number;
  title: string;
  description?: string;
  authorId: string;
  authorName: string;
  createdAt: Date;
  updatedAt: Date;
}

// 그룹 코스(DM-29). 공통 필드는 `RouteData`(DM-29·DM-30 공용)에 있고 여기에 작성자만 더한다 —
// 그룹은 여럿이 올리므로 누가 올렸는지가 필요하다(배낭 코스에는 없다, DM-30).
export interface GroupRouteData extends RouteData, Partial<GroupRouteSource> {
  authorId: string;
  authorName: string;
}

/**
 * 배낭 코스를 `그룹에 올리기`로 복사했을 때의 원본 참조(DM-29 `sourceBagId`·`sourceBagRouteId`).
 * 배낭 코스 화면이 같은 코스를 두 번 보여 주지 않으려고 쓴다(BD-11 중복 접기). GPX를 직접 올린
 * 그룹 코스엔 없다 — 둘은 항상 함께 있거나 함께 없다.
 */
export interface GroupRouteSource {
  sourceBagId: string;
  sourceBagRouteId: string;
}

// users/{uid}/groups/{groupId} — 목록 조회용 역인덱스(DM-29).
// DM-29 표의 name/startDate/endDate/role/joinedAt에 더해 GRP-1 목록 행이 요구하는
// 여행지·멤버 수·내 배낭 연결 여부를 함께 싣는다. 그룹 문서를 N번 읽지 않기 위해서다.
export interface GroupIndexData {
  groupId: string;
  name: string;
  startDate: string;
  endDate: string;
  role: GroupMemberRole;
  joinedAt: Date;
  ownerId: string;
  memberCount: number;
  campSpotId?: string;
  destinationName?: string;
  hasBag: boolean;
  // 연결한 배낭 ID(DM-29 역인덱스). 배낭이 바뀌었을 때 어느 그룹 스냅샷을 다시 써야 하는지를
  // 그룹 문서를 읽지 않고 알기 위한 값이다(GRP-5 갱신 시점 ①②).
  bagId?: string;
}

export interface GroupCreateInput {
  name: string;
  startDate: string;
  endDate: string;
  campSpotId?: string;
  destinationName?: string;
}

export interface GroupPatch {
  name?: string;
  startDate?: string;
  endDate?: string;
  // null이면 여행지 연결을 끊는다(키 제거).
  campSpotId?: string | null;
  destinationName?: string | null;
  meetingNote?: string | null;
  inviteEnabled?: boolean;
}

export interface GroupPointInput {
  type: PointType;
  latitude: number;
  longitude: number;
  title: string;
  description?: string;
}

export interface GroupPointPatch {
  type?: PointType;
  title?: string;
  description?: string | null;
}
