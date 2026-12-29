import { FC } from 'react';
import { observer } from 'mobx-react-lite';
import BottomMenuModalView from '@/components/ui/BottomMenuModalView';
import app from '@/model/app/App';
import {
  CatalogCandidate,
  getCandidateLabel,
} from '@/model/gear-import/CatalogCandidate';
import GearImport from '@/model/gear-import/GearImport';
import { GearImportItem } from '@/model/gear-import/GearImportItem';
import { formatGearWeight } from '@/model/weight/WeightText';

interface Props {
  gearImport: GearImport;
  item: GearImportItem;
  visible: boolean;
  onClose: () => void;
}

/** 항목에 연결할 카탈로그 제품 고르기(GE-10). */
const GearImportCatalogPickerView: FC<Props> = ({
  gearImport,
  item,
  visible,
  onClose,
}) => {
  const l10n = app.getL10n();
  const linkedId = gearImport.getLinked(item)?.id;

  const toMenuItem = (candidate: CatalogCandidate) => {
    const { gear, id, weight } = candidate;
    const isTaken = gearImport.isTaken(item, candidate);

    return {
      icon: 'cube-outline' as const,
      text: getCandidateLabel(candidate),
      subtitle: [
        // 0g은 카탈로그에 무게가 없다는 뜻이다.
        weight > 0 ? formatGearWeight(weight) : '',
        gear.getDisplayColor(),
        gear.getDisplaySize(),
        isTaken ? l10n.t('gearImport.catalog.taken') : '',
      ]
        .filter(Boolean)
        .join(' · '),
      selected: id === linkedId,
      disabled: isTaken,
      onPress: () => gearImport.setLinked(item, candidate),
    };
  };

  return (
    <BottomMenuModalView
      visible={visible}
      onClose={onClose}
      title={l10n.t('gearImport.catalog.sheetTitle')}
      scrollable
      menuItems={[
        ...gearImport.getCandidates(item).map(toMenuItem),
        {
          icon: 'create-outline',
          text: l10n.t('gearImport.catalog.keepAsEntered'),
          subtitle: `${formatGearWeight(item.weight)} · ${item.name}`,
          selected: !linkedId,
          onPress: () => gearImport.setLinked(item, null),
        },
      ]}
    />
  );
};

export default observer(GearImportCatalogPickerView);
