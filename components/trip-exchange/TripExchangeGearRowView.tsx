import { FC, ReactNode } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { observer } from 'mobx-react-lite';
import PretendardText from '@/components/PretendardText';
import AcgDisplayText from '@/components/acg/AcgDisplayText';
import { Acg, AcgRow, AcgType } from '@/constants/DesignTokens';
import { getFineCategoryLabel } from '@/model/gear/GearCategoryGroups';
import PublicTripGear from '@/model/trip-exchange/PublicTripGear';
import { formatGearWeight } from '@/model/trip-exchange/TripExchangeFormat';
import app from '@/model/app/App';

interface Props {
  gear: PublicTripGear;
  divided: boolean;
  /**
   * 없으면 정적 행이다 — 미리 보기 맛보기 카드(TX-12)처럼 바깥 카드 전체가 눌리는 자리. 셰브론도
   * 따로 읽히는 접근성 요소도 두지 않는다(카드 라벨이 대신 읽힌다).
   */
  onPress?: (gear: PublicTripGear) => void;
}

/**
 * 여행 상세의 장비 행(TX-5) — 배낭 상세 장비 행과 같은 층(브랜드 → 이름 → 메타). 썸네일은 없다(TX-1).
 * 카탈로그 장비는 누르면 장비별 여행(TX-10)으로, 커스텀 장비는 누를 수 없다(셰브론 없음).
 * `onPress`가 없으면 정적 행(TX-12 맛보기 카드).
 */
const TripExchangeGearRowView: FC<Props> = ({ gear, divided, onPress }) => {
  const company = gear.getDisplayCompany();
  const category = getFineCategoryLabel(gear.getCategory());
  const weightLabel = formatGearWeight(gear.getWeight());
  const isPressable = Boolean(onPress) && !gear.isCustom();
  const metaTail = category
    ? `${app.getL10n().t('common.metaSeparator')}${category}`
    : '';

  const handlePress = () => {
    onPress?.(gear);
  };

  const content: ReactNode = (
    <>
      <View style={styles.text}>
        {company ? (
          <PretendardText style={styles.company} numberOfLines={1}>
            {company}
          </PretendardText>
        ) : null}
        <PretendardText style={styles.name} weight='medium' numberOfLines={2}>
          {gear.getDisplayName()}
        </PretendardText>
        <PretendardText style={styles.meta} numberOfLines={1}>
          <AcgDisplayText style={styles.meta}>{weightLabel}</AcgDisplayText>
          {metaTail}
        </PretendardText>
      </View>
      {isPressable && (
        <Ionicons name='chevron-forward' size={16} color={Acg.textMuted} />
      )}
    </>
  );
  const accessibilityLabel = [company, gear.getDisplayName(), weightLabel, category]
    .filter(Boolean)
    .join(', ');

  if (!onPress) {
    return <View style={[styles.row, divided && styles.divided]}>{content}</View>;
  }

  if (!isPressable) {
    return (
      <View
        style={[styles.row, divided && styles.divided]}
        accessible
        accessibilityLabel={accessibilityLabel}
      >
        {content}
      </View>
    );
  }

  return (
    <TouchableOpacity
      style={[styles.row, divided && styles.divided]}
      onPress={handlePress}
      activeOpacity={0.7}
      accessibilityRole='button'
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={app.getL10n().t('tripExchange.detail.gearHint')}
    >
      {content}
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
  divided: {
    borderTopWidth: 1,
    borderTopColor: Acg.hairline,
  },
  text: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  company: {
    ...AcgType.meta,
    color: Acg.textMuted,
  },
  name: {
    ...AcgType.rowTitle,
    color: Acg.ink,
  },
  meta: {
    ...AcgType.rowSubtitle,
    color: Acg.ink,
  },
});

export default observer(TripExchangeGearRowView);
