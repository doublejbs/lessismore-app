import { FC } from 'react';
import { LayoutChangeEvent, StyleSheet, View } from 'react-native';
import { observer } from 'mobx-react-lite';
import { Ionicons } from '@expo/vector-icons';
import FloatingPillButton from '@/components/FloatingPillButton';
import { Acg, AcgLayout, Spacing } from '@/constants/DesignTokens';
import useKeyboard from '@/hooks/useKeyboard';
import app from '@/model/app/App';

interface Props {
  query: string;
  onPressAdd: (query: string) => void;
  // 키보드가 없을 때 부모 바닥에서 띄우는 높이(탭바·세이프에어리어 포함). 화면별 셈은 부모가 한다.
  bottomClearance: number;
  // 부모 컨테이너 바닥의 화면 Y(`measureInWindow`). 키보드와 겹치는 양을 세는 데 쓴다. 재기 전엔 null.
  containerBottomY: number | null;
  // 버튼 높이(+간격)가 정해지면 알린다 — 부모가 결과 그리드 끝 여백에 더한다.
  onHeightChange?: ((height: number) => void) | undefined;
}

// 키보드 윗변과 버튼 사이 간격. 그리드 끝 여백에도 버튼 높이에 이만큼 더한다.
const KEYBOARD_GAP = Spacing.item;
// `+` 아이콘 — 라임 알약 위 다른 추가 버튼(그룹 지도 `지점 추가` 등)과 같은 크기·잉크.
const ICON_SIZE = 20;

/**
 * SR-12 검색 결과 우측 하단 플로팅 버튼 — `+ 없는 장비 추가`.
 *
 * 그리드 안 칸은 카드 사이에 묻혔고, 하단 바 다음으로 사용자 결정에 따라 창고 `장비 추가`·배낭 `추가`와
 * 같은 자리·같은 공용 알약(`FloatingPillButton`, 라임)을 쓴다 — "추가는 우측 하단"이라는 앱의 습관을 따른다.
 * 검색어가 있는 동안 피드(와 그 라임)가 내려가 있어 이 화면의 라임은 이것 하나다(HM-8).
 */
const SearchCustomAddFloatingButtonView: FC<Props> = ({
  query,
  onPressAdd,
  bottomClearance,
  containerBottomY,
  onHeightChange,
}) => {
  const l10n = app.getL10n();
  const { keyboardScreenY } = useKeyboard();
  // 전역 토스트(담기 완료 등)가 같은 하단 자리에 뜬다 — 떠 있는 동안 버튼을 내려 둘이 포개지지 않게 한다.
  // Android 토스트는 `ToastAndroid`(OS가 띄움)라 `isVisible`이 오르지 않는다 — 앱이 알 수 없어 그대로 둔다.
  const isToastVisible = app.getToastManager()?.isVisible() ?? false;

  // 키보드 보정은 플랫폼 분기 대신 **부모 바닥과 키보드 윗변이 실제로 겹치는 양**으로 한다.
  // 창이 키보드만큼 줄어드는지는 플랫폼·설정마다 다르다 — Android는 edge-to-edge라 줄지 않았고
  // (`CommunityDetailView` 키보드 회피 주석, 2026-09-05), 줄어드는 환경이면 부모 바닥이 이미 키보드 위라
  // 겹침이 0이 된다. 어느 쪽이든 이중 보정이 없다. 웹은 키보드 이벤트가 없어 `keyboardScreenY`가 늘 null이다.
  // 키보드 높이(`window 높이 - height`) 대신 윗변 Y(`screenY`)를 쓴다 — Android edge-to-edge에서
  // `Dimensions` window 높이가 내비게이션 바 포함 여부로 기기마다 달라, `measureInWindow`와 같은 좌표인
  // `screenY`가 비교 기준으로 안전하다.
  const keyboardOverlap =
    keyboardScreenY !== null && containerBottomY !== null
      ? Math.max(0, containerBottomY - keyboardScreenY)
      : 0;
  const bottom =
    keyboardOverlap > 0
      ? Math.max(bottomClearance, keyboardOverlap + KEYBOARD_GAP)
      : bottomClearance;

  const handlePressAdd = () => {
    onPressAdd(query.trim());
  };

  const handleLayout = (event: LayoutChangeEvent) => {
    onHeightChange?.(event.nativeEvent.layout.height + KEYBOARD_GAP);
  };

  if (isToastVisible) {
    return null;
  }

  // 래퍼는 left를 두지 않아 버튼 크기만 차지한다 — 버튼 옆 빈자리 터치는 아래 그리드로 통과한다.
  return (
    <View
      style={[styles.container, { bottom }]}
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
