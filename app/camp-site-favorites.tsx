import CampSiteFavoritesWrapper from '@/components/camp-site/CampSiteFavoritesWrapper';
import OverseasRouteGuardView from '@/components/l10n/OverseasRouteGuardView';

// 즐겨찾기 리스트 시트(CS-9) — 기본 40% 높이(sheetInitialDetentIndex: 1)로 뜨는 formSheet 라우트.
const CampSiteFavoritesRoute = () => {
  return (
    <OverseasRouteGuardView>
      <CampSiteFavoritesWrapper />
    </OverseasRouteGuardView>
  );
};

export default CampSiteFavoritesRoute;
