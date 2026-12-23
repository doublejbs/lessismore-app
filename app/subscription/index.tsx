import SubscriptionWrapper from '@/components/subscription/SubscriptionWrapper';
import OverseasRouteGuardView from '@/components/l10n/OverseasRouteGuardView';

// SUB-2: `useless 플러스` 구독 화면(전체 화면 모달). 진입은 설정(정보 탭) `useless 플러스` 행과 오프라인 타일 게이트(SUB-11)다.
// 진입점은 `from` 파라미터로 받는다(`openSubscription`).
const SubscriptionPage = () => {
  return (
    <OverseasRouteGuardView>
      <SubscriptionWrapper />
    </OverseasRouteGuardView>
  );
};

export default SubscriptionPage;
