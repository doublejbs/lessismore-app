import { FC, useState } from 'react';
import { View, StyleSheet, TouchableOpacity, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { observer } from 'mobx-react-lite';
import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import SearchWarehouse from '@/model/search/SearchWarehouse';
import Bag from '@/model/bag/Bag';
import { AcgType, Color } from '@/constants/DesignTokens';
import Layout from '@/components/Layout';
import PretendardText from '@/components/PretendardText';
import SearchTopKeywordsView from '@/components/search/SearchTopKeywordsView';
import { GearAddContext } from '@/model/gear/GearAddContext';
import GearAddMode from '@/model/gear/GearAddMode';
import SearchTabEntry from '@/model/search/SearchTabEntry';
import app from '@/model/app/App';
import useSearchWarehouseLifecycle from '@/hooks/useSearchWarehouseLifecycle';

// LG-1: iOS만 네이티브 스택 헤더(리퀴드 글래스)를 쓰고, Android/Web은 기존 커스텀 JS 헤더를 유지한다.
const IS_IOS = Platform.OS === 'ios';
// iOS 네이티브 내비게이션 바 높이 — 고정(비스크롤) 상단 콘텐츠의 시작 위치 보정용.
const NATIVE_HEADER_HEIGHT = 44;
// 헤더와 카테고리 칩 사이 숨 쉴 틈. 헤더 바로 아래에 칩이 붙으면 뒤로가기와 필터가 한 덩어리로 뭉친다.
const HEADER_CONTENT_GAP = 12;
// SR-3: 창고 담기로 연 탐색 화면에서 넘어오면 배낭 담기 모달 없이 창고에만 담는다.
const WAREHOUSE_ADD_CONTEXT: GearAddContext = { mode: GearAddMode.Warehouse };
// iOS는 네이티브 투명 헤더가 상단을 덮으므로 top 세이프에어리어를 빼 이중 인셋을 막는다.
const IOS_EDGES = ['left', 'right', 'bottom'] as const;

// FD-3 / SR-4: 인기 장비 순위 전용 화면(3단 래퍼).
// SearchTopKeywordsView가 요구하는 의존성(SearchWarehouse/Bag)을 1회 생성해 주입하고,
// 뒤로가기 헤더(`인기 장비 순위`)를 얹는다. 내부 타이틀은 헤더와 중복되므로 감춘다.
const PopularRankingWrapper: FC = () => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const l10n = app.getL10n();
  // SR-4: 피드에서 승계한 진입 카테고리(그룹 GearFilter 값). 없으면 전체로 진입.
  const { category, from } = useLocalSearchParams<{
    category?: string;
    from?: string;
  }>();
  const [searchWarehouse] = useState(() => SearchWarehouse.new(router));
  const [bag] = useState(() => Bag.new());

  useSearchWarehouseLifecycle(searchWarehouse);

  const handleBack = () => {
    router.back();
  };

  return (
    <Layout paddingHorizontal={0} edges={IS_IOS ? IOS_EDGES : undefined}>
      {/* LG-1: iOS만 네이티브 투명 헤더 — 글래스 back(원형 chevron)·scroll edge effect는
          시스템에 위임한다(headerBlurEffect·headerStyle.backgroundColor 지정 금지). */}
      <Stack.Screen
        options={{
          headerShown: IS_IOS,
          headerTransparent: true,
          headerTitle: l10n.t('search.rank.title'),
          headerBackButtonDisplayMode: 'minimal',
        }}
      />
      {!IS_IOS && (
        <View style={styles.header}>
          <TouchableOpacity
            onPress={handleBack}
            style={styles.backButton}
            accessibilityRole='button'
            accessibilityLabel={l10n.t('common.back')}
          >
            <Ionicons name='chevron-back' size={24} color={Color.textPrimary} />
          </TouchableOpacity>
          <PretendardText style={styles.headerTitle} weight='bold'>
            {l10n.t('search.rank.title')}
          </PretendardText>
        </View>
      )}
      <View
        style={[
          styles.content,
          // LG-1: 카테고리 칩 행이 상단 고정 콘텐츠라 헤더 뒤로 흐를 수 없다 —
          // 투명 헤더(상태바+44pt) 아래에서 시작하도록 여백을 준다.
          IS_IOS && {
            paddingTop: insets.top + NATIVE_HEADER_HEIGHT + HEADER_CONTENT_GAP,
          },
        ]}
      >
        <SearchTopKeywordsView
          searchWarehouse={searchWarehouse}
          bag={bag}
          showTitle={false}
          initialCategory={category}
          gearAddContext={
            from === SearchTabEntry.GearAdd ? WAREHOUSE_ADD_CONTEXT : undefined
          }
        />
      </View>
    </Layout>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    minHeight: 56,
  },
  // HIG 최소 터치 타깃 44×44pt. 아이콘은 좌측 정렬이라 화면 가장자리 여백은 그대로 유지된다.
  backButton: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
  headerTitle: {
    flex: 1,
    ...AcgType.rowTitle,
    color: Color.textPrimary,
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
    // Android 커스텀 헤더 아래 간격(iOS는 위에서 인셋과 함께 더한다).
    paddingTop: HEADER_CONTENT_GAP,
  },
});

export default observer(PopularRankingWrapper);
