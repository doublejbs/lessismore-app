import { FC, useRef } from 'react';
import { View, StyleSheet, Pressable, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import SearchWarehouse from '@/model/search/SearchWarehouse';
import { observer } from 'mobx-react-lite';
import SearchBarInputView, { SearchBarInputHandle } from './SearchInputView';
import SearchBarVariant from './SearchBarVariant';
import { Acg, AcgLayout, Spacing } from '@/constants/DesignTokens';
import AcgGlassView from '@/components/acg/AcgGlassView';
import app from '@/model/app/App';

interface Props {
  searchWarehouse: SearchWarehouse;
  // 변형을 넘기지 않은 호출은 유리 면을 쓰고, 순백 지면의 화면·시트는 `Plain`을 넘긴다.
  variant?: SearchBarVariant;
  // 있으면 검색창 왼쪽에 뒤로 버튼을 둔다(SR-13). `Plain`에서만 쓴다.
  onPressBack?: (() => void) | undefined;
}

// 레퍼런스 검색 필드 — 높이 56 알약, 좌우 여백 16.
const PLAIN_FIELD_HEIGHT = 44;

const PLAIN_SCREEN_H = 16;

const BACK_BUTTON_SIZE = 44;

const SearchBarView: FC<Props> = ({
  searchWarehouse,
  variant = SearchBarVariant.Glass,
  onPressBack,
}) => {
  const inputRef = useRef<SearchBarInputHandle>(null);

  const handlePressContainer = () => {
    inputRef.current?.focus();
  };

  if (variant === SearchBarVariant.Plain) {
    // FD-2: 순백 지면 위 연회색 단색 알약. 테두리·유리·그림자를 두지 않는다.
    return (
      <View
        style={[styles.plainContainer, onPressBack && styles.plainContainerWithBack]}
      >
        {onPressBack ? (
          <TouchableOpacity
            style={styles.plainBackButton}
            onPress={onPressBack}
            accessibilityRole='button'
            accessibilityLabel={app.getL10n().t('common.back')}
          >
            <Ionicons name='chevron-back' size={24} color={Acg.ink} />
          </TouchableOpacity>
        ) : null}
        <Pressable
          style={[styles.plainField, onPressBack && styles.plainFieldWithBack]}
          onPress={handlePressContainer}
        >
          <SearchBarInputView
            ref={inputRef}
            searchWarehouse={searchWarehouse}
            variant={variant}
          />
        </Pressable>
      </View>
    );
  }

  return (
    <View>
      <View style={styles.container}>
        {/* 검색 필드는 유리 면(ACG). */}
        <AcgGlassView style={styles.searchGlass}>
          <Pressable
            style={styles.searchContainer}
            onPress={handlePressContainer}
          >
            <SearchBarInputView
              ref={inputRef}
              searchWarehouse={searchWarehouse}
            />
          </Pressable>
        </AcgGlassView>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: AcgLayout.screenH,
    // 제목을 걷어내 검색 필드가 화면 최상단이 됐다 — 제목이 쓰던 여백을 여기서 낸다.
    paddingTop: 20,
    // 필터바까지 리듬 = 이 값 + 필터 paddingTop(8) = 20(Spacing.screenH). height 고정은 Dynamic Type에서 잘려 제거.
    paddingBottom: Spacing.item,
    gap: 4,
  },
  searchGlass: {
    flex: 1,
  },
  backButton: {
    justifyContent: 'center',
    alignItems: 'center',
    padding: 4,
  },
  searchContainer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  plainContainer: {
    paddingHorizontal: PLAIN_SCREEN_H,
    paddingTop: 12,
    paddingBottom: 12,
  },
  // 44pt 버튼 안의 화살표가 화면 끝에서 너무 멀어 보이지 않게 왼쪽 여백을 줄인다.
  plainContainerWithBack: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 8,
    gap: 4,
  },
  plainBackButton: {
    width: BACK_BUTTON_SIZE,
    height: BACK_BUTTON_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  plainFieldWithBack: {
    flex: 1,
  },
  plainField: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: PLAIN_FIELD_HEIGHT,
    // 높이가 커져도 알약을 유지한다(레퍼런스: radius full).
    borderRadius: PLAIN_FIELD_HEIGHT,
    backgroundColor: Acg.controlFill,
    paddingHorizontal: 20,
  },
});

export default observer(SearchBarView);
