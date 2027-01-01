import { useState } from 'react';
import { useRouter } from 'expo-router';
import SearchWarehouse from '@/model/search/SearchWarehouse';
import Bag from '@/model/bag/Bag';
import Feed from '@/model/feed/Feed';
import { observer } from 'mobx-react-lite';
import SearchPageView from '@/components/search-page/SearchPageView';
import { GearAddContext } from '@/model/gear/GearAddContext';
import GearAddMode from '@/model/gear/GearAddMode';
import useSearchTabBack from '@/hooks/useSearchTabBack';
import useSearchWarehouseLifecycle from '@/hooks/useSearchWarehouseLifecycle';

// SR-3: 창고·홈의 `검색으로 추가`로 연 탐색 화면은 배낭 담기 모달 없이 창고에만 담는다.
const WAREHOUSE_ADD_CONTEXT: GearAddContext = {
  mode: GearAddMode.Warehouse,
  isSearchTab: true,
};

const SearchPage = () => {
  const router = useRouter();
  const [searchWarehouse] = useState(() => SearchWarehouse.new(router));
  const [bag] = useState(() => Bag.new());
  // 피드 필터 상태를 검색과 공유하기 위해 피드 도메인 객체를 탭 수준에서 생성한다(FD-3 검색 승계).
  const [feed] = useState(() => Feed.new(router));
  // 창고·홈 위에 열린 탐색 화면에서만 값이 있다(SR-13).
  const handlePressBack = useSearchTabBack();

  useSearchWarehouseLifecycle(searchWarehouse);

  return (
    <SearchPageView
      searchWarehouse={searchWarehouse}
      bag={bag}
      feed={feed}
      onPressBack={handlePressBack}
      gearAddContext={handlePressBack ? WAREHOUSE_ADD_CONTEXT : undefined}
    />
  );
};

export default observer(SearchPage);
