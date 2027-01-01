import { useRouter } from 'expo-router';
import app from '@/model/app/App';

/**
 * 창고의 `장비 추가` 진입 동작(GE-8).
 *
 * 하단 플로팅 `장비 추가`(`AddButtonView`, WH-7)가 쓴다. 로그인 게이트·계측·목적지를 한 곳에 둔다.
 */
const useGearAddAction = () => {
  const router = useRouter();

  return () => {
    app.getAnalyticsManager()?.logClick('gear_add');

    if (app.getFirebase().isLoggedIn()) {
      // GE-8: 검색/직접 선택 시트로 진입(창고 컨텍스트).
      router.push('/gear-add-options');
    } else {
      app.getLogInAlertManager()?.show();
    }
  };
};

export default useGearAddAction;
