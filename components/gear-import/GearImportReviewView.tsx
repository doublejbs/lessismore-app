import { FC, useState } from 'react';
import { Keyboard, SectionList, StyleSheet, View } from 'react-native';
import { observer } from 'mobx-react-lite';
import PretendardText from '@/components/PretendardText';
import { Acg, AcgLayout, AcgType } from '@/constants/DesignTokens';
import app from '@/model/app/App';
import GearImport from '@/model/gear-import/GearImport';
import { GearImportItem } from '@/model/gear-import/GearImportItem';
import GearImportCatalogPickerView from './GearImportCatalogPickerView';
import GearImportFooterView from './GearImportFooterView';
import GearImportReviewHeaderView from './GearImportReviewHeaderView';
import GearImportRowView from './GearImportRowView';

interface Props {
  gearImport: GearImport;
  onSave: () => void;
}

/** 2단계 — 가져올 항목 확인(GE-10). 수백 개짜리 목록도 있어 가상화 목록으로 그린다. */
const GearImportReviewView: FC<Props> = ({ gearImport, onSave }) => {
  const l10n = app.getL10n();
  // 닫히는 동안에도 내용이 남아 있도록 항목과 열림 상태를 따로 둔다.
  const [pickerItem, setPickerItem] = useState<GearImportItem | null>(null);
  const [isPickerVisible, setIsPickerVisible] = useState(false);

  const handlePressLink = (item: GearImportItem) => {
    Keyboard.dismiss();
    setPickerItem(item);
    setIsPickerVisible(true);
  };

  return (
    <View style={styles.container}>
      <SectionList
        sections={gearImport.getSections()}
        keyExtractor={item => item.key}
        renderItem={({ item, index }) => (
          <GearImportRowView
            gearImport={gearImport}
            item={item}
            divided={index > 0}
            onPressLink={handlePressLink}
          />
        )}
        renderSectionHeader={({ section }) => (
          <View style={styles.sectionHeader}>
            <PretendardText
              style={styles.sectionTitle}
              weight='semibold'
              accessibilityRole='header'
            >
              {section.title || l10n.t('gearImport.uncategorized')}
            </PretendardText>
          </View>
        )}
        ListHeaderComponent={
          <GearImportReviewHeaderView gearImport={gearImport} />
        }
        stickySectionHeadersEnabled
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps='handled'
        keyboardDismissMode='on-drag'
        initialNumToRender={12}
        windowSize={11}
      />
      <GearImportFooterView gearImport={gearImport} onSave={onSave} />
      {pickerItem ? (
        <GearImportCatalogPickerView
          gearImport={gearImport}
          item={pickerItem}
          visible={isPickerVisible}
          onClose={() => setIsPickerVisible(false)}
        />
      ) : null}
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
  // 머리글이 위에 붙어 있을 때 아래 행이 비치지 않게 지면색을 깐다.
  sectionHeader: {
    backgroundColor: Acg.paper,
    paddingTop: 16,
    paddingBottom: 4,
  },
  sectionTitle: {
    ...AcgType.sectionTitle,
    color: Acg.ink,
  },
});

export default observer(GearImportReviewView);
