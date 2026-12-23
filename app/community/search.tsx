import CommunitySearchWrapper from '@/components/community/search/CommunitySearchWrapper';
import OverseasRouteGuardView from '@/components/l10n/OverseasRouteGuardView';

const CommunitySearchRoute = () => {
  return (
    <OverseasRouteGuardView>
      <CommunitySearchWrapper />
    </OverseasRouteGuardView>
  );
};

export default CommunitySearchRoute;
