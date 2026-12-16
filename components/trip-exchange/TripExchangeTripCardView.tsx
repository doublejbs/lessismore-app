import { FC, useRef } from 'react';
import {
  StyleProp,
  StyleSheet,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { BlurTargetView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import { observer } from 'mobx-react-lite';
import PretendardText from '@/components/PretendardText';
import AcgDisplayText from '@/components/acg/AcgDisplayText';
import { Acg, AcgLayout, AcgRadius, AcgType } from '@/constants/DesignTokens';
import TripExchangeBlurSurface from '@/model/trip-exchange/TripExchangeBlurSurface';
import PublicTrip from '@/model/trip-exchange/PublicTrip';
import { TRIP_EXCHANGE_COMPOSITION_LIMIT } from '@/model/trip-exchange/TripExchangeConstants';
import { formatGearWeight } from '@/model/trip-exchange/TripExchangeFormat';
import app from '@/model/app/App';
import TripExchangeBlurVeilView, {
  TRIP_EXCHANGE_BLUR_EDGE_HEIGHT,
} from './TripExchangeBlurVeilView';
import TripExchangeCategoryBarView from './TripExchangeCategoryBarView';

interface Props {
  trip: PublicTrip;
  onPress: (trip: PublicTrip) => void;
  // 미리 보기(TX-12)의 흐린 카드 — 누를 수 없다(포커스 숨김은 감싸는 쪽이 맡는다).
  disabled?: boolean;
  // 미리 보기(TX-12)의 첫 카드 — 차트까지만 또렷하고 장비 줄부터는 흐린다. 카드는 그대로 눌린다.
  gearsLocked?: boolean;
  // 캐러셀 폭 등 자리 조정용(HM-18).
  style?: StyleProp<ViewStyle>;
}

// 범례에 보일 카테고리 수(TX-4 — 상위 3개만 한 줄).
const LEGEND_LIMIT = 3;

/**
 * 공유 여행 목록 아이템 = 상세 미리 보기 카드(TX-4). 홈(HM-18)·미리 보기(TX-12)·전체 목록·장비별
 * 여행(TX-10) 공용. 위 → 아래: 이름 + 메타 → 총 무게 + 카테고리 막대 → 주요 장비 3줄 → `외 N개` + 셰브론.
 * 연회색 면 + 모서리 12, 그림자 없음(HM-8). 카드 전체가 버튼 하나이고 라벨은 쉼표로 이어 한 번에 읽는다.
 */
const TripExchangeTripCardView: FC<Props> = ({
  trip,
  onPress,
  disabled = false,
  gearsLocked = false,
  style,
}) => {
  const l10n = app.getL10n();
  const blurTargetRef = useRef<View>(null);
  const metaParts = trip.getListMetaParts();
  const compositionGears = trip.getCompositionGears(
    TRIP_EXCHANGE_COMPOSITION_LIMIT
  );
  const remainingCount = trip.getCompositionRemainingCount(
    TRIP_EXCHANGE_COMPOSITION_LIMIT
  );
  // 이름이 하나도 없으면 `외 N개`만 남아 어색하므로 그리지 않는다.
  const compositionMore =
    compositionGears.length > 0 && remainingCount > 0
      ? l10n.t('tripExchange.list.compositionMore', { count: remainingCount })
      : '';
  // 스크린 리더는 가운뎃점을 읽으므로 라벨에서는 쉼표로 잇는다.
  const accessibilityLabel = [
    trip.getName(),
    trip.getWeightLabel(),
    ...metaParts,
    // 흐린 장비 줄은 읽지 않는다(TX-12 — 흐린 내용은 스크린 리더에서도 숨긴다).
    ...(gearsLocked
      ? []
      : [
          ...compositionGears.map(
            gear =>
              `${gear.getDisplayName()} ${formatGearWeight(gear.getWeight())}`
          ),
          compositionMore,
        ]),
  ]
    .filter(Boolean)
    .join(', ');

  const renderBody = () => {
    return (
      <>
        {compositionGears.length > 0 ? (
          <View style={styles.gears}>
            {compositionGears.map((gear, index) => (
              <View key={`${gear.getId()}-${index}`} style={styles.gearLine}>
                <PretendardText style={styles.gearName} numberOfLines={1}>
                  {gear.getDisplayName()}
                </PretendardText>
                <AcgDisplayText style={styles.gearWeight}>
                  {formatGearWeight(gear.getWeight())}
                </AcgDisplayText>
              </View>
            ))}
          </View>
        ) : null}
        {/* 캐러셀에서 카드 높이를 맞출 때 꼬리를 바닥에 붙인다. */}
        <View style={styles.spacer} />
        <View style={styles.footer}>
          <PretendardText style={styles.more} numberOfLines={1}>
            {compositionMore}
          </PretendardText>
          <Ionicons name='chevron-forward' size={16} color={Acg.textMuted} />
        </View>
      </>
    );
  };

  const handlePress = () => {
    onPress(trip);
  };

  return (
    <TouchableOpacity
      style={[styles.card, style]}
      onPress={handlePress}
      disabled={disabled}
      activeOpacity={0.7}
      accessibilityRole='button'
      accessibilityLabel={accessibilityLabel}
    >
      <View style={styles.head}>
        <PretendardText style={styles.name} weight='medium' numberOfLines={2}>
          {trip.getName()}
        </PretendardText>
        {metaParts.length > 0 ? (
          <PretendardText style={styles.meta} numberOfLines={1}>
            {metaParts.join(l10n.t('common.metaSeparator'))}
          </PretendardText>
        ) : null}
      </View>
      <View style={styles.weightBlock}>
        <AcgDisplayText style={styles.weight}>
          {trip.getWeightLabel()}
        </AcgDisplayText>
        <TripExchangeCategoryBarView
          shares={trip.getCategoryShares()}
          legendLimit={LEGEND_LIMIT}
        />
      </View>
      {gearsLocked ? (
        <View style={styles.lockedBody}>
          <BlurTargetView ref={blurTargetRef} style={styles.lockedBodyContent}>
            {renderBody()}
          </BlurTargetView>
          <TripExchangeBlurVeilView
            blurTarget={blurTargetRef}
            surface={TripExchangeBlurSurface.Card}
          />
        </View>
      ) : (
        renderBody()
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    padding: AcgLayout.communityCardPadding,
    gap: AcgLayout.communityCardGap,
    backgroundColor: Acg.controlFill,
    borderRadius: AcgRadius.thumb,
  },
  head: {
    gap: 2,
  },
  name: {
    ...AcgType.rowTitle,
    color: Acg.ink,
  },
  // 카드 메타는 보조색이다(TX-4) — 수치·이름보다 한 단 뒤로 물러난다.
  meta: {
    ...AcgType.rowSubtitle,
    color: Acg.textMuted,
  },
  weightBlock: {
    gap: 10,
  },
  weight: {
    ...AcgType.displaySmall,
    color: Acg.ink,
  },
  gears: {
    gap: 6,
  },
  gearLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  gearName: {
    ...AcgType.rowSubtitle,
    color: Acg.ink,
    flex: 1,
    minWidth: 0,
  },
  gearWeight: {
    ...AcgType.rowSubtitle,
    color: Acg.ink,
  },
  // 흐린 자리는 카드 좌우·아래 끝까지 넓힌다 — 블러가 안쪽 패딩에서 칼같이 잘리지 않게(TX-12).
  lockedBody: {
    flexGrow: 1,
    // 차트 바로 아래부터 블러가 서서히 걸리게 위로 넓힌다 — 장비 첫 줄은 구간 끝(다 흐려진 뒤)에서 시작한다.
    marginTop: -AcgLayout.communityCardGap,
    marginHorizontal: -AcgLayout.communityCardPadding,
    marginBottom: -AcgLayout.communityCardPadding,
    borderBottomLeftRadius: AcgRadius.thumb,
    borderBottomRightRadius: AcgRadius.thumb,
    overflow: 'hidden',
  },
  lockedBodyContent: {
    flexGrow: 1,
    padding: AcgLayout.communityCardPadding,
    paddingTop: TRIP_EXCHANGE_BLUR_EDGE_HEIGHT,
    gap: AcgLayout.communityCardGap,
  },
  spacer: {
    flexGrow: 1,
    marginTop: -AcgLayout.communityCardGap,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  more: {
    ...AcgType.rowSubtitle,
    color: Acg.textMuted,
    flex: 1,
  },
});

export default observer(TripExchangeTripCardView);
