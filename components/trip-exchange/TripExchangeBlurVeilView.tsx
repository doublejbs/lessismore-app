import { FC, RefObject } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { Acg } from '@/constants/DesignTokens';
import TripExchangeBlurSurface from '@/model/trip-exchange/TripExchangeBlurSurface';

interface Props {
  // 안드로이드 블러는 대상 뷰(`BlurTargetView`)를 ref로 지정해야 한다.
  blurTarget: RefObject<View | null>;
  // 덮개가 놓인 바탕 — 위쪽 경계를 이 색에서 투명으로 풀어 블러가 서서히 드러나게 한다.
  surface: TripExchangeBlurSurface;
}

// 카드 모양·색 막대는 남고 글자는 읽히지 않을 만큼의 블러 세기(TX-12).
const BLUR_INTENSITY = 20;
// 안드로이드는 세기를 이 값으로 나눈다(기본 4는 너무 약해 글자가 읽힌다).
const ANDROID_BLUR_REDUCTION_FACTOR = 1.5;

// 위쪽 경계를 푸는 구간 높이 — 감싸는 쪽은 읽히면 안 되는 내용을 이만큼 아래에서 시작한다.
export const TRIP_EXCHANGE_BLUR_EDGE_HEIGHT = 20;

const EDGE_COLORS: Record<TripExchangeBlurSurface, readonly [string, string]> = {
  [TripExchangeBlurSurface.Paper]: [Acg.paper, Acg.paperClear],
  [TripExchangeBlurSurface.Card]: [Acg.controlFill, Acg.controlFillClear],
};

/**
 * 잠긴 내용을 덮는 흐림 덮개(TX-12) — 부모를 가득 채운다. 블러는 한 겹이고(겹치면 밝아져 경계가 선다),
 * 위쪽 경계는 바탕색 → 투명 그라디언트로 덮어 또렷함에서 흐림으로 서서히 넘어가게 한다.
 * 웹은 블러 대신 반투명 흰 덮개. 덮이는 내용은 감싸는 쪽이 누를 수 없게 하고 스크린 리더에서 숨긴다.
 */
const TripExchangeBlurVeilView: FC<Props> = ({ blurTarget, surface }) => {
  const renderVeil = () => {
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

  return (
    <>
      {renderVeil()}
      <LinearGradient
        colors={EDGE_COLORS[surface]}
        style={styles.edge}
        pointerEvents='none'
      />
    </>
  );
};

const styles = StyleSheet.create({
  webVeil: {
    backgroundColor: Acg.veilFill,
  },
  edge: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: TRIP_EXCHANGE_BLUR_EDGE_HEIGHT,
  },
});

export default TripExchangeBlurVeilView;
