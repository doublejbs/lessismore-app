import { FC } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { observer } from 'mobx-react-lite';
import { Ionicons } from '@expo/vector-icons';
import PretendardText from '@/components/PretendardText';
import { Acg, AcgRadius, AcgType } from '@/constants/DesignTokens';
import app from '@/model/app/App';
import {
  CatalogCandidate,
  getCandidateLabel,
} from '@/model/gear-import/CatalogCandidate';
import GearPaste from '@/model/gear-paste/GearPaste';
import { GearPasteItem } from '@/model/gear-paste/GearPasteItem';
import GearPasteItemState from '@/model/gear-paste/GearPasteItemState';
import { formatGearWeight } from '@/model/weight/WeightText';

interface Props {
  gearPaste: GearPaste;
  item: GearPasteItem;
  onPick: (item: GearPasteItem, candidate: CatalogCandidate | null) => void;
  onLayout: () => void;
}

interface Option {
  readonly key: string;
  readonly title: string;
  readonly subtitle: string;
  readonly isSelected: boolean;
  readonly isDisabled: boolean;
  readonly candidate: CatalogCandidate | null;
}

const KEEP_KEY = 'keep';

/** 행 아래에 펼쳐지는 후보 목록(GE-12). */
const GearPasteCandidatesView: FC<Props> = ({
  gearPaste,
  item,
  onPick,
  onLayout,
}) => {
  const l10n = app.getL10n();
  const review = gearPaste.getReview();
  const linkedId = review.getLinked(item)?.id;
  const isLocked = review.isLocked();

  const toOption = (candidate: CatalogCandidate): Option => {
    const { gear, id, weight } = candidate;
    const isTaken = review.isTaken(item, candidate);

    return {
      key: id,
      title: getCandidateLabel(candidate),
      subtitle: [
        // 0g은 카탈로그에 무게가 없다는 뜻이다.
        weight > 0 ? formatGearWeight(weight) : l10n.t('gearPaste.noWeight'),
        gear.getDisplayColor(),
        gear.getDisplaySize(),
        review.isInWarehouse(candidate) ? l10n.t('gearImport.existing') : '',
        isTaken ? l10n.t('gearImport.catalog.taken') : '',
      ]
        .filter(Boolean)
        .join(l10n.t('common.metaSeparator')),
      isSelected: id === linkedId,
      isDisabled: isLocked || isTaken,
      candidate,
    };
  };

  const options: Option[] = [
    ...review.getCandidates(item).map(toOption),
    {
      key: KEEP_KEY,
      title: l10n.t('gearImport.catalog.keepAsEntered'),
      subtitle: item.name,
      isSelected: gearPaste.getState(item) === GearPasteItemState.New,
      isDisabled: isLocked,
      candidate: null,
    },
  ];

  return (
    <View
      style={styles.container}
      onLayout={onLayout}
      accessibilityRole='radiogroup'
    >
      {options.map(option => (
        <TouchableOpacity
          key={option.key}
          style={[styles.option, option.isDisabled && styles.disabled]}
          onPress={() => onPick(item, option.candidate)}
          disabled={option.isDisabled}
          activeOpacity={0.7}
          accessibilityRole='radio'
          accessibilityLabel={`${option.title}, ${option.subtitle}`}
          accessibilityState={{
            checked: option.isSelected,
            disabled: option.isDisabled,
          }}
        >
          <View style={styles.text}>
            <PretendardText style={styles.title} weight='medium'>
              {option.title}
            </PretendardText>
            <PretendardText style={styles.subtitle}>
              {option.subtitle}
            </PretendardText>
          </View>
          {option.isSelected ? (
            <Ionicons name='checkmark' size={20} color={Acg.ink} />
          ) : null}
        </TouchableOpacity>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: 14,
    paddingVertical: 6,
    borderRadius: AcgRadius.thumb,
    backgroundColor: Acg.controlFill,
  },
  option: {
    minHeight: 56,
    paddingHorizontal: 16,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  disabled: {
    opacity: 0.4,
  },
  text: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  title: {
    ...AcgType.control,
    color: Acg.ink,
  },
  subtitle: {
    ...AcgType.meta,
    color: Acg.ink,
  },
});

export default observer(GearPasteCandidatesView);
