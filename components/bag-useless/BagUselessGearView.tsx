import { FC } from 'react';
import { observer } from 'mobx-react-lite';
import GearCheckRowView from '@/components/gear/GearCheckRowView';
import Gear from '../../model/gear/Gear';
import BagUseless from '../../model/bag-useless/BagUseless';

interface Props {
  // 위 행과 가르는 헤어라인(목록 첫 행에는 없다).
  divided?: boolean;
  gear: Gear;
  bagUseless: BagUseless;
}

// 사용 여부 기록의 장비 행(BD-5).
const BagUselessGearView: FC<Props> = ({
  gear,
  bagUseless,
  divided = false,
}) => {
  const handlePress = () => {
    bagUseless.toggle(gear);
  };

  return (
    <GearCheckRowView
      gear={gear}
      selected={bagUseless.isSelected(gear)}
      divided={divided}
      quantity={bagUseless.getGearQuantity(gear)}
      onPress={handlePress}
    />
  );
};

export default observer(BagUselessGearView);
