import { Alert } from 'react-native';
import app from '@/model/app/App';

// 여행지 삭제 확인(L10N-15) — 허브와 검색 화면이 같은 문구를 쓴다.
// 검색 화면은 풀스크린 모달이라 전역 알림이 가려지므로 시스템 Alert를 쓴다.
export const confirmDestinationRemoval = (onRemove: () => Promise<void>) => {
  const l10n = app.getL10n();

  Alert.alert(
    l10n.t('bagDestination.overseas.removeTitle'),
    l10n.t('bagDestination.overseas.removeMessage'),
    [
      { text: l10n.t('common.cancel'), style: 'cancel' },
      {
        text: l10n.t('common.delete'),
        style: 'destructive',
        onPress: () => {
          void onRemove();
        },
      },
    ]
  );
};
