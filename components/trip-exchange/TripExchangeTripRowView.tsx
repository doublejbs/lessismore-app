import { FC } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { observer } from 'mobx-react-lite';
import PretendardText from '@/components/PretendardText';
import AcgDisplayText from '@/components/acg/AcgDisplayText';
import { Acg, AcgRow, AcgType } from '@/constants/DesignTokens';
import PublicTrip from '@/model/trip-exchange/PublicTrip';
import app from '@/model/app/App';

interface Props {
  trip: PublicTrip;
  divided: boolean;
  onPress: (trip: PublicTrip) => void;
}

/**
 * 공유 여행 목록 행(TX-4·TX-10) — 디자인 시스템 목록 행: 이름 + 메타 한 줄.
 * 메타는 무게(콘덴스드)를 맨 앞에 두고 나머지를 ` · `로 잇는다 — `5.8kg · 1박 2일 · 1월 · 닉네임`.
 */
const TripExchangeTripRowView: FC<Props> = ({ trip, divided, onPress }) => {
  const separator = app.getL10n().t('common.metaSeparator');
  const metaParts = trip.getListMetaParts();
  const metaTail = metaParts.map(part => `${separator}${part}`).join('');

  const handlePress = () => {
    onPress(trip);
  };

  return (
    <TouchableOpacity
      style={[styles.row, divided && styles.divided]}
      onPress={handlePress}
      activeOpacity={0.7}
      accessibilityRole='button'
      accessibilityLabel={[trip.getName(), trip.getWeightLabel(), ...metaParts].join(', ')}
    >
      <View style={styles.text}>
        <PretendardText style={styles.name} weight='medium' numberOfLines={2}>
          {trip.getName()}
        </PretendardText>
        <PretendardText style={styles.meta} numberOfLines={1}>
          <AcgDisplayText style={styles.meta}>{trip.getWeightLabel()}</AcgDisplayText>
          {metaTail}
        </PretendardText>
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
});

export default observer(TripExchangeTripRowView);
