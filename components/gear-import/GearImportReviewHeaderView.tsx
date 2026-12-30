import { FC } from 'react';
import { StyleSheet, Switch, TouchableOpacity, View } from 'react-native';
import { observer } from 'mobx-react-lite';
import PretendardText from '@/components/PretendardText';
import { Acg, AcgPillButton, AcgType } from '@/constants/DesignTokens';
import app from '@/model/app/App';
import GearImport from '@/model/gear-import/GearImport';
import GearImportTextFieldView from './GearImportTextFieldView';

interface Props {
  gearImport: GearImport;
}

// 목록 위 — 여행도 만들지와 이름, 전체 선택/해제(GE-10).
const GearImportReviewHeaderView: FC<Props> = ({ gearImport }) => {
  const l10n = app.getL10n();
  const isLocked = gearImport.isLocked();
  const isTripEnabled = gearImport.isTripEnabled();

  return (
    <View style={styles.container}>
      <View style={styles.tripRow}>
        <PretendardText style={styles.tripLabel} weight='medium'>
          {l10n.t('gearImport.trip.toggle')}
        </PretendardText>
        <Switch
          value={isTripEnabled}
          onValueChange={value => gearImport.setTripEnabled(value)}
          style={styles.tripSwitch}
          disabled={isLocked}
          trackColor={{ false: Acg.controlFill, true: Acg.ink }}
          thumbColor={Acg.paper}
          ios_backgroundColor={Acg.controlFill}
          hitSlop={8}
          accessibilityLabel={l10n.t('gearImport.trip.toggle')}
        />
      </View>

      {isTripEnabled ? (
        <View style={styles.tripName}>
          <GearImportTextFieldView
            value={gearImport.getTripName()}
            onChangeText={value => gearImport.setTripName(value)}
            editable={!isLocked}
            placeholder={l10n.t('gearImport.trip.name')}
            accessibilityLabel={l10n.t('gearImport.trip.name')}
            returnKeyType='done'
          />
          <PretendardText style={styles.hint}>
            {l10n.t('gearImport.trip.dateHint')}
          </PretendardText>
        </View>
      ) : null}

      {gearImport.shouldShowQuantityHint() ? (
        <PretendardText style={styles.hint}>
          {l10n.t('gearImport.trip.quantityHint')}
        </PretendardText>
      ) : null}

      <TouchableOpacity
        style={[styles.selectAll, isLocked && styles.disabled]}
        onPress={() => gearImport.toggleAll()}
        disabled={isLocked}
        accessibilityRole='button'
        accessibilityState={{ disabled: isLocked }}
      >
        <PretendardText style={styles.selectAllText} weight='medium'>
          {l10n.t(
            gearImport.isAllSelected()
              ? 'gearImport.deselectAll'
              : 'gearImport.selectAll'
          )}
        </PretendardText>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingTop: 4,
    gap: 12,
  },
  tripRow: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  tripLabel: {
    ...AcgType.rowTitle,
    flex: 1,
    color: Acg.ink,
  },
  // RN Switch는 iOS에서 `alignSelf: 'flex-start'`를 기본으로 깔아 행의 `alignItems`를 무시한다.
  // 높이는 OS가 정하므로(iOS 26은 28pt, 이전은 31pt) 여백이 아니라 정렬로 맞춘다.
  tripSwitch: {
    alignSelf: 'center',
  },
  tripName: {
    gap: 8,
  },
  hint: {
    ...AcgType.meta,
    color: Acg.textMuted,
  },
  selectAll: {
    ...AcgPillButton,
    alignSelf: 'flex-start',
    justifyContent: 'center',
    backgroundColor: Acg.controlFill,
  },
  selectAllText: {
    ...AcgType.control,
    color: Acg.ink,
  },
  disabled: {
    opacity: 0.4,
  },
});

export default observer(GearImportReviewHeaderView);
