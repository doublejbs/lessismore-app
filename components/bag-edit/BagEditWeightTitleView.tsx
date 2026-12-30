import { FC, useEffect, useRef, useState } from 'react';
import { TextStyle } from 'react-native';
import { observer } from 'mobx-react-lite';
import PretendardText from '../PretendardText';
import { formatTotalWeight } from '@/model/weight/WeightText';

interface Props {
  weightGrams: number;
  // 표시 폰트 크기 — 커스텀 헤더(Android/Web)는 28, iOS 네이티브 헤더 타이틀은 17을 쓴다.
  fontSize: number;
  style?: TextStyle | undefined;
}

// 배낭 편집 헤더의 무게 카운트업 애니메이션 타이틀(LG-2 C).
// iOS 네이티브 headerTitle 커스텀 컴포넌트와 Android/Web 커스텀 헤더가 공유한다.
const BagEditWeightTitleView: FC<Props> = ({
  weightGrams,
  fontSize,
  style,
}) => {
  const initialGrams = weightGrams || 0;
  const [displayWeight, setDisplayWeight] = useState<number>(initialGrams);
  // 지금 보이는 값. 애니메이션 도중 값이 바뀌어도 여기서 이어 간다.
  const displayedWeightRef = useRef<number>(initialGrams);
  const animationRef = useRef<number | null>(null);

  useEffect(() => {
    const targetWeight = weightGrams || 0;
    const startWeight = displayedWeightRef.current;
    const difference = targetWeight - startWeight;

    if (difference === 0) {
      return;
    }

    const duration = 300;
    const startTime = Date.now();

    const showWeight = (weight: number) => {
      displayedWeightRef.current = weight;
      setDisplayWeight(weight);
    };

    const animate = () => {
      const currentTime = Date.now();
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);

      const easeOutQuad = 1 - (1 - progress) * (1 - progress);
      const currentWeight = startWeight + difference * easeOutQuad;

      showWeight(progress < 1 ? currentWeight : targetWeight);

      if (progress < 1) {
        animationRef.current = requestAnimationFrame(animate);
      }
    };

    if (animationRef.current !== null) {
      cancelAnimationFrame(animationRef.current);
    }

    animationRef.current = requestAnimationFrame(animate);

    return () => {
      if (animationRef.current !== null) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [weightGrams]);

  return (
    <PretendardText weight='bold' style={[{ fontSize }, style]}>
      {formatTotalWeight(displayWeight, (displayWeight / 1000).toFixed(2))}
    </PretendardText>
  );
};

export default observer(BagEditWeightTitleView);
