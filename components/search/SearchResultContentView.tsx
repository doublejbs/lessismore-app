import { FC, useCallback, useMemo } from 'react';
import {
  FlatList,
  ListRenderItemInfo,
  StyleSheet,
  View,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Gear from '@/model/gear/Gear';
import SearchWarehouse from '@/model/search/SearchWarehouse';
import { observer } from 'mobx-react-lite';
import Bag from '@/model/bag/Bag';
import { GearAddContext } from '@/model/gear/GearAddContext';
import FeedGridCellView from '@/components/feed/FeedGridCellView';
import FeedSkeletonView from '@/components/feed/FeedSkeletonView';
import { AcgLayout } from '@/constants/DesignTokens';
import AdPlacement from '@/model/ads/AdPlacement';
import AdListEntryKind from '@/model/ads/AdListEntryKind';
import SearchResultEntryKind from '@/model/search/SearchResultEntryKind';
import {
  SearchResultEntry,
  insertSearchCustomAddEntry,
} from '@/model/search/SearchResultEntry';
import FeedAdCellView from '@/components/ads/FeedAdCellView';
import useAdSlotListState from '@/components/ads/useAdSlotListState';
import SearchListCustomAddCellView from './SearchListCustomAddCellView';

// SR-2: 피드 그리드(FD-2)와 **같은 간격**을 쓴다. 같은 탭 안에서 키워드 유무로만 갈리는 목록이라
// 간격이 다르면 검색어를 넣는 순간 레이아웃이 흔들린다.
const COLUMN_GAP = 16;
const ROW_GAP = 24;

const COLUMN_COUNT = 2;

interface Props {
  result: Gear[];
  canLoadMore: boolean;
  handleLoadMore: () => void;
  searchWarehouse: SearchWarehouse;
  bag: Bag;
  gearAddContext?: GearAddContext | undefined;
  // SR-12: 결과 그리드 안 `직접 추가` 칸의 동작. 없으면 칸을 끼우지 않는다.
  onPressCustomAdd?: ((query: string) => void) | undefined;
  children?: React.ReactNode;
}

// SR-2: 검색 결과를 피드와 **같은 2열 그리드 셀**(`FeedGridCellView`)로 렌더한다.
// SearchWarehouse가 GearRowActions(담기/제거/상세 이동)를 구현하므로 actions로 그대로 넘긴다.
//
// **포커스 복귀 재검색(SR-1)은 이 컴포넌트에 두지 않는다.** 이 뷰는 결과 유무에 따라 붙었다
// 떨어지므로, 마운트마다 재검색하면 타이핑 중 디바운스와 별개로 검색이 한 번 더 돌아
// 문구 ↔ 스켈레톤이 번갈아 뜬다. 재검색은 화면이 떠 있는 동안 계속 붙어 있는
// `SearchResultView`가 맡는다.
//
// AD-1: 결과 사이에 피드와 같은 빈도·같은 셀(`FeedAdCellView`)로 광고를 끼운다(담기 검색 제외).
// 광고 자리는 이 뷰의 수명과 함께한다 — 검색어가 바뀌면 접힌 자리·보이는 범위를 되돌리고(`resetKey`),
// 받은 광고는 같은 순번 자리에 남는다(자리는 항목 순번으로만 정해진다). 결과가 없어 이 뷰가 내려가면
// 모두 해제된다.
//
// SR-12: 장비 4개(2행) 뒤에 `직접 추가` 칸을 한 번 끼운다(담기 모드는 부모가 핸들러를 안 넘긴다). 결과가 있으면 SR-11 빈 상태가
// 안 뜨므로, 비슷한 장비만 뜨는 검색에서도 직접 추가로 가는 길이 첫 화면 분량 안에 있게 한다.
const SearchResultContentView: FC<Props> = ({
  result,
  canLoadMore,
  handleLoadMore,
  searchWarehouse,
  children,
  bag,
  gearAddContext,
  onPressCustomAdd,
}) => {
  const isLoading = searchWarehouse.isLoading();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const keyword = searchWarehouse.getKeyword();
  const { slotList, viewabilityConfig, handleViewableItemsChanged } =
    useAdSlotListState({
      placement: AdPlacement.Search,
      itemCount: result.length,
      columnCount: COLUMN_COUNT,
      enabled: !gearAddContext,
      // 검색어가 바뀌면 결과가 통째로 바뀐다 — 지난 결과에서 접힌 자리를 되돌린다.
      resetKey: keyword,
    });
  // 같은 항목·같은 광고면 같은 배열이다(`AdSlotList.getEntries` 캐시) — FlatList `data`가 렌더마다
  // 바뀌지 않는다. 결과 배열이 바뀌거나 제자리에서 늘면(더 보기) 새로 끼운다.
  const adEntries = slotList.getEntries(result);
  // 검색어(trim 후)가 있을 때만 칸을 둔다(SR-12). 담기 모드 판정은 부모가 핸들러 유무로 맡는다.
  const isCustomAddShown =
    !!onPressCustomAdd && keyword.trim().length > 0;
  // 광고 목록이 같으면 같은 배열을 유지한다 — FlatList `data`가 렌더마다 바뀌지 않게.
  const entries = useMemo<readonly SearchResultEntry<Gear>[]>(
    () => (isCustomAddShown ? insertSearchCustomAddEntry(adEntries) : adEntries),
    [adEntries, isCustomAddShown]
  );
  // 칸 폭을 한 열로 고정한다(FeedView와 같은 셈). 광고가 끼면 칸 수의 홀짝이 바뀌어 마지막 줄에
  // 홀로 남은 셀이 화면 폭 전체로 늘어날 수 있다. 좌우 여백은 부모(`SearchResultView`)가 두른다.
  // 정수로 내린다 — 광고 셀 폭에 소수점이 남으면 AdMob 검사기가 "광고 요소가 광고 뷰 밖"으로
  // 판정한다(react-native-google-mobile-ads #700). 두 칸이 `flex: 1`로 나눠도 이 상한에 걸려 정수 폭이 된다.
  const cellWidth = Math.floor(
    (windowWidth -
      AcgLayout.screenPadding * 2 -
      COLUMN_GAP * (COLUMN_COUNT - 1)) /
      COLUMN_COUNT
  );

  // iOS는 결과 리스트가 탭바 뒤로 흐르므로(edge-to-edge) 마지막 셀이 가리지 않게 탭바 영역만큼 더한다.
  const listBottomPadding =
    Platform.OS === 'ios'
      ? insets.bottom + AcgLayout.scrollBottom
      : AcgLayout.scrollBottom;

  const renderItem = useCallback(
    ({ item: entry }: ListRenderItemInfo<SearchResultEntry<Gear>>) => {
      if (entry.kind === SearchResultEntryKind.CustomAdd) {
        // 칸 표시 조건(`isCustomAddShown`)이 핸들러 존재를 보장하지만 타입으로는 다시 거른다.
        if (!onPressCustomAdd) {
          return null;
        }

        return (
          <View style={[styles.cell, { maxWidth: cellWidth }]}>
            <SearchListCustomAddCellView
              query={keyword}
              onPressAdd={onPressCustomAdd}
            />
          </View>
        );
      }

      if (entry.kind === AdListEntryKind.Ad) {
        const nativeAd = slotList.getAd(entry.slotIndex);

        return (
          <View style={[styles.cell, { maxWidth: cellWidth }]}>
            {nativeAd ? <FeedAdCellView nativeAd={nativeAd} /> : null}
          </View>
        );
      }

      return (
        <View style={[styles.cell, { maxWidth: cellWidth }]}>
          <FeedGridCellView
            gear={entry.item}
            actions={searchWarehouse}
            bag={bag}
            gearAddContext={gearAddContext}
          />
        </View>
      );
    },
    [
      searchWarehouse,
      bag,
      gearAddContext,
      slotList,
      cellWidth,
      keyword,
      onPressCustomAdd,
    ]
  );

  const keyExtractor = useCallback((entry: SearchResultEntry<Gear>) => {
    if (entry.kind === SearchResultEntryKind.CustomAdd) {
      return 'custom-add';
    }

    if (entry.kind === AdListEntryKind.Ad) {
      return `ad-${entry.slotIndex}`;
    }

    return entry.item.getId();
  }, []);

  return (
    <FlatList
      data={entries}
      numColumns={COLUMN_COUNT}
      columnWrapperStyle={styles.columnWrapper}
      renderItem={renderItem}
      keyExtractor={keyExtractor}
      viewabilityConfig={viewabilityConfig}
      onViewableItemsChanged={handleViewableItemsChanged}
      onEndReached={canLoadMore ? handleLoadMore : null}
      onEndReachedThreshold={0.1}
      ListFooterComponent={
        <>
          {children}
          {isLoading && (
            <View style={styles.skeletonContainer}>
              <FeedSkeletonView count={4} />
            </View>
          )}
        </>
      }
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[
        styles.flatListContent,
        { paddingBottom: listBottomPadding },
      ]}
    />
  );
};

const styles = StyleSheet.create({
  columnWrapper: {
    gap: COLUMN_GAP,
    marginBottom: ROW_GAP,
  },
  // 셀 하나의 칸. 같은 행 두 칸은 부모 stretch로 높이가 같아진다. 최대 폭은 렌더에서 한 열로 준다.
  cell: {
    flex: 1,
  },
  flatListContent: {
    flexGrow: 1,
    paddingTop: 12,
  },
  skeletonContainer: {
    marginTop: 10,
  },
});

export default observer(SearchResultContentView);
