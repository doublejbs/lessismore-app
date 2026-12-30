import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { observer } from 'mobx-react-lite';
import BagTemplateDetail from '@/model/bag-template/BagTemplateDetail';
import BagTemplateDetailView from './BagTemplateDetailView';

// BT-4 3단 래퍼의 도메인 생성 지점. 라우트는 이 래퍼만 렌더한다.
const BagTemplateDetailWrapper = () => {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [detail] = useState(() => BagTemplateDetail.from(router, id ?? ''));

  // 편집 화면을 떠난 뒤 끝난 저장을 마운트 동안 따라간다(GQ-2).
  useEffect(() => {
    detail.startSaveWatch();

    return () => {
      detail.dispose();
    };
  }, [detail]);

  return <BagTemplateDetailView detail={detail} />;
};

export default observer(BagTemplateDetailWrapper);
