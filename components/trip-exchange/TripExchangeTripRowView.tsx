import { FC } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { observer } from 'mobx-react-lite';
import PretendardText from '@/components/PretendardText';
import AcgDisplayText from '@/components/acg/AcgDisplayText';
import { Acg, AcgRow, AcgType } from '@/constants/DesignTokens';
import PublicTrip from '@/model/trip-exchange/PublicTrip';
import { TRIP_EXCHANGE_COMPOSITION_LIMIT } from '@/model/trip-exchange/TripExchangeConstants';
import app from '@/model/app/App';

interface Props {
  trip: PublicTrip;
  divided: boolean;
  onPress: (trip: PublicTrip) => void;
  // 미리 보기(TX-12)의 흐린 행 — 누를 수 없고 포커스도 받지 않는다.
  disabled?: boolean;
}

/**
 * 공유 여행 목록 행(TX-4·TX-10·TX-12·HM-18) — 이름 + 메타 한 줄 + 구성 한 줄.
 * 메타는 무게(콘덴스드)를 맨 앞에 두고 나머지를 ` · `로 잇는다 — `5.8kg · 1박 2일 · 1월 · 닉네임`.
 * 구성은 핵심 장비부터 이름 최대 3개 + `외 N개`(고르는 규칙은 `PublicTrip.getCompositionGears`).
 * 칩·배지 없이 글자 한 줄이다(HM-8).
 */
const TripExchangeTripRowView: FC<Props> = ({
  trip,
  divided,
  onPress,
  disabled = false,
}) => {
  const l10n = app.getL10n();
  const separator = l10n.t('common.metaSeparator');
  const metaParts = trip.getListMetaParts();
  const metaTail = metaParts.map(part => `${separator}${part}`).join('');
  const compositionNames = trip
    .getCompositionGears(TRIP_EXCHANGE_COMPOSITION_LIMIT)
    .map(gear => gear.getDisplayName());
  const remainingCount = trip.getCompositionRemainingCount(
    TRIP_EXCHANGE_COMPOSITION_LIMIT
  );
  // 이름이 하나도 없으면 `외 N개`만 남아 어색하므로 구성 줄을 그리지 않는다.
  const compositionMore =
    compositionNames.length > 0 && remainingCount > 0
      ? l10n.t('tripExchange.list.compositionMore', { count: remainingCount })
      : '';
  const compositionLabel = [compositionNames.join(separator), compositionMore]
    .filter(Boolean)
    .join(' ');
  // 스크린 리더는 가운뎃점을 읽으므로 라벨에서는 쉼표로 잇는다.
  const compositionA11yLabel = [compositionNames.join(', '), compositionMore]
    .filter(Boolean)
    .join(' ');

  const handlePress = () => {
    onPress(trip);
  };

  return (
    <TouchableOpacity
      style={[styles.row, divided && styles.divided]}
      onPress={handlePress}
      disabled={disabled}
      activeOpacity={0.7}
      accessibilityRole='button'
      accessibilityLabel={[
        trip.getName(),
        trip.getWeightLabel(),
        ...metaParts,
        compositionA11yLabel,
      ]
        .filter(Boolean)
        .join(', ')}
    >
      <View style={styles.text}>
        <PretendardText style={styles.name} weight='medium' numberOfLines={2}>
          {trip.getName()}
        </PretendardText>
        <PretendardText style={styles.meta} numberOfLines={1}>
          <AcgDisplayText style={styles.meta}>{trip.getWeightLabel()}</AcgDisplayText>
          {metaTail}
        </PretendardText>
        {compositionLabel ? (
          <PretendardText style={styles.composition} numberOfLines={1}>
            {compositionLabel}
          </PretendardText>
        ) : null}
      </View>
      <Ionicons name='chevron-forward' size={16} color={Acg.textMuted} />
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: AcgRow.minHeight,
    paddingVertical: AcgRow.paddingVertical,
  },
  // 첫 행에는 헤어라인을 두지 않는다(HM-8 — 제목 밑줄로 읽힌다).
  divided: {
    borderTopWidth: 1,
    borderTopColor: Acg.hairline,
  },
  text: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  name: {
    ...AcgType.rowTitle,
    color: Acg.ink,
  },
  // 메타는 회색이 아니라 잉크다(HM-8).
  meta: {
    ...AcgType.rowSubtitle,
    color: Acg.ink,
  },
  // 구성 줄은 보조색이다(TX-4) — 메타(잉크)보다 한 단 뒤로 물러난다.
  composition: {
    ...AcgType.rowSubtitle,
    color: Acg.textMuted,
  },
});

export default observer(TripExchangeTripRowView);
