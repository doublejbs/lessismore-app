import { FC } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { observer } from 'mobx-react-lite';
import Gear from '../../model/gear/Gear';
import PretendardText from '../PretendardText';
import WarehouseDetailSectionView from './WarehouseDetailSectionView';
import { Acg, AcgType } from '@/constants/DesignTokens';
import app from '@/model/app/App';

const ADD_BUTTON_MIN_HEIGHT = 44;

interface Props {
  gear: Gear;
  onPressAdd: () => void;
}

// 장비 메모 섹션(GD-14). 메모는 본인 경로(toOwnerGearExtra)로 읽은 장비에만 있다.
// 메모가 없어도 섹션은 그린다 — 메모 기능이 있다는 걸 알리고 `메모 추가`로 편집 화면을 연다(2026-12-09 사용자 결정).
const WarehouseDetailMemoView: FC<Props> = ({ gear, onPressAdd }) => {
  const memo = gear.getMemo();
  const isEmpty = memo === '';

  return (
    <WarehouseDetailSectionView title={app.getL10n().t('gearDetail.memo')}>
      {isEmpty ? (
        <View style={styles.emptyContainer}>
          <PretendardText style={styles.helper}>
            {app.getL10n().t('gearDetail.memoEmpty')}
          </PretendardText>
          <TouchableOpacity
            style={styles.addButton}
            onPress={onPressAdd}
            activeOpacity={0.85}
            accessibilityLabel={app.getL10n().t('gearDetail.memoAdd')}
            accessibilityRole='button'
          >
            <PretendardText style={styles.addButtonText} weight='semibold'>
              {app.getL10n().t('gearDetail.memoAdd')}
            </PretendardText>
          </TouchableOpacity>
        </View>
      ) : (
        <PretendardText selectable style={styles.body}>
          {memo}
        </PretendardText>
      )}
    </WarehouseDetailSectionView>
  );
};

const styles = StyleSheet.create({
  // 본문 14/21 잉크, 줄바꿈은 그대로 보여 준다(GD-14).
  body: {
    ...AcgType.body,
    color: Acg.ink,
  },
  emptyContainer: {
    gap: 12,
  },
  // 빈 상태 보조 문구 — 본문 크기, 보조 텍스트 색.
  helper: {
    ...AcgType.body,
    color: Acg.textSecondary,
  },
  // 보조 액션 알약 — 흰 면 + 잉크 테두리(라임은 화면당 하나, HM-8). 터치 타깃 44pt 이상.
  addButton: {
    minHeight: ADD_BUTTON_MIN_HEIGHT,
    alignSelf: 'flex-start',
    // 글자가 커져 높이가 늘어도 알약 모양이 유지되게 충분히 크게 둔다(Dynamic Type).
    borderRadius: ADD_BUTTON_MIN_HEIGHT,
    borderWidth: 1,
    borderColor: Acg.ink,
    backgroundColor: Acg.paper,
    paddingHorizontal: 20,
    paddingVertical: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  addButtonText: {
    ...AcgType.control,
    color: Acg.ink,
  },
});

export default observer(WarehouseDetailMemoView);
