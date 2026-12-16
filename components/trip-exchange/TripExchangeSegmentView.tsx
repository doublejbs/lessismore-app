import { FC } from 'react';
import { ActivityIndicator, StyleSheet } from 'react-native';
import { observer } from 'mobx-react-lite';
import PretendardText from '@/components/PretendardText';
import { Acg, AcgLayout, AcgShadow, AcgType } from '@/constants/DesignTokens';
import TripExchangeList from '@/model/trip-exchange/TripExchangeList';
import TripExchangePreview from '@/model/trip-exchange/TripExchangePreview';
import app from '@/model/app/App';
import TripExchangeListView from './TripExchangeListView';
import TripExchangeLockCardView from './TripExchangeLockCardView';
import TripExchangePreviewView from './TripExchangePreviewView';

interface Props {
  // 세그먼트를 오가도 목록·조건·스크롤을 잃지 않게 BagView가 들고 있는 인스턴스(TX-4).
  list: TripExchangeList;
  // 동의 전·자격 미달일 때 보이는 미리 보기(TX-12). 조회 결과는 앱 세션 동안 캐시된다.
  preview: TripExchangePreview;
  // 자격 미달 안내의 `여행 만들기`(TX-3).
  onCreateTrip: () => void;
  // 목록 끝 여백(탭바·플로팅 버튼 몫).
  bottomInset: number;
}

/**
 * 여행 탭 `둘러보기` 세그먼트(TX-2 ~ TX-4, TX-12). 동의 + 자격 → 목록·조건 검색, 아니면 미리 보기 +
 * 잠금 카드(동의 전 → 동의 화면으로, 자격 미달 → 안내). 칩을 누르자마자 동의 화면을 열지 않는다.
 * 잠금은 앱 화면에서 강제한다(TX-8) — 공개 사본이라 데이터 차원에서 숨길 것은 없다.
 */
const TripExchangeSegmentView: FC<Props> = ({
  list,
  preview,
  onCreateTrip,
  bottomInset,
}) => {
  const consentStore = app.getTripExchangeConsentStore();

  if (!consentStore || !consentStore.isLoaded()) {
    return <ActivityIndicator style={styles.loading} color={Acg.ink} />;
  }

  // 오프라인이면 미리 보기를 숨기고 온라인에서 보라고 안내한다(OF-3·OF-4, TX-12). 오프라인 첫 진입은
  // 동의 상태도 모른다 — 잠금 카드를 잘못 띄우지 않는다.
  const offlineNotice = (
    <PretendardText style={styles.offlineText}>
      {app.getL10n().t('offline.toast.onlineToView')}
    </PretendardText>
  );

  if (consentStore.isOfflineUnknown()) {
    return offlineNotice;
  }

  if (consentStore.isActive() && consentStore.getEligible() === true) {
    return <TripExchangeListView list={list} bottomInset={bottomInset} />;
  }

  if (app.getNetworkStatus().isOffline()) {
    return offlineNotice;
  }

  return (
    <TripExchangePreviewView
      preview={preview}
      bottomInset={bottomInset}
      renderLockCard={overlaid => (
        <TripExchangeLockCardView
          consentStore={consentStore}
          onCreateTrip={onCreateTrip}
          totalCount={preview.getTotalCount()}
          style={overlaid ? styles.overlaidLockCard : undefined}
        />
      )}
    />
  );
};

const styles = StyleSheet.create({
  loading: {
    marginTop: AcgLayout.emptyStateTop,
  },
  // 흐린 카드 위에 겹친 잠금 카드(TX-12) — 가운데 정렬이라 기본 위 여백을 지우고, 연회색 카드끼리
  // 묻히지 않게 흰 면 + 그림자로 띄운다(콘텐츠 위에 뜬 요소 — HM-8 그림자 허용 범위).
  overlaidLockCard: {
    marginTop: 0,
    backgroundColor: Acg.paper,
    boxShadow: AcgShadow.card,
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
