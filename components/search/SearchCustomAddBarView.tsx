import { FC } from 'react';
import {
  LayoutChangeEvent,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { observer } from 'mobx-react-lite';
import PretendardText from '@/components/PretendardText';
import {
  Acg,
  AcgLayout,
  AcgRadius,
  AcgType,
  Color,
  Spacing,
} from '@/constants/DesignTokens';
import useKeyboard from '@/hooks/useKeyboard';
import app from '@/model/app/App';

interface Props {
  query: string;
  onPressAdd: (query: string) => void;
  // 키보드가 없을 때 부모 하단에서 비워야 하는 높이(탭바·세이프에어리어). 플랫폼별 셈은 부모가 한다.
  bottomClearance: number;
  // 부모 컨테이너 바닥의 화면 Y(`measureInWindow`). 키보드와 겹치는 양을 세는 데 쓴다. 재기 전엔 null.
  containerBottomY: number | null;
  // 바 높이가 정해지면 알린다 — 부모가 결과 그리드 끝 여백에 더한다.
  onHeightChange?: ((height: number) => void) | undefined;
}

// 탭바·세이프에어리어·키보드와 바 사이 간격.
const BAR_GAP = Spacing.item;
// 버튼 최소 높이는 토스트 버튼과 같은 36 — 모자란 44pt 터치 타깃은 hitSlop으로 채운다.
// Dynamic Type으로 글자가 커지면 세로 패딩만큼 함께 자란다(고정 높이 금지).
const BUTTON_MIN_HEIGHT = 36;
const BUTTON_HIT_SLOP = { top: 8, bottom: 8, left: 8, right: 8 };

/**
 * SR-12 검색 결과 하단 바 — 안내 한 줄 + `직접 추가` 버튼.
 *
 * 그리드 안 한 칸으로 두었을 때 장비 카드 사이에 묻혀 보이지 않았다(실기기 확인) — 결과가 떠 있는 동안
 * 화면 하단에 계속 떠 있게 한다. 몇 초 뒤 사라지는 토스트는 타이핑하는 사이 지나가 버려 쓰지 않는다.
 * 모양은 전역 토스트(`ToastView`)와 같은 문법이다(어두운 면 + 흰 칩 버튼). 주 액션이 아니라 라임은 쓰지 않는다.
 */
const SearchCustomAddBarView: FC<Props> = ({
  query,
  onPressAdd,
  bottomClearance,
  containerBottomY,
  onHeightChange,
}) => {
  const l10n = app.getL10n();
  const trimmedQuery = query.trim();
  const { keyboardScreenY } = useKeyboard();
  // 전역 토스트(담기 완료 등)가 같은 하단 자리에 뜬다 — 떠 있는 동안 바를 내려 둘이 포개지지 않게 한다.
  // Android 토스트는 `ToastAndroid`(OS가 띄움)라 `isVisible`이 오르지 않는다 — 앱 뷰가 아니라 그대로 둔다.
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
  const bottom = Math.max(bottomClearance, keyboardOverlap) + BAR_GAP;

  const handlePressAdd = () => {
    onPressAdd(trimmedQuery);
  };

  const handleLayout = (event: LayoutChangeEvent) => {
    onHeightChange?.(event.nativeEvent.layout.height + BAR_GAP);
  };

  if (isToastVisible) {
    return null;
  }

  return (
    <View style={[styles.container, { bottom }]} onLayout={handleLayout}>
      <PretendardText style={styles.hint} numberOfLines={2}>
        {l10n.t('search.listCustomAdd.hint')}
      </PretendardText>
      <TouchableOpacity
        style={styles.button}
        onPress={handlePressAdd}
        activeOpacity={0.85}
        accessibilityRole='button'
        accessibilityLabel={l10n.t('search.listCustomAdd.accessibilityLabel', {
          query: trimmedQuery,
        })}
        hitSlop={BUTTON_HIT_SLOP}
      >
        <PretendardText weight='semibold' style={styles.buttonLabel}>
          {l10n.t('search.emptyCustomAdd.button')}
        </PretendardText>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  // 그림자·테두리는 ToastView와 같은 값이다 — 같은 하단 자리에 뜨는 두 바가 다른 물건처럼 보이지 않게.
  // 좌우는 결과 그리드 정렬선(화면 패딩)에 맞춘다.
  container: {
    position: 'absolute',
    left: AcgLayout.screenPadding,
    right: AcgLayout.screenPadding,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.item,
    paddingHorizontal: Spacing.item,
    paddingVertical: Spacing.item,
    zIndex: 80,
    backgroundColor: Color.toastBg,
    borderRadius: AcgRadius.thumb,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 10,
  },
  hint: {
    ...AcgType.control,
    flex: 1,
    color: Acg.paper,
  },
  // 어두운 면 위에서 묻히지 않게 흰 채움 + 잉크 글자(ToastView 버튼과 같은 값).
  button: {
    minHeight: BUTTON_MIN_HEIGHT,
    paddingHorizontal: Spacing.item,
    paddingVertical: Spacing.item / 2,
    justifyContent: 'center',
    backgroundColor: Acg.paper,
    borderRadius: AcgRadius.chip,
  },
  buttonLabel: {
    ...AcgType.control,
    color: Acg.ink,
    textAlign: 'center',
  },
});

export default observer(SearchCustomAddBarView);
