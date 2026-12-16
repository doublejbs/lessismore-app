import { FC } from 'react';
import { ActivityIndicator, StyleSheet } from 'react-native';
import { observer } from 'mobx-react-lite';
import PretendardText from '@/components/PretendardText';
import { Acg, AcgLayout, AcgType } from '@/constants/DesignTokens';
import TripExchangeConsentSource from '@/model/trip-exchange/TripExchangeConsentSource';
import TripExchangeList from '@/model/trip-exchange/TripExchangeList';
import app from '@/model/app/App';
import TripExchangeConsentView from './TripExchangeConsentView';
import TripExchangeEligibilityView from './TripExchangeEligibilityView';
import TripExchangeListView from './TripExchangeListView';

interface Props {
  // 세그먼트를 오가도 목록·조건·스크롤을 잃지 않게 BagView가 들고 있는 인스턴스(TX-4).
  list: TripExchangeList;
  // `나중에` — `여행` 세그먼트로 돌아간다(TX-2).
  onLater: () => void;
  // 자격 미달 안내의 `여행 만들기`(TX-3).
  onCreateTrip: () => void;
  // 목록 끝 여백(탭바·플로팅 버튼 몫).
  bottomInset: number;
  // 동의 화면 하단 버튼 묶음의 여백(탭바 위로 띄운다).
  actionBottomInset: number;
}

/**
 * 여행 탭 `둘러보기` 세그먼트(TX-2 ~ TX-4). 동의 전 → 동의, 자격 미달 → 안내, 자격 충족 → 목록.
 * 잠금은 앱 화면에서 강제한다(TX-8) — 공개 사본이라 데이터 차원에서 숨길 것은 없다.
 */
const TripExchangeSegmentView: FC<Props> = ({
  list,
  onLater,
  onCreateTrip,
  bottomInset,
  actionBottomInset,
}) => {
  const consentStore = app.getTripExchangeConsentStore();

  if (!consentStore || !consentStore.isLoaded()) {
    return <ActivityIndicator style={styles.loading} color={Acg.ink} />;
  }

  // 오프라인 첫 진입이라 동의 상태를 모른다 — 동의 화면을 잘못 띄우지 않고 온라인에서 보라고 안내한다(OF-3).
  if (consentStore.isOfflineUnknown()) {
    return (
      <PretendardText style={styles.offlineText}>
        {app.getL10n().t('offline.toast.onlineToView')}
      </PretendardText>
    );
  }

  if (!consentStore.isActive()) {
    return (
      <TripExchangeConsentView
        source={TripExchangeConsentSource.Segment}
        onLater={onLater}
        bottomInset={actionBottomInset}
      />
    );
  }

  if (consentStore.getEligible() !== true) {
    return (
      <TripExchangeEligibilityView consentStore={consentStore} onCreateTrip={onCreateTrip} />
    );
  }

  return <TripExchangeListView list={list} bottomInset={bottomInset} />;
};

const styles = StyleSheet.create({
  loading: {
    marginTop: AcgLayout.emptyStateTop,
  },
  offlineText: {
    ...AcgType.body,
    marginTop: AcgLayout.emptyStateTop,
    paddingHorizontal: AcgLayout.screenPadding,
    color: Acg.textMuted,
    textAlign: 'center',
  },
});

export default observer(TripExchangeSegmentView);
