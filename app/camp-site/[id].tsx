import CampSiteDetailWrapper from '@/components/camp-site/CampSiteDetailWrapper';
import OverseasRouteGuardView from '@/components/l10n/OverseasRouteGuardView';

const CampSiteDetailRoute = () => {
  return (
    <OverseasRouteGuardView>
      <CampSiteDetailWrapper />
    </OverseasRouteGuardView>
  );
};

export default CampSiteDetailRoute;
