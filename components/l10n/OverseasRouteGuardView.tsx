import { FC, ReactNode, useEffect } from 'react';
import { observer } from 'mobx-react-lite';
import { useIsFocused, useRouter } from 'expo-router';
import { isOverseasEdition } from '@/model/l10n/AppEdition';

interface Props {
  children: ReactNode;
}

/**
 * 해외판에서 숨긴 스택 화면의 직접 진입 가드(L10N-15) — 딥링크·푸시·공유 링크로 들어오면 화면을 그리지 않고 홈 탭으로 보낸다.
 *
 * `replace`가 아니라 `dismissTo`인 이유: 스택 아래에 탭이 있으면 그 탭으로 돌아가고, 없으면(콜드스타트) 지금 화면을
 * 갈아 끼운다. `replace`는 탭 화면을 한 벌 더 쌓는다. 어느 쪽이든 뒤로 가기로 숨긴 화면에 돌아오지 않는다.
 * 포커스된 화면만 움직인다 — 다른 화면에 덮인 채 언어가 바뀌면 다시 보일 때 옮긴다.
 */
const OverseasRouteGuardView: FC<Props> = ({ children }) => {
  const router = useRouter();
  const isFocused = useIsFocused();
  const isOverseas = isOverseasEdition();

  useEffect(() => {
    if (isOverseas && isFocused) {
      router.dismissTo('/');
    }
  }, [isFocused, isOverseas, router]);

  if (isOverseas) {
    return null;
  }

  return <>{children}</>;
};

export default observer(OverseasRouteGuardView);
