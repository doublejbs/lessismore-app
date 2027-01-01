import { FC } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { observer } from 'mobx-react-lite';
import { Ionicons } from '@expo/vector-icons';
import PretendardText from '@/components/PretendardText';
import GearWeightPartsView from '@/components/gear-quantity/GearWeightPartsView';
import { Acg, AcgRow, AcgType, Color } from '@/constants/DesignTokens';
import app from '@/model/app/App';
import { getGearFilterName } from '@/model/gear/GearFilterName';
import {
  CatalogCandidate,
  getCandidateLabel,
} from '@/model/gear-import/CatalogCandidate';
import GearPaste from '@/model/gear-paste/GearPaste';
import { GearPasteItem } from '@/model/gear-paste/GearPasteItem';
import GearPasteItemState from '@/model/gear-paste/GearPasteItemState';
import { isMultipleQuantity } from '@/model/gear-quantity/GearQuantities';
import {
  formatGearQuantity,
  getGearWeightLabel,
  getGearWeightParts,
} from '@/model/gear-quantity/GearQuantityText';
import GearPasteCandidatesView from './GearPasteCandidatesView';

interface Props {
  gearPaste: GearPaste;
  item: GearPasteItem;
  // 위 행과 가르는 헤어라인. 묶음의 첫 행에는 두지 않는다.
  divided: boolean;
  onPick: (item: GearPasteItem, candidate: CatalogCandidate | null) => void;
  onLayoutCandidates: (item: GearPasteItem) => void;
}

const CHECK_SIZE = 24;

/**
 * 읽은 장비 한 줄(GE-12). 후보가 있으면 행을 눌러 후보를 펼치고 선택은 오른쪽 체크로 바꾼다.
 * 후보가 없으면 행 전체가 선택 토글이다.
 */
const GearPasteRowView: FC<Props> = ({
  gearPaste,
  item,
  divided,
  onPick,
  onLayoutCandidates,
}) => {
  const l10n = app.getL10n();
  const review = gearPaste.getReview();
  const isSelected = review.isSelected(item);
  const isLocked = review.isLocked();
  const state = gearPaste.getState(item);
  const linked = review.getLinked(item);
  const isExpandable = review.getCandidates(item).length > 0;
  const isExpanded = isExpandable && gearPaste.isExpanded(item);
  const isUnknown = gearPaste.isWeightUnknown(item);
  const isMultiple = isMultipleQuantity(item.quantity);
  const weight = review.getWeight(item);
  const meta = [
    isUnknown ? l10n.t('gearPaste.noWeight') : '',
    isUnknown && isMultiple ? formatGearQuantity(item.quantity) : '',
    // 카탈로그 제품은 카테고리도 제품을 따른다.
    linked ? '' : getGearFilterName(item.category),
    state === GearPasteItemState.Existing ? l10n.t('gearImport.existing') : '',
    state === GearPasteItemState.New && !isExpandable
      ? l10n.t('gearPaste.state.new')
      : '',
  ].filter(Boolean);

  const getStatus = () => {
    if (linked) {
      return l10n.t('gearImport.catalog.linked', {
        name: getCandidateLabel(linked),
      });
    }

    return l10n.t(
      state === GearPasteItemState.NeedsPick
        ? 'gearPaste.state.needsPick'
        : 'gearPaste.state.keptAsEntered'
    );
  };

  const checkboxState = { checked: isSelected, disabled: isLocked };
  const label = [
    item.name,
    isUnknown ? '' : getGearWeightLabel(weight, item.quantity),
    ...meta,
  ]
    .filter(Boolean)
    .join(', ');

  const text = (
    <View style={styles.text}>
      <PretendardText style={styles.name} weight='medium' numberOfLines={2}>
        {item.name}
      </PretendardText>
      <PretendardText style={styles.meta} numberOfLines={2}>
        {isUnknown ? null : (
          <GearWeightPartsView
            parts={getGearWeightParts(weight, item.quantity)}
            style={styles.meta}
          />
        )}
        {`${isUnknown || meta.length === 0 ? '' : l10n.t('common.metaSeparator')}${meta.join(l10n.t('common.metaSeparator'))}`}
      </PretendardText>
      {isExpandable ? (
        <View style={styles.status}>
          <PretendardText
            style={styles.statusText}
            weight={
              state === GearPasteItemState.NeedsPick ? 'semibold' : 'regular'
            }
            numberOfLines={2}
          >
            {getStatus()}
          </PretendardText>
          <Ionicons
            name={isExpanded ? 'chevron-up' : 'chevron-down'}
            size={16}
            color={Acg.textMuted}
          />
        </View>
      ) : null}
    </View>
  );
  const check = (
    <View style={[styles.check, isSelected && styles.checkSelected]}>
      {isSelected ? (
        <Ionicons name='checkmark' size={16} color={Acg.paper} />
      ) : null}
    </View>
  );

  if (!isExpandable) {
    return (
      <TouchableOpacity
        style={[styles.row, styles.plainRow, divided && styles.divided]}
        onPress={() => review.toggle(item)}
        disabled={isLocked}
        activeOpacity={0.7}
        accessibilityRole='checkbox'
        accessibilityLabel={label}
        accessibilityState={checkboxState}
      >
        {text}
        <View style={styles.checkArea}>{check}</View>
      </TouchableOpacity>
    );
  }

  return (
    <View style={divided && styles.divided}>
      <View style={styles.row}>
        <TouchableOpacity
          style={styles.expandArea}
          onPress={() => gearPaste.toggleExpanded(item)}
          activeOpacity={0.7}
          accessibilityRole='button'
          accessibilityLabel={`${label}, ${getStatus()}`}
          accessibilityHint={l10n.t('gearPaste.expandHint')}
          accessibilityState={{ expanded: isExpanded }}
        >
          {text}
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.checkArea}
          onPress={() => review.toggle(item)}
          disabled={isLocked}
          activeOpacity={0.7}
          accessibilityRole='checkbox'
          accessibilityLabel={item.name}
          accessibilityState={checkboxState}
        >
          {check}
        </TouchableOpacity>
      </View>
      {isExpanded ? (
        <GearPasteCandidatesView
          gearPaste={gearPaste}
          item={item}
          onPick={onPick}
          onLayout={() => onLayoutCandidates(item)}
        />
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    minHeight: AcgRow.minHeight,
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  plainRow: {
    alignItems: 'center',
    paddingVertical: AcgRow.paddingVertical,
  },
  expandArea: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: AcgRow.paddingVertical,
  },
  // 원은 행의 오른쪽 끝에 맞추고 터치 영역만 왼쪽으로 넓힌다.
  checkArea: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'flex-end',
    justifyContent: 'center',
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
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingTop: 4,
  },
  statusText: {
    ...AcgType.rowSubtitle,
    flexShrink: 1,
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

export default observer(GearPasteRowView);
