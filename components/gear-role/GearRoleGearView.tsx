import { FC } from 'react';
import { observer } from 'mobx-react-lite';
import GearCheckRowView from '@/components/gear/GearCheckRowView';
import Gear from '@/model/gear/Gear';
import GearRoleEdit from '@/model/gear-role/GearRoleEdit';
import { getGearRoleLabel } from '@/model/gear-role/GearRoleLabel';
import { isMultipleQuantity } from '@/model/gear-quantity/GearQuantities';
import { getGearWeightLabel } from '@/model/gear-quantity/GearQuantityText';

interface Props {
  gear: Gear;
  gearRoleEdit: GearRoleEdit;
  divided: boolean;
}

// 나누기 화면의 장비 행(BW-3). 다른 쪽으로 정한 장비는 메타에 그 이름을 보여 준다.
const GearRoleGearView: FC<Props> = ({ gear, gearRoleEdit, divided }) => {
  const selected = gearRoleEdit.isSelected(gear);
  const quantity = gearRoleEdit.getQuantity(gear);
  const roleLabel = getGearRoleLabel(gearRoleEdit.getRole(gear), quantity);

  const handlePress = () => {
    gearRoleEdit.toggle(gear);
  };

  return (
    <GearCheckRowView
      gear={gear}
      selected={selected}
      divided={divided}
      quantity={quantity}
      extraMeta={selected ? '' : roleLabel}
      onPress={handlePress}
      accessibilityLabel={[
        gear.getDisplayName(),
        gear.getWeight() || isMultipleQuantity(quantity)
          ? getGearWeightLabel(gear.getWeight(), quantity)
          : '',
        roleLabel,
      ]
        .filter(Boolean)
        .join(', ')}
    />
  );
};

export default observer(GearRoleGearView);
