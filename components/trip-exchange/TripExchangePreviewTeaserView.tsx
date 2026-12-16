import { FC } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { observer } from 'mobx-react-lite';
import PretendardText from '@/components/PretendardText';
import { Acg, AcgLayout, AcgPillButton, AcgType } from '@/constants/DesignTokens';
import PublicTrip from '@/model/trip-exchange/PublicTrip';
import {
  TRIP_EXCHANGE_TEASER_FADED_GEAR_SIZE,
  TRIP_EXCHANGE_TEASER_GEAR_SIZE,
} from '@/model/trip-exchange/TripExchangeConstants';
import app from '@/model/app/App';
import TripExchangeGearRowView from './TripExchangeGearRowView';
import TripExchangeSummaryView from './TripExchangeSummaryView';
import TripExchangeTripHeadView from './TripExchangeTripHeadView';

interface Props {
  trip: PublicTrip;
  onPress: (trip: PublicTrip) => void;
}

/**
 * 미리 보기 첫 여행 = 상세 맛보기 카드(TX-12). 상세(TX-5)와 같은 머리·요약을 쓰고, 장비 앞 4개를
 * 또렷하게 → 1~2개를 흰색으로 페이드 → `장비 N개 전체 보기 ›`. 카드 어디를 눌러도 여행 상세다.
 * 순백 지면 위의 한 섹션이다 — 면·그림자를 두지 않는다(HM-8). 장비가 4개 이하면 페이드·링크가 없다.
 */
const TripExchangePreviewTeaserView: FC<Props> = ({ trip, onPress }) => {
  const l10n = app.getL10n();
  const gears = trip.getGears();
  const gearCount = trip.getGearCount();
  const clearGears = gears.slice(0, TRIP_EXCHANGE_TEASER_GEAR_SIZE);
  const fadedGears = gears.slice(
    TRIP_EXCHANGE_TEASER_GEAR_SIZE,
    TRIP_EXCHANGE_TEASER_GEAR_SIZE + TRIP_EXCHANGE_TEASER_FADED_GEAR_SIZE
  );
  const hasMore = gearCount > TRIP_EXCHANGE_TEASER_GEAR_SIZE;
  const viewAllLabel = l10n.t('tripExchange.preview.viewAllGears', {
    count: gearCount,
  });
  // 카드 하나가 한 요소로 읽힌다 — 안의 장비 행은 따로 읽히지 않는다.
  const accessibilityLabel = [
    trip.getName(),
    trip.getWeightLabel(),
    ...trip.getDetailMetaParts(),
    trip.getCampSpotName(),
    l10n.t('tripExchange.detail.gearCount', { count: gearCount }),
  ]
    .filter(Boolean)
    .join(', ');

  const handlePress = () => {
    onPress(trip);
  };

  return (
    <TouchableOpacity
      onPress={handlePress}
      activeOpacity={0.8}
      accessibilityRole='button'
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={l10n.t('tripExchange.preview.teaserHint')}
      // 카드 라벨이 내용을 모두 읽으므로 안쪽 요소(박지 등)를 TalkBack이 따로 포커스하지 않게 한다.
      importantForAccessibility='no-hide-descendants'
    >
      <TripExchangeTripHeadView trip={trip} />
      <TripExchangeSummaryView trip={trip} />
      <View style={styles.gearSection}>
        {clearGears.map((gear, index) => (
          <TripExchangeGearRowView
            key={`${gear.getId()}-${index}`}
            gear={gear}
            divided={index > 0}
          />
        ))}
        {fadedGears.length > 0 && (
          <View
            pointerEvents='none'
            accessibilityElementsHidden
            importantForAccessibility='no-hide-descendants'
          >
            {fadedGears.map((gear, index) => (
              <TripExchangeGearRowView
                key={`${gear.getId()}-faded-${index}`}
                gear={gear}
                divided
              />
            ))}
            {/* 칼같은 경계 대신 흰색으로 녹아들며 끝난다 — "더 있다"만 보인다(TX-12 원칙 2). */}
            <LinearGradient
              colors={[Acg.paperClear, Acg.paper]}
              locations={[0, 0.85]}
              style={StyleSheet.absoluteFill}
              pointerEvents='none'
            />
          </View>
        )}
        {hasMore && (
          <View style={styles.viewAll}>
            <PretendardText weight='semibold' style={styles.viewAllLabel}>
              {viewAllLabel}
            </PretendardText>
            <Ionicons name='chevron-forward' size={16} color={Acg.ink} />
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  gearSection: {
    marginTop: AcgLayout.section,
  },
  viewAll: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    minHeight: AcgPillButton.minHeight,
  },
  viewAllLabel: {
    ...AcgType.control,
    color: Acg.ink,
  },
});

export default observer(TripExchangePreviewTeaserView);
