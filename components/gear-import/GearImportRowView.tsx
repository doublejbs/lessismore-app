import { FC } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { observer } from 'mobx-react-lite';
import { Ionicons } from '@expo/vector-icons';
import PretendardText from '@/components/PretendardText';
import GearWeightPartsView from '@/components/gear-quantity/GearWeightPartsView';
import { Acg, AcgRow, AcgType, Color } from '@/constants/DesignTokens';
import app from '@/model/app/App';
import { getGearFilterName } from '@/model/gear/GearFilterName';
import { getCandidateLabel } from '@/model/gear-import/CatalogCandidate';
import GearImport from '@/model/gear-import/GearImport';
import { GearImportItem } from '@/model/gear-import/GearImportItem';
import { isMultipleQuantity } from '@/model/gear-quantity/GearQuantities';
import {
  getGearWeightLabel,
  getGearWeightParts,
} from '@/model/gear-quantity/GearQuantityText';

interface Props {
  gearImport: GearImport;
  item: GearImportItem;
  // 위 행과 가르는 헤어라인. 묶음의 첫 행에는 두지 않는다.
  divided: boolean;
  onPressLink: (item: GearImportItem) => void;
}

const CHECK_SIZE = 24;

/**
 * 가져올 항목 한 줄 — 이름 + 메타(무게 · 카테고리 · 착용/소모품 · 이미 있음). 행 전체가 토글이다(GE-10).
 * 카탈로그 연결은 토글 안에 넣지 않는다 — 안에 두면 VoiceOver가 버튼을 따로 짚지 못한다.
 */
const GearImportRowView: FC<Props> = ({
  gearImport,
  item,
  divided,
  onPressLink,
}) => {
  const l10n = app.getL10n();
  const isSelected = gearImport.isSelected(item);
  const isLocked = gearImport.isLocked();
  const hasLink = gearImport.getCandidates(item).length > 0;
  const linked = gearImport.getLinked(item);
  const linkStatus = linked
    ? l10n.t('gearImport.catalog.linked', {
        name: getCandidateLabel(linked),
      })
    : l10n.t('gearImport.catalog.similar');
  const weight = gearImport.getWeight(item);
  const isMultiple = isMultipleQuantity(item.quantity);
  const meta = [
    getGearFilterName(item.category),
    item.worn
      ? l10n.t(isMultiple ? 'gearRole.wornOne' : 'gearImport.worn')
      : '',
    item.consumable ? l10n.t('gearImport.consumable') : '',
    gearImport.isExisting(item) ? l10n.t('gearImport.existing') : '',
  ].filter(Boolean);

  return (
    <View style={divided && styles.divided}>
      <TouchableOpacity
        style={[styles.row, hasLink && styles.rowWithLink]}
        onPress={() => gearImport.toggle(item)}
        activeOpacity={0.7}
        accessibilityRole='checkbox'
        accessibilityLabel={[
          item.name,
          getGearWeightLabel(weight, item.quantity),
          ...meta,
        ].join(', ')}
        accessibilityState={{
          checked: isSelected,
          disabled: isLocked,
        }}
      >
        <View style={styles.text}>
          <PretendardText style={styles.name} weight='medium' numberOfLines={2}>
            {item.name}
          </PretendardText>
          <PretendardText
            style={styles.meta}
            numberOfLines={isMultiple ? 2 : 1}
          >
            <GearWeightPartsView
              parts={getGearWeightParts(weight, item.quantity)}
              style={styles.meta}
            />
            {meta.map(part => ` · ${part}`).join('')}
          </PretendardText>
        </View>

        <View style={[styles.check, isSelected && styles.checkSelected]}>
          {isSelected ? (
            <Ionicons name='checkmark' size={16} color={Acg.paper} />
          ) : null}
        </View>
      </TouchableOpacity>
      {hasLink ? (
        <TouchableOpacity
          style={[styles.link, isLocked && styles.disabled]}
          onPress={() => onPressLink(item)}
          disabled={isLocked}
          activeOpacity={0.7}
          accessibilityRole='button'
          accessibilityLabel={`${item.name}, ${linkStatus}`}
          accessibilityHint={l10n.t('gearImport.catalog.hint')}
          accessibilityState={{ disabled: isLocked }}
        >
          <PretendardText style={styles.linkText} numberOfLines={2}>
            {linkStatus}
          </PretendardText>
          <Ionicons name='chevron-forward' size={16} color={Acg.textMuted} />
        </TouchableOpacity>
      ) : null}
    </View>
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
  // 아래 연결 버튼의 터치 영역이 여백을 대신한다.
  rowWithLink: {
    paddingBottom: 0,
  },
  link: {
    minHeight: 44,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  linkText: {
    ...AcgType.rowSubtitle,
    flexShrink: 1,
    color: Acg.ink,
  },
  disabled: {
    opacity: 0.4,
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
