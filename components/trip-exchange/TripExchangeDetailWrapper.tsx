import { FC, useEffect, useState } from 'react';
import { observer } from 'mobx-react-lite';
import { useLocalSearchParams } from 'expo-router';
import TripExchangeDetail from '@/model/trip-exchange/TripExchangeDetail';
import TripExchangeDetailSource from '@/model/trip-exchange/TripExchangeDetailSource';
import TripExchangeDispatcher from '@/model/trip-exchange/TripExchangeDispatcher';
import TripExchangeDetailView from './TripExchangeDetailView';

const toDetailSource = (value: string | undefined): TripExchangeDetailSource => {
  if (value === TripExchangeDetailSource.List || value === TripExchangeDetailSource.Gear) {
    return value;
  }

  // 앱 안에서 연 경로는 `source`를 넘긴다 — 없으면 딥링크·웹 링크로 들어온 것이다(TX-7).
  return TripExchangeDetailSource.Deeplink;
};

// 여행 상세(TX-5) 래퍼 — 라우트 파라미터로 도메인 객체를 1회 만든다.
const TripExchangeDetailWrapper: FC = () => {
  const { id = '', source } = useLocalSearchParams<{ id: string; source?: string }>();
  const [detail] = useState(() =>
    TripExchangeDetail.from(TripExchangeDispatcher.new(), id, toDetailSource(source))
  );

  useEffect(() => {
    void detail.initialize();
  }, [detail]);

  return <TripExchangeDetailView detail={detail} />;
};

export default observer(TripExchangeDetailWrapper);
