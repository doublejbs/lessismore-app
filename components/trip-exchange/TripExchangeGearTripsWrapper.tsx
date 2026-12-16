import { FC, useEffect, useState } from 'react';
import { observer } from 'mobx-react-lite';
import { useLocalSearchParams } from 'expo-router';
import TripExchangeDispatcher from '@/model/trip-exchange/TripExchangeDispatcher';
import TripExchangeGearTrips from '@/model/trip-exchange/TripExchangeGearTrips';
import app from '@/model/app/App';
import TripExchangeGearTripsView from './TripExchangeGearTripsView';

// 장비별 여행(TX-10) 래퍼 — 라우트 파라미터(카탈로그 장비 id)로 도메인 객체를 1회 만든다.
const TripExchangeGearTripsWrapper: FC = () => {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const [gearTrips] = useState(() =>
    TripExchangeGearTrips.from(TripExchangeDispatcher.new(), app.getGearStore()!, id)
  );

  useEffect(() => {
    void gearTrips.initialize();
  }, [gearTrips]);

  return <TripExchangeGearTripsView gearTrips={gearTrips} />;
};

export default observer(TripExchangeGearTripsWrapper);
