import { FC } from 'react';
import { StyleSheet } from 'react-native';
import { observer } from 'mobx-react-lite';
import Gear from '../../model/gear/Gear';
import PretendardText from '../PretendardText';
import WarehouseDetailSectionView from './WarehouseDetailSectionView';
import { Acg, AcgType } from '@/constants/DesignTokens';
import app from '@/model/app/App';

interface Props {
  gear: Gear;
}

// 장비 메모 섹션(GD-14). 메모는 본인 경로(toOwnerGearExtra)로 읽은 장비에만 있다.
// 비어 있으면 섹션 자체를 그리지 않는다 — 추가 유도 없음(추가는 헤더 `수정하기`).
const WarehouseDetailMemoView: FC<Props> = ({ gear }) => {
  const memo = gear.getMemo();

  if (memo === '') {
    return null;
  }

  return (
    <WarehouseDetailSectionView title={app.getL10n().t('gearDetail.memo')}>
      <PretendardText selectable style={styles.body}>
        {memo}
      </PretendardText>
    </WarehouseDetailSectionView>
  );
};

const styles = StyleSheet.create({
  // 본문 14/21 잉크, 줄바꿈은 그대로 보여 준다(GD-14).
  body: {
    ...AcgType.body,
    color: Acg.ink,
  },
});

export default observer(WarehouseDetailMemoView);
