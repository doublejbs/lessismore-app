import { FC } from 'react';
import { LayoutChangeEvent, StyleSheet, View } from 'react-native';
import { observer } from 'mobx-react-lite';
import { Ionicons } from '@expo/vector-icons';
import FloatingPillButton from '@/components/FloatingPillButton';
import { Acg, AcgLayout, Spacing } from '@/constants/DesignTokens';
import app from '@/model/app/App';

interface Props {
  query: string;
  onPressAdd: (query: string) => void;
  // 부모 바닥에서 띄우는 높이(탭바·세이프에어리어 포함). 화면별 셈은 부모가 한다.
  bottomClearance: number;
  // 버튼 높이(+간격)가 정해지면 알린다 — 부모가 결과 그리드 끝 여백에 더한다.
  onHeightChange?: ((height: number) => void) | undefined;
}

// 그리드 끝 여백에 버튼 높이와 함께 더하는 간격 — 마지막 줄 장비와 버튼 사이가 붙지 않게.
const LIST_CLEARANCE_GAP = Spacing.item;
// `+` 아이콘 — 라임 알약 위 다른 추가 버튼(그룹 지도 `지점 추가` 등)과 같은 크기·잉크.
const ICON_SIZE = 20;

/**
 * SR-12 검색 결과 우측 하단 플로팅 버튼 — `+ 없는 장비 추가`.
 *
 * 그리드 안 칸은 카드 사이에 묻혔고, 하단 바 다음으로 사용자 결정에 따라 창고 `장비 추가`·배낭 `추가`와
 * 같은 자리·같은 공용 알약(`FloatingPillButton`, 라임)을 쓴다 — "추가는 우측 하단"이라는 앱의 습관을 따른다.
 * 검색어가 있는 동안 피드(와 그 라임)가 내려가 있어 이 화면의 라임은 이것 하나다(HM-8).
 *
 * **키보드를 따라 올리지 않는다** — 늘 우측 하단 고정이다. 키보드 위로 올렸더니 키보드를 내린 뒤에도
 * 올라간 자리(화면 중간)에 남는 문제가 실기기에서 났다(2026-11-24). 창고·배낭의 추가 버튼도 키보드를 따라가지 않는다.
 */
const SearchCustomAddFloatingButtonView: FC<Props> = ({
  query,
  onPressAdd,
  bottomClearance,
  onHeightChange,
}) => {
  const l10n = app.getL10n();
  // 전역 토스트(담기 완료 등)가 같은 하단 자리에 뜬다 — 떠 있는 동안 버튼을 내려 둘이 포개지지 않게 한다.
  // Android 토스트는 `ToastAndroid`(OS가 띄움)라 `isVisible`이 오르지 않는다 — 앱이 알 수 없어 그대로 둔다.
  const isToastVisible = app.getToastManager()?.isVisible() ?? false;

  const handlePressAdd = () => {
    onPressAdd(query.trim());
  };

  const handleLayout = (event: LayoutChangeEvent) => {
    onHeightChange?.(event.nativeEvent.layout.height + LIST_CLEARANCE_GAP);
  };

  if (isToastVisible) {
    return null;
  }

  // 래퍼는 left를 두지 않아 버튼 크기만 차지한다 — 버튼 옆 빈자리 터치는 아래 그리드로 통과한다.
  return (
    <View
      style={[styles.container, { bottom: bottomClearance }]}
      onLayout={handleLayout}
      pointerEvents='box-none'
    >
      <FloatingPillButton
        label={l10n.t('search.listCustomAdd.button')}
        onPress={handlePressAdd}
        leadingIcon={
          <Ionicons name='add' size={ICON_SIZE} color={Acg.ink} />
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  // 오른쪽은 결과 그리드 정렬선(화면 패딩)에 맞춘다.
  container: {
    position: 'absolute',
    right: AcgLayout.screenPadding,
  },
});

export default observer(SearchCustomAddFloatingButtonView);
