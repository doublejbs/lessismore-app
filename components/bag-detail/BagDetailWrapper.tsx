import { FC, useEffect, useState } from 'react';
import BagDetail from '@/model/bag-detail/BagDetail';
import { observer } from 'mobx-react-lite';
import BagDetailView from '@/components/bag-detail/BagDetailView';
import { useLocalSearchParams, useRouter } from 'expo-router';

const BagDetailWrapper: FC = () => {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [bagDetail] = useState(() => BagDetail.from(router, id ?? ''));

  // OF-3: 마운트 동안 연결 변화를 따라 서버 데이터 ↔ 저장본을 바꿔 그린다.
  // BW-3·GQ-2: 나누기·담기 화면을 떠난 뒤 끝난 저장도 이때 따라간다.
  useEffect(() => {
    bagDetail.startNetworkWatch();
    bagDetail.startSaveWatch();

    return () => {
      bagDetail.dispose();
    };
  }, [bagDetail]);

  return <BagDetailView bagDetail={bagDetail} />;
};

export default observer(BagDetailWrapper);
