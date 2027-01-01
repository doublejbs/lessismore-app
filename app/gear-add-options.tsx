import { Platform, View, StyleSheet, TouchableOpacity } from 'react-native';
import { Href, useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import PretendardText from '@/components/PretendardText';
import { AcgType, Color, Radius } from '@/constants/DesignTokens';
import app from '@/model/app/App';
import SearchTabEntry from '@/model/search/SearchTabEntry';

// GE-8: 장비 추가 진입 시트 — 배낭 추가 시트(BAG-2, bag-add-options)와 동일한 네이티브 formSheet.
// 검색으로 추가 / 직접 입력 두 갈래에, 창고 컨텍스트에서는 목록 붙여넣기(GE-12)와 LighterPack 가져오기(GE-10)를 더한다. 배낭 편집에서 진입하면 bagId를 넘겨 해당 배낭 컨텍스트로 이어간다.
// 항목 선택 시 탭으로 돌아가지 않고 다음 화면으로 바로 replace(중간 탭 리로드 노출 방지).
const GearAddOptionsScreen = () => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { bagId } = useLocalSearchParams<{ bagId?: string }>();

  const select = (type: 'search' | 'custom') => {
    if (type === 'search') {
      // 창고는 탐색 탭으로(둘러보기+검색 그대로), 배낭은 검색 모달로 그 배낭에 바로 담기.
      // 탐색 탭은 시트를 연 화면 위에 쌓인다 — `from`으로 알려 뒤로 버튼을 띄운다(SR-13).
      router.replace(
        bagId
          ? `/search?bagId=${bagId}`
          : `/(tabs)/search?from=${SearchTabEntry.GearAdd}`
      );
    } else {
      router.replace(bagId ? `/custom/bag-gear/${bagId}` : '/custom');
    }
  };

  // GE-10: 창고 컨텍스트에서만 보인다. 웹은 LighterPack 응답에 CORS 허용이 없어 숨긴다.
  const isImportVisible = !bagId && Platform.OS !== 'web';

  const openWithLogIn = (href: Href) => {
    if (!app.getFirebase().isLoggedIn()) {
      router.back();
      app.getLogInAlertManager()?.show();

      return;
    }

    router.replace(href);
  };

  const handlePressPaste = () => {
    app.getAnalyticsManager()?.logClick('gear_paste_open');
    openWithLogIn('/gear-paste');
  };

  const handlePressImport = () => {
    app.getAnalyticsManager()?.logClick('gear_import_open');
    openWithLogIn('/gear-import');
  };

  return (
    <View
      style={[
        styles.container,
        { paddingBottom: Math.max(insets.bottom - 16, 12) },
      ]}
    >
      <View style={styles.header}>
        <PretendardText style={styles.title} weight='bold'>
          {app.getL10n().t('app.gearAdd.title')}
        </PretendardText>
      </View>

      <TouchableOpacity
        style={styles.row}
        onPress={() => select('search')}
        activeOpacity={0.7}
        accessibilityRole='button'
        accessibilityLabel={app.getL10n().t('app.gearAdd.search')}
      >
        <View style={styles.iconTile}>
          <Ionicons name='search' size={20} color={Color.textPrimary} />
        </View>
        <View style={styles.rowTextWrap}>
          <PretendardText style={styles.rowTitle} weight='semibold'>
            {app.getL10n().t('app.gearAdd.search')}
          </PretendardText>
          <PretendardText style={styles.rowSubtitle}>
            {app.getL10n().t('app.gearAdd.searchSubtitle')}
          </PretendardText>
        </View>
        <Ionicons name='chevron-forward' size={18} color={Color.iconMuted} />
      </TouchableOpacity>

      <View style={styles.divider} />

      <TouchableOpacity
        style={styles.row}
        onPress={() => select('custom')}
        activeOpacity={0.7}
        accessibilityRole='button'
        accessibilityLabel={app.getL10n().t('app.gearAdd.custom')}
      >
        <View style={styles.iconTile}>
          <Ionicons name='create-outline' size={20} color={Color.textPrimary} />
        </View>
        <View style={styles.rowTextWrap}>
          <PretendardText style={styles.rowTitle} weight='semibold'>
            {app.getL10n().t('app.gearAdd.custom')}
          </PretendardText>
          <PretendardText style={styles.rowSubtitle}>
            {app.getL10n().t('app.gearAdd.customSubtitle')}
          </PretendardText>
        </View>
        <Ionicons name='chevron-forward' size={18} color={Color.iconMuted} />
      </TouchableOpacity>

      {!bagId ? (
        <>
          <View style={styles.divider} />

          <TouchableOpacity
            style={styles.row}
            onPress={handlePressPaste}
            activeOpacity={0.7}
            accessibilityRole='button'
            accessibilityLabel={app.getL10n().t('app.gearAdd.paste')}
          >
            <View style={styles.iconTile}>
              <Ionicons
                name='clipboard-outline'
                size={20}
                color={Color.textPrimary}
              />
            </View>
            <View style={styles.rowTextWrap}>
              <PretendardText style={styles.rowTitle} weight='semibold'>
                {app.getL10n().t('app.gearAdd.paste')}
              </PretendardText>
              <PretendardText style={styles.rowSubtitle}>
                {app.getL10n().t('app.gearAdd.pasteSubtitle')}
              </PretendardText>
            </View>
            <Ionicons
              name='chevron-forward'
              size={18}
              color={Color.iconMuted}
            />
          </TouchableOpacity>
        </>
      ) : null}

      {isImportVisible ? (
        <>
          <View style={styles.divider} />

          <TouchableOpacity
            style={styles.row}
            onPress={handlePressImport}
            activeOpacity={0.7}
            accessibilityRole='button'
            accessibilityLabel={app.getL10n().t('app.gearAdd.import')}
          >
            <View style={styles.iconTile}>
              <Ionicons
                name='download-outline'
                size={20}
                color={Color.textPrimary}
              />
            </View>
            <View style={styles.rowTextWrap}>
              <PretendardText style={styles.rowTitle} weight='semibold'>
                {app.getL10n().t('app.gearAdd.import')}
              </PretendardText>
              <PretendardText style={styles.rowSubtitle}>
                {app.getL10n().t('app.gearAdd.importSubtitle')}
              </PretendardText>
            </View>
            <Ionicons
              name='chevron-forward'
              size={18}
              color={Color.iconMuted}
            />
          </TouchableOpacity>
        </>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: Color.background,
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  header: {
    paddingVertical: 12,
  },
  title: {
    ...AcgType.sectionTitle,
    color: Color.textPrimary,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    gap: 14,
  },
  iconTile: {
    width: 44,
    height: 44,
    borderRadius: Radius.modal,
    backgroundColor: Color.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTextWrap: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    ...AcgType.rowTitle,
    color: Color.textPrimary,
  },
  rowSubtitle: {
    ...AcgType.meta,
    color: Color.textSecondary,
  },
  divider: {
    height: 1,
    backgroundColor: Color.borderLight,
  },
});

export default GearAddOptionsScreen;
