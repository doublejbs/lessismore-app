import { FC } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { observer } from 'mobx-react-lite';
import { Ionicons } from '@expo/vector-icons';
import PretendardText from '@/components/PretendardText';
import AcgDisplayText from '@/components/acg/AcgDisplayText';
import { Acg, AcgRow, AcgType, Color } from '@/constants/DesignTokens';
import app from '@/model/app/App';
import { getGearFilterName } from '@/model/gear/GearFilterName';
import GearImport from '@/model/gear-import/GearImport';
import { GearImportItem } from '@/model/gear-import/GearImportItem';

interface Props {
  gearImport: GearImport;
  item: GearImportItem;
  // 위 행과 가르는 헤어라인. 묶음의 첫 행에는 두지 않는다.
  divided: boolean;
}

const CHECK_SIZE = 24;

// 가져올 항목 한 줄 — 이름 + 메타(무게 · 카테고리 · 착용/소모품 · 이미 있음). 행 전체가 토글이다(GE-10).
const GearImportRowView: FC<Props> = ({ gearImport, item, divided }) => {
  const l10n = app.getL10n();
  const isSelected = gearImport.isSelected(item);
  const weight = `${item.weight}g`;
  const meta = [
    getGearFilterName(item.category),
    item.worn ? l10n.t('gearImport.worn') : '',
    item.consumable ? l10n.t('gearImport.consumable') : '',
    gearImport.isExisting(item) ? l10n.t('gearImport.existing') : '',
  ].filter(Boolean);

  return (
    <TouchableOpacity
      style={[styles.row, divided && styles.divided]}
      onPress={() => gearImport.toggle(item)}
      activeOpacity={0.7}
      accessibilityRole='checkbox'
      accessibilityLabel={[item.name, weight, ...meta].join(', ')}
      accessibilityState={{
        checked: isSelected,
        disabled: gearImport.isLocked(),
      }}
    >
      <View style={styles.text}>
        <PretendardText style={styles.name} weight='medium' numberOfLines={2}>
          {item.name}
        </PretendardText>
        <PretendardText style={styles.meta} numberOfLines={1}>
          <AcgDisplayText style={styles.meta}>{weight}</AcgDisplayText>
          {meta.map(part => ` · ${part}`).join('')}
        </PretendardText>
      </View>

      <View style={[styles.check, isSelected && styles.checkSelected]}>
        {isSelected ? (
          <Ionicons name='checkmark' size={16} color={Acg.paper} />
        ) : null}
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  row: {
    minHeight: AcgRow.minHeight,
    paddingVertical: AcgRow.paddingVertical,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  divided: {
    borderTopWidth: 1,
    borderTopColor: Acg.hairline,
  },
  text: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  name: {
    ...AcgType.rowTitle,
    color: Acg.ink,
  },
  meta: {
    ...AcgType.rowSubtitle,
    color: Acg.ink,
  },
  check: {
    width: CHECK_SIZE,
    height: CHECK_SIZE,
    borderRadius: CHECK_SIZE / 2,
    borderWidth: 1.5,
    borderColor: Color.iconMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkSelected: {
    borderColor: Acg.ink,
    backgroundColor: Acg.ink,
  },
});

export default observer(GearImportRowView);
