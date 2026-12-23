import { Platform } from 'react-native';
import { observer } from 'mobx-react-lite';
import CampSiteMapWrapper from '@/components/camp-site/CampSiteMapWrapper';
import { isOverseasEdition } from '@/model/l10n/AppEdition';

// 지도 탭(CS-1). 웹은 네이티브 지도 SDK 미지원이라 탭 자체를 숨기지만,
// 직접 진입 시를 대비해 최소 방어로 아무것도 렌더하지 않는다.
// 해외판도 탭이 없다(L10N-15) — 홈으로 옮기는 일은 탭 레이아웃이 맡고, 여기서는 그리지만 않는다.
const MapTabPage = () => {
  if (Platform.OS === 'web' || isOverseasEdition()) {
    return null;
  }

  return <CampSiteMapWrapper />;
};

export default observer(MapTabPage);
