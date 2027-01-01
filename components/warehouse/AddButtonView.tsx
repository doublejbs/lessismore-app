import { FC } from 'react';
import { observer } from 'mobx-react-lite';
import { StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import FloatingPillButton from '@/components/FloatingPillButton';
import useGearAddAction from '@/components/warehouse/useGearAddAction';
import { Acg, AcgLayout } from '@/constants/DesignTokens';
import app from '@/model/app/App';

// 하단 여백. 부모 `Layout`이 이미 세이프에어리어를 넣으므로 여기서 다시 더하지 않는다.
const BUTTON_BOTTOM = 12;
// 우측 여백 — 콘텐츠 정렬선(화면 패딩 24)에 맞춘다.
const BUTTON_RIGHT = AcgLayout.screenPadding;
// `+` 아이콘 — 검색 결과 플로팅 추가 버튼(SR-12)과 같은 크기·잉크.
const ICON_SIZE = 20;

/**
 * 창고 `장비 추가` — 하단 우측 플로팅 알약(WH-7).
 *
 * 상단 바 오른쪽은 `안 쓴 장비` 아이콘(WH-2-1)이 차지하고, 담기가 창고에서 가장 자주 하는 일이라
 * 주 액션은 화면당 하나인 라임 면으로 하단에 둔다(HM-8). 키보드를 따라 움직이지 않는다.
 */
const AddButtonView: FC = () => {
  const handleClick = useGearAddAction();

  return (
    <FloatingPillButton
      label={app.getL10n().t('warehouse.addGear')}
      onPress={handleClick}
      variant='primary'
      leadingIcon={<Ionicons name='add' size={ICON_SIZE} color={Acg.ink} />}
      style={styles.position}
    />
  );
};

const styles = StyleSheet.create({
  position: {
    position: 'absolute',
    right: BUTTON_RIGHT,
    bottom: BUTTON_BOTTOM,
  },
});

export default observer(AddButtonView);
