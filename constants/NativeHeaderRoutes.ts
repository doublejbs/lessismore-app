// 검색 시트(`/search` 모달) 안에서도 열릴 수 있고, iOS 네이티브 헤더를 화면 안에서 켜는 라우트.
// 모달 위에 푸시된 화면은 네이티브 스택이 모달로 띄우는데, 모달에서 헤더 표시가 바뀌면 화면이 통째로
// 다시 마운트돼 상태를 잃는다(react-native-screens 경고). 데이터를 다 읽은 뒤 헤더를 켜는 화면은
// 재마운트 → 다시 로딩을 반복해 빈 화면이 된다. 그래서 헤더를 처음부터 켠 채로 연다(GD-15).
export const NATIVE_HEADER_ROUTES = [
  'gear-detail/[id]/index',
  'gear-edit/[id]/index',
  'reply/[id]/index',
  'reply/[id]/[commentId]/index',
  'reply/[id]/[commentId]/edit/index',
  'bag/[id]/index',
  'bag/[id]/edit',
  'bag/[id]/packing',
  'bag/[id]/memo',
  'bag/[id]/activity',
  'bag/[id]/weather',
  'bag/[id]/route',
  'useless/[id]/index',
  'gear-role/[id]',
  'group/new',
  'group/[id]',
  'group/[id]/edit',
  'group/[id]/member/[uid]',
  'group/[id]/map',
  'route-replay',
  'camp-site-page/[id]',
  'warehouse/index',
] as const;

// 위 라우트를 품을 수 있는 모달 라우트(`app/_layout.tsx`의 presentation이 modal·fullScreenModal).
const SHEET_ROUTES: readonly string[] = ['search', 'onboarding-trip'];

// 이 화면 아래에 모달이 깔려 있는가 — 그러면 이 화면도 시트로 뜬다.
export const isRouteInSheet = (
  routes: readonly { key: string; name: string }[],
  routeKey: string
): boolean => {
  const index = routes.findIndex(route => route.key === routeKey);

  return routes
    .slice(0, Math.max(index, 0))
    .some(route => SHEET_ROUTES.includes(route.name));
};
