import CommunityMyPostsWrapper from '@/components/community/my-posts/CommunityMyPostsWrapper';
import OverseasRouteGuardView from '@/components/l10n/OverseasRouteGuardView';

const CommunityMyPostsRoute = () => {
  return (
    <OverseasRouteGuardView>
      <CommunityMyPostsWrapper />
    </OverseasRouteGuardView>
  );
};

export default CommunityMyPostsRoute;
