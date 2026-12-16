import { FC, RefObject } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { BlurView } from 'expo-blur';
import { Acg } from '@/constants/DesignTokens';

interface Props {
  // 안드로이드 블러는 대상 뷰(`BlurTargetView`)를 ref로 지정해야 한다.
  blurTarget: RefObject<View | null>;
}

// 카드 모양·색 막대는 남고 글자는 읽히지 않을 만큼의 블러 세기(TX-12).
const BLUR_INTENSITY = 20;
// 안드로이드는 세기를 이 값으로 나눈다(기본 4는 너무 약해 글자가 읽힌다).
const ANDROID_BLUR_REDUCTION_FACTOR = 1.5;

/**
 * 잠긴 내용을 덮는 흐림 덮개(TX-12) — 부모를 가득 채운다. 웹은 블러 대신 반투명 흰 덮개.
 * 덮이는 내용은 감싸는 쪽이 누를 수 없게 하고 스크린 리더에서 숨긴다.
 */
const TripExchangeBlurVeilView: FC<Props> = ({ blurTarget }) => {
  if (Platform.OS === 'web') {
    return <View style={[StyleSheet.absoluteFill, styles.webVeil]} />;
  }

  return (
    <BlurView
      intensity={BLUR_INTENSITY}
      tint='light'
      blurTarget={blurTarget}
      blurMethod='dimezisBlurView'
      blurReductionFactor={ANDROID_BLUR_REDUCTION_FACTOR}
      style={StyleSheet.absoluteFill}
    />
  );
};

const styles = StyleSheet.create({
  webVeil: {
    backgroundColor: Acg.veilFill,
  },
});

export default TripExchangeBlurVeilView;
