import { FC } from 'react';
import { StyleSheet, View } from 'react-native';
import { observer } from 'mobx-react-lite';
import PretendardText from '@/components/PretendardText';
import GearImportReviewHeaderView from '@/components/gear-import/GearImportReviewHeaderView';
import { Acg, AcgType } from '@/constants/DesignTokens';
import app from '@/model/app/App';
import GearPaste from '@/model/gear-paste/GearPaste';
import {
  MAX_PASTED_ITEMS,
  MAX_PASTED_LENGTH,
} from '@/model/gear-paste/PastedGearList';

interface Props {
  gearPaste: GearPaste;
}

// 목록 위 — 다 읽지 못한 부분 안내와 여행 만들기·전체 선택(GE-12).
const GearPasteReviewHeaderView: FC<Props> = ({ gearPaste }) => {
  const l10n = app.getL10n();
  const skippedCount = gearPaste.getSkippedCount();
  const notices = [
    gearPaste.isTooLong()
      ? l10n.t('gearPaste.tooLong', {
          limit: MAX_PASTED_LENGTH.toLocaleString('en-US'),
        })
      : '',
    skippedCount > 0
      ? l10n.t('gearPaste.skipped', {
          count: skippedCount,
          limit: MAX_PASTED_ITEMS,
        })
      : '',
  ].filter(Boolean);

  return (
    <View style={styles.container}>
      {notices.map(notice => (
        <PretendardText key={notice} style={styles.notice}>
          {notice}
        </PretendardText>
      ))}
      <GearImportReviewHeaderView review={gearPaste.getReview()} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: 8,
  },
  notice: {
    ...AcgType.body,
    color: Acg.ink,
  },
});

export default observer(GearPasteReviewHeaderView);
