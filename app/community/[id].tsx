import CommunityDetailWrapper from '@/components/community/detail/CommunityDetailWrapper';
import OverseasRouteGuardView from '@/components/l10n/OverseasRouteGuardView';

const CommunityDetailRoute = () => {
  return (
    <OverseasRouteGuardView>
      <CommunityDetailWrapper />
    </OverseasRouteGuardView>
  );
};

export default CommunityDetailRoute;
