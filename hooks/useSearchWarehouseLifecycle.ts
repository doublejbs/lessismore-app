import { useEffect } from 'react';
import SearchWarehouse from '@/model/search/SearchWarehouse';

/** 화면이 사라지면 검색 모델의 로그인 구독과 대기 중인 검색을 거둔다. 이펙트가 다시 돌면 이어서 구독한다. */
const useSearchWarehouseLifecycle = (searchWarehouse: SearchWarehouse) => {
  useEffect(() => {
    searchWarehouse.activate();

    return () => {
      searchWarehouse.dispose();
    };
  }, [searchWarehouse]);
};

export default useSearchWarehouseLifecycle;
