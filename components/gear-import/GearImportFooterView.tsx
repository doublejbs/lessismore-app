import { FC } from 'react';
import { StyleSheet, View } from 'react-native';
import { observer } from 'mobx-react-lite';
import PretendardText from '@/components/PretendardText';
import AcgDisplayText from '@/components/acg/AcgDisplayText';
import { Acg, AcgLayout, AcgType } from '@/constants/DesignTokens';
import app from '@/model/app/App';
import GearImport from '@/model/gear-import/GearImport';
import GearImportSaveError from '@/model/gear-import/GearImportSaveError';
import GearImportPrimaryButtonView from './GearImportPrimaryButtonView';

interface Props {
  gearImport: GearImport;
  onSave: () => void;
}

const GRAMS_PER_KILOGRAM = 1000;

const ERROR_MESSAGE_KEYS: Record<GearImportSaveError, string> = {
  [GearImportSaveError.Offline]: 'gearImport.saveError.offline',
  [GearImportSaveError.Gear]: 'gearImport.saveError.gear',
  [GearImportSaveError.Trip]: 'gearImport.saveError.trip',
};

const formatWeight = (grams: number): string => {
  return grams >= GRAMS_PER_KILOGRAM
    ? `${(grams / GRAMS_PER_KILOGRAM).toFixed(2)}kg`
    : `${grams}g`;
};

// 하단 고정 — 선택 개수·합계 무게와 주 액션(GE-10).
const GearImportFooterView: FC<Props> = ({ gearImport, onSave }) => {
  const l10n = app.getL10n();
  const count = gearImport.getSelectedCount();
  const isSaving = gearImport.isSaving();
  const saveError = gearImport.getSaveError();

  return (
    <View style={styles.container}>
      {saveError ? (
        <PretendardText
          style={styles.error}
          accessibilityRole='alert'
          accessibilityLiveRegion='polite'
        >
          {l10n.t(ERROR_MESSAGE_KEYS[saveError])}
        </PretendardText>
      ) : null}

      {gearImport.hasPendingWrite() && !isSaving ? (
        <PretendardText
          style={styles.notice}
          accessibilityRole='alert'
          accessibilityLiveRegion='polite'
        >
          {l10n.t('gearImport.pendingNotice')}
        </PretendardText>
      ) : null}

      <View style={styles.summary}>
        <PretendardText style={styles.count}>
          {l10n.t('gearImport.selectedCount', { count })}
        </PretendardText>
        <AcgDisplayText style={styles.weight}>
          {formatWeight(gearImport.getSelectedWeight())}
        </AcgDisplayText>
      </View>

      <GearImportPrimaryButtonView
        label={
          isSaving
            ? l10n.t('gearImport.saving')
            : l10n.t('gearImport.save', { count })
        }
        onPress={onSave}
        disabled={!gearImport.canSave()}
        busy={isSaving}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: AcgLayout.screenPadding,
    paddingTop: 12,
    paddingBottom: 12,
    gap: 12,
    backgroundColor: Acg.paper,
    borderTopWidth: 1,
    borderTopColor: Acg.hairline,
  },
  error: {
    ...AcgType.meta,
    color: Acg.error,
  },
  notice: {
    ...AcgType.meta,
    color: Acg.ink,
  },
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  count: {
    ...AcgType.control,
    flexShrink: 1,
    color: Acg.ink,
  },
  weight: {
    ...AcgType.displaySmall,
    color: Acg.ink,
  },
});

export default observer(GearImportFooterView);
