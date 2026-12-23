import { observer } from 'mobx-react-lite';
import CommunityWrapper from '@/components/community/feed/CommunityWrapper';
import { isOverseasEdition } from '@/model/l10n/AppEdition';

// 해외판은 커뮤니티 탭이 없다(L10N-15) — 홈으로 옮기는 일은 탭 레이아웃이 맡고, 여기서는 그리지만 않는다.
const CommunityTabPage = () => {
  if (isOverseasEdition()) {
    return null;
  }

  return <CommunityWrapper />;
};

export default observer(CommunityTabPage);
