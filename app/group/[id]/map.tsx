import GroupMapWrapper from '@/components/group/map/GroupMapWrapper';
import OverseasRouteGuardView from '@/components/l10n/OverseasRouteGuardView';

// 그룹 지도 (GRP-9·GRP-10). 해외판에서는 열지 않는다(L10N-15).
const GroupMapRoute = () => {
  return (
    <OverseasRouteGuardView>
      <GroupMapWrapper />
    </OverseasRouteGuardView>
  );
};

export default GroupMapRoute;
