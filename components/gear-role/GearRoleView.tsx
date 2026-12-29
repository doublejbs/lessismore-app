import { FC, useEffect } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stack } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { observer } from 'mobx-react-lite';
import CategoryChipView from '@/components/browse/CategoryChipView';
import PretendardText from '@/components/PretendardText';
import AcgDisplayText from '@/components/acg/AcgDisplayText';
import {
  Acg,
  AcgLayout,
  AcgPillButton,
  AcgType,
  Spacing,
} from '@/constants/DesignTokens';
import app from '@/model/app/App';
import Gear from '@/model/gear/Gear';
import GearRole from '@/model/gear-role/GearRole';
import GearRoleEdit from '@/model/gear-role/GearRoleEdit';
import { getGearRoleLabel } from '@/model/gear-role/GearRoleLabel';
import { formatRoundedTotalWeight } from '@/model/weight/WeightText';
import GearRoleGearView from './GearRoleGearView';

interface Props {
  gearRoleEdit: GearRoleEdit;
}

// LG-1: iOS만 네이티브 투명 헤더를 쓰고, Android/Web은 커스텀 뒤로 버튼을 둔다.
const IS_IOS = Platform.OS === 'ios';
const NATIVE_HEADER_HEIGHT = 44;

const EDITABLE_ROLES = [GearRole.Worn, GearRole.Consumable] as const;

// 착용·소모품 나누기(BW-3).
const GearRoleView: FC<Props> = ({ gearRoleEdit }) => {
  const insets = useSafeAreaInsets();
  const l10n = app.getL10n();
  const saving = gearRoleEdit.isSaving();

  useEffect(() => {
    void gearRoleEdit.initialize();

    return () => {
      gearRoleEdit.dispose();
    };
  }, [gearRoleEdit]);

  const handlePressBack = () => {
    gearRoleEdit.back();
  };

  const handlePressRetry = () => {
    void gearRoleEdit.initialize();
  };

  const handlePressConfirm = () => {
    void gearRoleEdit.save();
  };

  const renderGear = ({ item, index }: { item: Gear; index: number }) => (
    <GearRoleGearView
      gear={item}
      gearRoleEdit={gearRoleEdit}
      divided={index > 0}
    />
  );

  const renderPlaceholder = () => (
    <View style={styles.placeholder}>
      {gearRoleEdit.isLoadFailed() ? (
        <>
          <PretendardText style={styles.errorText}>
            {l10n.t('gearRole.loadFailed')}
          </PretendardText>
          <TouchableOpacity
            style={styles.retryButton}
            onPress={handlePressRetry}
            activeOpacity={0.7}
            accessibilityRole='button'
          >
            <PretendardText weight='medium' style={styles.buttonLabel}>
              {l10n.t('common.retry')}
            </PretendardText>
          </TouchableOpacity>
        </>
      ) : (
        <ActivityIndicator color={Acg.ink} />
      )}
    </View>
  );

  const renderContent = () => (
    <>
      <View style={styles.baseWeight} accessible>
        <PretendardText style={styles.baseWeightLabel}>
          {l10n.t('gearRole.baseWeight')}
        </PretendardText>
        <AcgDisplayText style={styles.baseWeightValue}>
          {formatRoundedTotalWeight(gearRoleEdit.getBaseWeight())}
        </AcgDisplayText>
      </View>

      <View style={styles.chips}>
        {EDITABLE_ROLES.map(role => (
          <CategoryChipView
            key={role}
            label={getGearRoleLabel(role)}
            selected={gearRoleEdit.getActiveRole() === role}
            onPress={() => gearRoleEdit.setActiveRole(role)}
          />
        ))}
      </View>

      <FlatList
        data={gearRoleEdit.getGears()}
        renderItem={renderGear}
        keyExtractor={gear => gear.getId()}
        style={styles.list}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      />

      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.confirmButton, saving && styles.confirmButtonDisabled]}
          onPress={handlePressConfirm}
          disabled={saving}
          activeOpacity={0.8}
          accessibilityRole='button'
          accessibilityState={{ disabled: saving, busy: saving }}
        >
          <PretendardText weight='semibold' style={styles.buttonLabel}>
            {l10n.t('common.done')}
          </PretendardText>
        </TouchableOpacity>
      </View>
    </>
  );

  return (
    <View
      style={[
        styles.container,
        IS_IOS && {
          paddingTop: insets.top + NATIVE_HEADER_HEIGHT + Spacing.item,
        },
      ]}
    >
      <Stack.Screen
        options={{
          headerShown: IS_IOS,
          headerTransparent: true,
          headerTitle: '',
          headerBackButtonDisplayMode: 'minimal',
        }}
      />
      {!IS_IOS && (
        <TouchableOpacity
          style={styles.backButton}
          onPress={handlePressBack}
          accessibilityRole='button'
          accessibilityLabel={l10n.t('common.back')}
        >
          <Ionicons name='chevron-back' size={24} color={Acg.ink} />
        </TouchableOpacity>
      )}

      <PretendardText
        weight='semibold'
        style={styles.title}
        accessibilityRole='header'
      >
        {l10n.t('gearRole.title')}
      </PretendardText>

      {gearRoleEdit.isInitialized() ? renderContent() : renderPlaceholder()}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  backButton: {
    width: 44,
    height: 44,
    // 아이콘의 왼쪽 끝을 화면 패딩 선에 맞춘다.
    marginLeft: -10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    ...AcgType.screenTitle,
    color: Acg.ink,
  },
  baseWeight: {
    marginTop: Spacing.section,
    gap: 2,
  },
  baseWeightLabel: {
    ...AcgType.meta,
    color: Acg.textMuted,
  },
  baseWeightValue: {
    ...AcgType.displayLarge,
    color: Acg.ink,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: AcgLayout.chipGap,
    marginTop: 16,
    marginBottom: 8,
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingBottom: 16,
  },
  footer: {
    paddingVertical: Spacing.item,
  },
  confirmButton: {
    minHeight: 52,
    paddingVertical: 14,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Acg.lime,
  },
  confirmButtonDisabled: {
    opacity: 0.5,
  },
  buttonLabel: {
    ...AcgType.control,
    color: Acg.ink,
  },
  placeholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  errorText: {
    ...AcgType.body,
    color: Acg.textMuted,
    textAlign: 'center',
  },
  retryButton: {
    ...AcgPillButton,
    justifyContent: 'center',
    backgroundColor: Acg.controlFill,
  },
});

export default observer(GearRoleView);
