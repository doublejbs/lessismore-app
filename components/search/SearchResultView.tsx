import { observer } from 'mobx-react-lite';
import { FC, useCallback, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { EdgeInsets, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { AcgLayout } from '@/constants/DesignTokens';
import {
  FLOATING_ACTION_BOTTOM_OFFSET,
  getFloatingActionBottom,
} from '@/constants/FloatingAction';
import SearchWarehouse from '@/model/search/SearchWarehouse';
import Bag from '@/model/bag/Bag';
import { GearAddContext } from '@/model/gear/GearAddContext';
import GearAddMode from '@/model/gear/GearAddMode';
import SearchEmptySource from '@/model/search/SearchEmptySource';
import SearchEmptyButtonVariant from '@/model/search/SearchEmptyButtonVariant';
import Feed from '@/model/feed/Feed';
import app from '@/model/app/App';
import FeedView from '../feed/FeedView';
import FeedFilterBarView from '../feed/FeedFilterBarView';
import SearchResultContentView from './SearchResultContentView';
import SearchEmptyCustomAddView from './SearchEmptyCustomAddView';
import SearchLoadFailedView from './SearchLoadFailedView';
import SearchCustomAddFloatingButtonView from './SearchCustomAddFloatingButtonView';
import useSearchEmptyCustomAdd from './useSearchEmptyCustomAdd';

// SR-12: 결과 플로팅 버튼의 계측 이름 — SR-11 빈 상태(`search_empty_custom_add`)와 나눠 어느 자리가 쓰이는지 본다.
const LIST_CUSTOM_ADD_CLICK_ELEMENT = 'search_list_custom_add';

interface Props {
  searchWarehouse: SearchWarehouse;
  bag: Bag;
  feed?: Feed;
  gearAddContext?: GearAddContext | undefined;
  children?: React.ReactNode;
}

const getCustomAddOptions = (gearAddContext: GearAddContext | undefined) => {
  if (gearAddContext?.isSearchTab) {
    return { source: SearchEmptySource.Feed };
  }

  switch (gearAddContext?.mode) {
    case GearAddMode.Bag: {
      return { source: SearchEmptySource.Bag, bagId: gearAddContext.bagId };
    }
    case GearAddMode.Warehouse:
    case GearAddMode.Pick: {
      return { source: SearchEmptySource.Warehouse };
    }
    default: {
      return { source: SearchEmptySource.Feed };
    }
  }
};

/**
 * SR-12 플로팅 버튼의 키보드 없을 때 하단 위치(이 뷰 바닥 기준).
 *
 * - 탐색 탭(컨텍스트 없음·`isSearchTab`): 배낭 `추가`(`BagAddView`)와 **같은 셈**
 *   (`getFloatingActionBottom`)을 그대로 쓴다 — 탭을 옮겨도 우측 하단 추가 버튼의 높이가 같아야 한다.
 *   두 화면 모두 iOS는 하단 세이프에어리어를 뺀 edge-to-edge `Layout`이라(`SearchPageView` IOS_EDGES) 기준이 같다.
 * - `/search` 모달: `Layout`·탭바 없이 시트 바닥까지 그린다 → 세이프에어리어 + 같은 간격(플랫폼 공통).
 */
const getFloatingButtonBottom = (
  gearAddContext: GearAddContext | undefined,
  insets: EdgeInsets
) => {
  if (gearAddContext && !gearAddContext.isSearchTab) {
    return insets.bottom + FLOATING_ACTION_BOTTOM_OFFSET;
  }

  return getFloatingActionBottom(insets.bottom);
};

const SearchResultView: FC<Props> = ({
  searchWarehouse,
  bag,
  feed,
  gearAddContext,
  children,
}) => {
  const keyword = searchWarehouse.getKeyword();
  const isEmpty = searchWarehouse.isEmpty();
  const isFailed = searchWarehouse.isFailed();
  const canLoadMore = searchWarehouse.canLoadMore();
  const result = searchWarehouse.getResult();
  const insets = useSafeAreaInsets();
  // SR-12: 플로팅 버튼 높이(+간격). 결과 그리드 끝 여백에 더해 마지막 줄 장비의 `+`가 버튼에 가리지 않게 한다.
  const [floatingButtonHeight, setFloatingButtonHeight] = useState(0);
  // SR-11: 컨텍스트 미지정·`isSearchTab` = 탐색 탭, Warehouse = `/search` 폴백, Bag = `/search?bagId=`.
  const customAddOptions = getCustomAddOptions(gearAddContext);
  const handlePressCustomAdd = useSearchEmptyCustomAdd(customAddOptions);
  // SR-12: 결과 플로팅 버튼은 목적지·게이트가 같고 계측 이름만 나눈다(어느 자리가 쓰이는지 보려고).
  const handlePressListCustomAdd = useSearchEmptyCustomAdd({
    ...customAddOptions,
    clickElement: LIST_CUSTOM_ADD_CLICK_ELEMENT,
  });

  /**
   * SR-1: 화면 포커스 복귀 시 보유 배지를 맞춘다. 받아 둔 목록과 스크롤 자리는 그대로 둔다.
   *
   * **결과 뷰가 아니라 이 컴포넌트가 갖는다.** 이 컴포넌트는 키워드·결과 유무와 무관하게 검색
   * 화면이 떠 있는 동안 계속 마운트돼 있어 포커스가 바뀔 때만 실행된다. 결과 뷰에 두면
   * 빈 상태 ↔ 결과 전환마다 다시 돌아 타이핑 중 화면이 깜빡였다.
   */
  useFocusEffect(
    useCallback(() => {
      void searchWarehouse.refreshOnFocus();
    }, [searchWarehouse])
  );

  const handleLoadMore = () => {
    void searchWarehouse.searchMore();
  };

  const handleRetry = () => {
    void searchWarehouse.executeSearch();
  };

  // FD-2: 키워드가 없으면 검색 홈(SR-6) 대신 장비 피드를 렌더한다.
  // 피드는 자체 여백을 관리하므로 20px 패딩 컨테이너를 우회해 전체 폭으로 렌더한다.
  // 탐색 탭은 필터 상태 유지를 위해 상위에서 공유하는 feed를 내려준다(FD-3 검색 승계).
  if (!keyword.length) {
    return (
      <FeedView
        bag={bag}
        searchWarehouse={searchWarehouse}
        {...(feed ? { feed } : {})}
        gearAddContext={gearAddContext}
      />
    );
  }

  // SR-12: 결과 그리드가 그려지는 동안과 검색에 실패했을 때(SQ-7)만 플로팅 버튼을 띄운다. 결과 유무로만 갈라 디바운스·요청 중
  // 직전 결과가 남아 있는 구간에도 그대로 두고(깜빡임 방지), 0건 빈 상태(SR-11)와 담기 모드(OB-13)엔 두지 않는다.
  // 패딩 없는 바깥 컨테이너에 띄운다 — 오른쪽을 화면 패딩에 맞춰 그리드 정렬선과 같게 한다.
  const isEmptyStateShown = isEmpty && searchWarehouse.isSettled();
  const isCustomAddButtonShown =
    !isEmptyStateShown &&
    keyword.trim().length > 0 &&
    (result.length > 0 || isFailed) &&
    gearAddContext?.mode !== GearAddMode.Pick;

  const render = () => {
    switch (true) {
      // 빈 상태 문구는 **검색이 끝난 뒤에만** 띄운다(`isSettled`) — 디바운스 대기 중이거나
      // 요청이 진행 중일 때의 빈 결과는 "없다"는 뜻이 아니다.
      case isEmptyStateShown: {
        // SR-11: 검색어가 있으면 피드(`인기 순위` 라임 포함)가 내려가 있어 빈 상태 버튼이
        // 이 화면의 유일한 액션이다 — 라임 주 액션으로 둔다.
        return (
          <SearchEmptyCustomAddView
            query={keyword}
            variant={SearchEmptyButtonVariant.Primary}
            onPressAdd={
              gearAddContext?.mode === GearAddMode.Pick
                ? undefined
                : handlePressCustomAdd
            }
          />
        );
      }
      case isFailed: {
        return (
          <View style={styles.failedContainer}>
            <SearchLoadFailedView
              message={app.getL10n().t('search.loadFailed')}
              onRetry={handleRetry}
            />
          </View>
        );
      }
      default: {
        return (
          <SearchResultContentView
            result={result}
            canLoadMore={canLoadMore}
            handleLoadMore={handleLoadMore}
            searchWarehouse={searchWarehouse}
            bag={bag}
            gearAddContext={gearAddContext}
            extraBottomPadding={isCustomAddButtonShown ? floatingButtonHeight : 0}
          >
            {children}
          </SearchResultContentView>
        );
      }
    }
  };

  // 검색 승계(SR-1): 검색 결과 위에도 필터 바를 유지 노출한다(정렬은 검색 미적용이라 숨김).
  return (
    <View style={styles.resultContainer}>
      {feed ? <FeedFilterBarView feed={feed} showSort={false} /> : null}
      <View style={styles.container}>{render()}</View>
      {isCustomAddButtonShown ? (
        <SearchCustomAddFloatingButtonView
          query={keyword}
          onPressAdd={handlePressListCustomAdd}
          bottomClearance={getFloatingButtonBottom(gearAddContext, insets)}
          onHeightChange={setFloatingButtonHeight}
        />
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  resultContainer: {
    flex: 1,
  },
  container: {
    flex: 1,
    // 피드 그리드와 같은 값(FD-2) — 검색어를 넣는 순간 좌우 여백이 달라지면 목록이 흔들린다.
    paddingHorizontal: AcgLayout.screenPadding,
  },
  // 키보드가 올라와 있어도 가리지 않게 가운데가 아니라 위쪽에 둔다(`SearchEmptyCustomAddView`와 같은 자리).
  failedContainer: {
    paddingVertical: 48,
  },
  flatListContent: {
    flexGrow: 1,
    paddingBottom: 80,
  },
  skeletonContainer: {
    marginTop: 10,
  },
});

export default observer(SearchResultView);
