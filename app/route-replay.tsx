import RouteReplayWrapper from '@/components/route-replay/RouteReplayWrapper';
import OverseasRouteGuardView from '@/components/l10n/OverseasRouteGuardView';

// 3D 코스 리플레이 — 코스·운동 기록을 3D 지형 위에서 따라간다(RR-2).
const RouteReplayScreen = () => {
  return (
    <OverseasRouteGuardView>
      <RouteReplayWrapper />
    </OverseasRouteGuardView>
  );
};

export default RouteReplayScreen;
