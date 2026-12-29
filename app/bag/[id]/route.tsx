import BagRouteWrapper from '@/components/bag-route/BagRouteWrapper';
import OverseasRouteGuardView from '@/components/l10n/OverseasRouteGuardView';

// 배낭 코스(GPX) 화면 — 지도·목록·고도 그래프 (BD-11). 해외판에서는 열지 않는다(L10N-15).
const BagRouteScreen = () => {
  return (
    <OverseasRouteGuardView>
      <BagRouteWrapper />
    </OverseasRouteGuardView>
  );
};

export default BagRouteScreen;
