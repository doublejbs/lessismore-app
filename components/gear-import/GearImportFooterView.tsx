import { FC } from 'react';
import { StyleSheet, View } from 'react-native';
import { observer } from 'mobx-react-lite';
import PretendardText from '@/components/PretendardText';
import AcgDisplayText from '@/components/acg/AcgDisplayText';
import { Acg, AcgLayout, AcgType } from '@/constants/DesignTokens';
import app from '@/model/app/App';
import GearImportReview from '@/model/gear-import/GearImportReview';
import GearImportSaveError from '@/model/gear-import/GearImportSaveError';
import GearImportPrimaryButtonView from './GearImportPrimaryButtonView';
import { formatCompactTotalWeight } from '@/model/weight/WeightText';

interface Props {
  review: GearImportReview;
  onSave: () => void;
  // 주 버튼 문구. 생략하면 `{n}개 가져오기`다.
  saveLabel?: string;
  // 저장하는 동안의 문구와, 앞선 저장이 끝나지 않았을 때의 안내. 생략하면 GE-10 문구다.
  savingLabel?: string;
  pendingNotice?: string;
  // 합계에 덧붙일 말.
  note?: string;
}

const ERROR_MESSAGE_KEYS: Record<GearImportSaveError, string> = {
  [GearImportSaveError.Offline]: 'gearImport.saveError.offline',
  [GearImportSaveError.Gear]: 'gearImport.saveError.gear',
  [GearImportSaveError.Trip]: 'gearImport.saveError.trip',
};

// 하단 고정 — 선택 개수·합계 무게와 주 액션(GE-10).
const GearImportFooterView: FC<Props> = ({
  review,
  onSave,
  saveLabel,
  savingLabel,
  pendingNotice,
  note = '',
}) => {
  const l10n = app.getL10n();
  const count = review.getSelectedCount();
  const isSaving = review.isSaving();
  const saveError = review.getSaveError();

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

      {review.hasPendingWrite() && !isSaving ? (
        <PretendardText
          style={styles.notice}
          accessibilityRole='alert'
          accessibilityLiveRegion='polite'
        >
          {pendingNotice ?? l10n.t('gearImport.pendingNotice')}
        </PretendardText>
      ) : null}

      <View style={styles.summary}>
        <View style={styles.summaryText}>
          <PretendardText style={styles.count}>
            {l10n.t('gearImport.selectedCount', { count })}
          </PretendardText>
          {note ? (
            <PretendardText style={styles.note}>{note}</PretendardText>
          ) : null}
        </View>
        <AcgDisplayText style={styles.weight}>
          {formatCompactTotalWeight(review.getSelectedWeight())}
        </AcgDisplayText>
      </View>

      <GearImportPrimaryButtonView
        label={
          isSaving
            ? (savingLabel ?? l10n.t('gearImport.saving'))
            : (saveLabel ?? l10n.t('gearImport.save', { count }))
        }
        onPress={onSave}
        disabled={!review.canSave()}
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
  summaryText: {
    flexShrink: 1,
    gap: 2,
  },
  count: {
    ...AcgType.control,
    color: Acg.ink,
  },
  note: {
    ...AcgType.meta,
    color: Acg.textMuted,
  },
  weight: {
    ...AcgType.displaySmall,
    color: Acg.ink,
  },
});

export default observer(GearImportFooterView);
