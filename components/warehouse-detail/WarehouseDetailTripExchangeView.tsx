import { FC } from 'react';
import { StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { observer } from 'mobx-react-lite';
import { useRouter } from 'expo-router';
import PretendardText from '@/components/PretendardText';
import {
  Acg,
  AcgLayout,
  AcgPillButton,
  AcgRadius,
  AcgType,
  Spacing,
} from '@/constants/DesignTokens';
import useGearTripCountState from '@/hooks/useGearTripCountState';
import Gear from '@/model/gear/Gear';
import { TRIP_EXCHANGE_PAGE_SIZE } from '@/model/trip-exchange/TripExchangeConstants';
import app from '@/model/app/App';

interface Props {
  gear: Gear;
}

/**
 * 장비 상세의 `이 장비를 쓰는 여행 {n}` 행(TX-10) — 보일 공유 여행이 1개 이상일 때만 둔다.
 * 누르면 장비별 여행 화면으로 간다. 커스텀 장비에는 두지 않는다.
 */
const WarehouseDetailTripExchangeView: FC<Props> = ({ gear }) => {
  const router = useRouter();
  const { count, hasMore } = useGearTripCountState(
    gear.getId(),
    gear.getIsCustom()
  );

  // 내 여행·숨김·차단을 거른 첫 페이지에 보일 여행이 없으면 두지 않는다.
  if (count < 1) {
    return null;
  }

  // 첫 페이지 뒤로 더 있으면 정확한 수 대신 `20+`(TX-10).
  const label = hasMore
    ? app
        .getL10n()
        .t('tripExchange.gearTrips.entryMore', {
          limit: TRIP_EXCHANGE_PAGE_SIZE,
        })
    : app.getL10n().t('tripExchange.gearTrips.entry', { count });

  const handlePress = () => {
    router.push({
      pathname: '/trip-exchange/gear/[id]',
      params: { id: gear.getId() },
    });
  };

  return (
    <TouchableOpacity
      style={styles.row}
      onPress={handlePress}
      activeOpacity={0.7}
      accessibilityRole='button'
      accessibilityLabel={label}
    >
      <PretendardText weight='medium' style={styles.label}>
        {label}
      </PretendardText>
      <Ionicons name='chevron-forward' size={16} color={Acg.textMuted} />
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: AcgPillButton.minHeight,
    marginHorizontal: AcgLayout.screenPadding,
    marginBottom: AcgLayout.section,
    paddingHorizontal: AcgLayout.communityCardPadding,
    paddingVertical: Spacing.item,
    gap: Spacing.item,
    // 면 = 연회색 채움 + 모서리 12, 그림자 없음(HM-8).
    borderRadius: AcgRadius.thumb,
    backgroundColor: Acg.controlFill,
  },
  label: {
    ...AcgType.rowTitle,
    color: Acg.ink,
    flexShrink: 1,
  },
});

export default observer(WarehouseDetailTripExchangeView);
