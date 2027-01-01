import { FC, useEffect, useRef } from 'react';
import { SectionList, StyleSheet, View } from 'react-native';
import { observer } from 'mobx-react-lite';
import GearImportFooterView from '@/components/gear-import/GearImportFooterView';
import { AcgLayout } from '@/constants/DesignTokens';
import app from '@/model/app/App';
import { CatalogCandidate } from '@/model/gear-import/CatalogCandidate';
import GearPaste, { GearPasteSection } from '@/model/gear-paste/GearPaste';
import { GearPasteItem } from '@/model/gear-paste/GearPasteItem';
import { announceGearPaste } from './AnnounceGearPaste';
import GearPasteReviewHeaderView from './GearPasteReviewHeaderView';
import GearPasteRowView from './GearPasteRowView';
import GearPasteSectionHeaderView from './GearPasteSectionHeaderView';

interface Props {
  gearPaste: GearPaste;
  onSave: () => void;
}

/** 2단계 — 읽은 목록 확인과 제품 고르기(GE-12). */
const GearPasteReviewView: FC<Props> = ({ gearPaste, onSave }) => {
  const listRef = useRef<SectionList<GearPasteItem, GearPasteSection>>(null);
  // 이어서 펼친 항목. 다 그려져 높이가 정해진 뒤 그 자리로 옮긴다.
  const nextKeyRef = useRef<string | null>(null);
  const l10n = app.getL10n();
  const review = gearPaste.getReview();
  const sections = gearPaste.getSections();
  const unknownWeightCount = gearPaste.getUnknownWeightCount();

  useEffect(() => {
    const pickCount = gearPaste.getPickCount();

    announceGearPaste(
      [
        l10n.t('gearPaste.readCount', { count: gearPaste.getItemCount() }),
        pickCount > 0 ? l10n.t('gearPaste.pickTitle', { count: pickCount }) : '',
      ]
        .filter(Boolean)
        .join('. ')
    );
  }, [gearPaste, l10n]);

  const handlePick = (
    item: GearPasteItem,
    candidate: CatalogCandidate | null
  ) => {
    const hadPicks = gearPaste.getPickCount() > 0;
    const next = gearPaste.pick(item, candidate);

    nextKeyRef.current = next?.key ?? null;

    if (next) {
      announceGearPaste(l10n.t('gearPaste.nextPick', { name: next.name }));
    } else if (hadPicks && gearPaste.getPickCount() === 0) {
      announceGearPaste(l10n.t('gearPaste.pickDone'));
    }
  };

  const handleLayoutCandidates = (item: GearPasteItem) => {
    if (nextKeyRef.current !== item.key) {
      return;
    }

    nextKeyRef.current = null;

    const sectionIndex = sections.findIndex(({ isPick }) => isPick);
    const index = sections[sectionIndex]?.data.indexOf(item) ?? -1;

    if (index < 0) {
      return;
    }

    // 같은 때 접힌 앞 행의 높이까지 반영된 뒤에 옮긴다.
    requestAnimationFrame(() => {
      listRef.current?.scrollToLocation({
        sectionIndex,
        // 0은 머리글이다.
        itemIndex: index + 1,
        viewPosition: 0,
      });
    });
  };

  return (
    <View style={styles.container}>
      <SectionList<GearPasteItem, GearPasteSection>
        ref={listRef}
        sections={sections}
        keyExtractor={item => item.key}
        renderItem={({ item, index }) => (
          <GearPasteRowView
            gearPaste={gearPaste}
            item={item}
            divided={index > 0}
            onPick={handlePick}
            onLayoutCandidates={handleLayoutCandidates}
          />
        )}
        renderSectionHeader={({ section }) => (
          <GearPasteSectionHeaderView gearPaste={gearPaste} section={section} />
        )}
        ListHeaderComponent={<GearPasteReviewHeaderView gearPaste={gearPaste} />}
        // 아직 그리지 않은 행이면 옮기지 않는다 — 펼친 상태는 그대로다.
        onScrollToIndexFailed={() => {}}
        stickySectionHeadersEnabled
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps='handled'
        keyboardDismissMode='on-drag'
        initialNumToRender={12}
        windowSize={11}
      />
      <GearImportFooterView
        review={review}
        onSave={onSave}
        saveLabel={l10n.t('gearPaste.save', {
          count: review.getSelectedCount(),
        })}
        savingLabel={l10n.t('gearPaste.saving')}
        pendingNotice={l10n.t('gearPaste.pendingNotice')}
        note={
          unknownWeightCount > 0
            ? l10n.t('gearPaste.unknownWeightCount', {
                count: unknownWeightCount,
              })
            : ''
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    paddingHorizontal: AcgLayout.screenPadding,
    paddingBottom: 24,
  },
});

export default observer(GearPasteReviewView);
