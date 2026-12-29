import { useCallback, useEffect, useState } from 'react';
import {
  AccessibilityInfo,
  Keyboard,
  Linking,
  NativeSyntheticEvent,
  Platform,
  TextInputSubmitEditingEventData,
} from 'react-native';
import { reaction } from 'mobx';
import app from '@/model/app/App';
import DestinationSearch from '@/model/bag-destination/DestinationSearch';
import DestinationSearchStatus from '@/model/bag-destination/DestinationSearchStatus';
import PlaceSearchService from '@/model/bag-destination/PlaceSearchService';

// 검색이 끝났을 때 스크린 리더로 읽을 문구. 읽을 것이 없으면 null.
const getOutcomeMessage = (search: DestinationSearch): string | null => {
  const l10n = app.getL10n();
  const status = search.getStatus();
  const count = search.getPlaces().length;

  if (status === DestinationSearchStatus.Loaded && count > 0) {
    return l10n.t('bagDestination.overseas.resultCount', { count });
  }

  // 없음·실패 안내는 라이브 영역이라 안드로이드가 스스로 읽는다. iOS만 직접 알린다.
  if (Platform.OS !== 'ios') {
    return null;
  }

  if (status === DestinationSearchStatus.Loaded) {
    return l10n.t('bagDestination.overseas.empty');
  }

  if (status === DestinationSearchStatus.Failed) {
    return l10n.t('bagDestination.overseas.failed');
  }

  return null;
};

// 해외판 여행지 이름 검색(L10N-15)의 입력과 결과 목록 여닫기. 조회는 검색 버튼을 눌렀을 때만 한다.
const useOverseasDestinationSearchState = () => {
  const [search] = useState(() =>
    DestinationSearch.new(
      PlaceSearchService.new(app.getFirebase(), app.getNetworkStatus())
    )
  );
  const [isListOpen, setIsListOpen] = useState(false);

  useEffect(() => {
    return () => {
      search.cancel();
    };
  }, [search]);

  // 상태가 실제로 바뀔 때만 알린다. 화면이 닫히면 구독을 푼다.
  useEffect(() => {
    return reaction(
      () => search.getStatus(),
      () => {
        const message = getOutcomeMessage(search);

        if (message) {
          AccessibilityInfo.announceForAccessibility(message);
        }
      }
    );
  }, [search]);

  const closeList = useCallback(() => {
    Keyboard.dismiss();
    setIsListOpen(false);
  }, []);

  // 검색창을 누르면 받아 둔 결과를 다시 보여준다. 새로 조회하지 않는다.
  const handleFocus = useCallback(() => {
    setIsListOpen(true);
  }, []);

  const handleChangeQuery = useCallback(
    (value: string) => {
      search.changeQuery(value);
      setIsListOpen(true);
    },
    [search]
  );

  // 일본어 변환을 확정한 최종 글자로 검색하도록 상태가 아니라 이벤트의 글자를 쓴다.
  // 변환 중의 Enter는 확정만 하고 이 이벤트를 내지 않는다.
  const handleSubmitEditing = useCallback(
    (event: NativeSyntheticEvent<TextInputSubmitEditingEventData>) => {
      search.changeQuery(event.nativeEvent.text);
      search.submit();
      setIsListOpen(true);
    },
    [search]
  );

  const handleSearch = useCallback(() => {
    Keyboard.dismiss();
    search.submit();
  }, [search]);

  const handleOpenAttribution = useCallback(async () => {
    try {
      await Linking.openURL(search.getAttribution().url);
    } catch (error) {
      console.warn('여행지 검색 출처 페이지 열기 실패:', error); // l10n-ignore: 개발자 로그
    }
  }, [search]);

  return {
    search,
    // 검색어가 없으면 보여줄 것이 없어 지도를 덮지 않는다.
    isListVisible:
      isListOpen && search.getStatus() !== DestinationSearchStatus.Idle,
    closeList,
    handleFocus,
    handleChangeQuery,
    handleSubmitEditing,
    handleSearch,
    handleOpenAttribution,
  };
};

export default useOverseasDestinationSearchState;
