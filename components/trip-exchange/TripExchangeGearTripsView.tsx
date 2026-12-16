import { FC } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { observer } from 'mobx-react-lite';
import { useRouter } from 'expo-router';
import Layout from '@/components/Layout';
import PretendardText from '@/components/PretendardText';
import AcgSectionHeaderView from '@/components/acg/AcgSectionHeaderView';
import { Acg, AcgLayout, AcgRow, AcgType } from '@/constants/DesignTokens';
import TripExchangeDetailSource from '@/model/trip-exchange/TripExchangeDetailSource';
import TripExchangeGearTrips from '@/model/trip-exchange/TripExchangeGearTrips';
import app from '@/model/app/App';
import PublicTripListView from './PublicTripListView';
import TripExchangeHeaderView, {
  IS_IOS,
  TRIP_EXCHANGE_IOS_EDGES,
} from './TripExchangeHeaderView';

interface Props {
  gearTrips: TripExchangeGearTrips;
}

/**
 * 장비별 여행(TX-10) — 제목 = 장비 표시 이름, 부제 = 브랜드·무게. 위에 `장비 정보 보기`, 아래로 이 장비가
 * 담긴 공유 여행(최근 공유순, 무한 스크롤). 동의 없이 열린다.
 */
const TripExchangeGearTripsView: FC<Props> = ({ gearTrips }) => {
  const router = useRouter();
  const l10n = app.getL10n();
  const gear = gearTrips.getGear();
  const title = gear ? gear.getDisplayName() : l10n.t('tripExchange.gearTrips.title');
  const subtitle = gearTrips.getSubtitle();

  const handleOpenGear = () => {
    router.push(`/gear-detail/${gearTrips.getGearId()}`);
  };

  const handleLoadMore = () => {
    void gearTrips.loadMore();
  };

  const handleRetry = () => {
    void gearTrips.getPager().reload();
  };

  const header = (
    <View style={styles.header}>
      <PretendardText weight='semibold' style={styles.title}>
        {title}
      </PretendardText>
      {subtitle ? (
        <PretendardText style={styles.subtitle}>{subtitle}</PretendardText>
      ) : null}
      <TouchableOpacity
        style={styles.gearInfoRow}
        onPress={handleOpenGear}
        activeOpacity={0.7}
        accessibilityRole='button'
      >
        <PretendardText weight='medium' style={styles.gearInfoLabel}>
          {l10n.t('tripExchange.gearTrips.gearInfo')}
        </PretendardText>
        <Ionicons name='chevron-forward' size={16} color={Acg.textMuted} />
      </TouchableOpacity>
      {/* 장비 이름을 모르면 화면 제목이 이미 같은 문구라 섹션 머리를 겹쳐 두지 않는다. */}
      {gear ? (
        <View style={styles.sectionHeader}>
          <AcgSectionHeaderView title={l10n.t('tripExchange.gearTrips.sectionTitle')} />
        </View>
      ) : null}
    </View>
  );

  const empty = (
    <PretendardText style={styles.emptyText}>
      {l10n.t('tripExchange.gearTrips.empty')}
    </PretendardText>
  );

  return (
    <Layout
      paddingHorizontal={0}
      edges={IS_IOS ? TRIP_EXCHANGE_IOS_EDGES : undefined}
    >
      {/* 장비 이름은 본문 제목이 주인공이라 내비 타이틀은 비워 중복을 피한다(배낭 상세와 같은 관례). */}
      <TripExchangeHeaderView title='' />
      <View style={styles.body}>
        <PublicTripListView
          pager={gearTrips.getPager()}
          source={TripExchangeDetailSource.Gear}
          header={header}
          empty={empty}
          onLoadMore={handleLoadMore}
          onRetry={handleRetry}
          bottomInset={AcgLayout.section}
          automaticInset={IS_IOS}
        />
      </View>
    </Layout>
  );
};

const styles = StyleSheet.create({
  // 헤더(Android 커스텀)가 자체 좌우 패딩을 가지므로 화면 패딩은 본문에만 둔다.
  body: {
    flex: 1,
    paddingHorizontal: AcgLayout.screenPadding,
  },
  header: {
    paddingTop: 8,
  },
  title: {
    ...AcgType.screenTitle,
    color: Acg.ink,
  },
  subtitle: {
    ...AcgType.rowSubtitle,
    color: Acg.textMuted,
    marginTop: 4,
  },
  gearInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
    marginTop: 12,
    paddingVertical: AcgRow.paddingVertical / 2,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: Acg.hairline,
  },
  gearInfoLabel: {
    ...AcgType.control,
    color: Acg.ink,
  },
  sectionHeader: {
    marginTop: AcgLayout.section,
  },
  emptyText: {
    ...AcgType.body,
    color: Acg.textMuted,
    textAlign: 'center',
    marginTop: AcgLayout.emptyStateTop,
  },
});

export default observer(TripExchangeGearTripsView);
