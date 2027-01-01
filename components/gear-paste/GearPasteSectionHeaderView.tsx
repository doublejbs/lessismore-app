import { FC } from 'react';
import { StyleSheet, View } from 'react-native';
import { observer } from 'mobx-react-lite';
import PretendardText from '@/components/PretendardText';
import { Acg, AcgType } from '@/constants/DesignTokens';
import app from '@/model/app/App';
import GearPaste, { GearPasteSection } from '@/model/gear-paste/GearPaste';

interface Props {
  gearPaste: GearPaste;
  section: GearPasteSection;
}

const GearPasteSectionHeaderView: FC<Props> = ({ gearPaste, section }) => {
  const l10n = app.getL10n();
  const pickCount = section.isPick ? gearPaste.getPickCount() : 0;

  const getTitle = () => {
    if (!section.isPick) {
      return section.title || l10n.t('gearPaste.ungrouped');
    }

    return pickCount > 0
      ? l10n.t('gearPaste.pickTitle', { count: pickCount })
      : l10n.t('gearPaste.pickDone');
  };

  return (
    <View style={styles.container}>
      <PretendardText
        style={styles.title}
        weight='semibold'
        accessibilityRole='header'
      >
        {getTitle()}
      </PretendardText>
      {pickCount > 0 ? (
        <PretendardText style={styles.hint}>
          {l10n.t('gearPaste.pickHint')}
        </PretendardText>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  // 머리글이 위에 붙어 있을 때 아래 행이 비치지 않게 지면색을 깐다.
  container: {
    backgroundColor: Acg.paper,
    paddingTop: 16,
    paddingBottom: 4,
    gap: 2,
  },
  title: {
    ...AcgType.sectionTitle,
    color: Acg.ink,
  },
  hint: {
    ...AcgType.meta,
    color: Acg.textMuted,
  },
});

export default observer(GearPasteSectionHeaderView);
