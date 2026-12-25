import { FC, ReactNode } from 'react';
import { Platform, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Stack, useRouter } from 'expo-router';
import { observer } from 'mobx-react-lite';
import PretendardText from '@/components/PretendardText';
import { AcgLayout, AcgType, Color } from '@/constants/DesignTokens';
import app from '@/model/app/App';

// LG-1: iOS만 네이티브 스택 헤더(리퀴드 글래스)를 쓰고, Android/Web은 커스텀 JS 헤더를 쓴다.
export const IS_IOS = Platform.OS === 'ios';
// iOS는 네이티브 투명 헤더가 상단을 덮으므로 top 세이프에어리어를 뺀다(이중 인셋 방지).
export const TRIP_EXCHANGE_IOS_EDGES = ['left', 'right', 'bottom'] as const;

interface Props {
  title: string;
  // 우측 액션(⋯ 메뉴 등) — 44pt 박스로 넘긴다.
  right?: ReactNode;
}

/**
 * 여행 둘러보기 하위 화면(여행 상세·장비별 여행) 공용 헤더. 공유 배낭 뷰어(SharedBagView)와 같은 방식 —
 * 딥링크 콜드스타트(스택 없음)면 시스템 back이 없으므로 홈으로 가는 폴백 back을 둔다.
 */
const TripExchangeHeaderView: FC<Props> = ({ title, right = null }) => {
  const router = useRouter();
  const needsFallbackBack = IS_IOS && !router.canGoBack();

  const handlePressBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  };

  const backButton = (
    <TouchableOpacity
      onPress={handlePressBack}
      style={styles.iconBox}
      accessibilityLabel={app.getL10n().t('common.back')}
      accessibilityRole='button'
    >
      <Ionicons name='chevron-back' size={24} color={Color.textPrimary} />
    </TouchableOpacity>
  );

  return (
    <>
      <Stack.Screen
        options={{
          headerShown: IS_IOS,
          headerTransparent: true,
          headerTitle: title,
          headerBackButtonDisplayMode: 'minimal',
          ...(needsFallbackBack && { headerLeft: () => backButton }),
          ...(right ? { headerRight: () => right } : {}),
        }}
      />
      {!IS_IOS && (
        <View style={styles.header}>
          <View style={styles.backSlot}>{backButton}</View>
          <PretendardText style={styles.title} weight='semibold' numberOfLines={1}>
            {title}
          </PretendardText>
          {right}
        </View>
      )}
    </>
  );
};

const styles = StyleSheet.create({
  header: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: AcgLayout.screenPadding,
  },
  backSlot: {
    marginLeft: -10,
  },
  // HIG 최소 터치 타깃 44×44pt.
  iconBox: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    flex: 1,
    ...AcgType.rowTitle,
    color: Color.textPrimary,
    marginLeft: 4,
  },
});

export default observer(TripExchangeHeaderView);
