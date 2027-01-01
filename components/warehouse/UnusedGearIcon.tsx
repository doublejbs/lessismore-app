import { FC } from 'react';
import Svg, { Path } from 'react-native-svg';

interface Props {
  size?: number;
  color: string;
}

// Material Design Icons `bag-personal-off-outline`(Apache 2.0)의 path를 그대로 쓴다.
// 빗금 친 배낭 — 창고 상단 바의 `안 쓴 장비` 입구 아이콘(WH-2-1). 글꼴 대신 SVG라 OTA 용량을 늘리지 않는다.
const UNUSED_GEAR_PATH =
  'M20.02 19.36L2.39 1.73L1.12 3L4.78 6.66Q3.98 7.69 3.98 9L3.98 20.02Q3.98 20.81 4.57 21.4Q5.16 21.98 6 21.98L18 21.98Q18.84 21.98 19.45 21.33L20.86 22.73L22.12 21.47L20.02 19.36ZM6 9Q6 8.53 6.23 8.11L13.12 15L6 15L6 9ZM18 20.02L6 20.02L6 15.98L8.02 15.98L8.02 18L9 18L9 15.98L14.11 15.98L18 19.88L18 20.02ZM15.98 6.98Q16.83 6.98 17.41 7.57Q18 8.16 18 9L18 14.81L20.02 16.78L20.02 9Q20.02 7.36 18.84 6.19Q17.67 5.02 15.98 5.02L15.98 3.98Q15.98 3.19 15.4 2.6Q14.81 2.02 14.02 2.02L9.98 2.02Q9.19 2.02 8.6 2.6Q8.02 3.19 8.02 3.98L8.02 4.78L10.22 6.98L15.98 6.98ZM9.98 3.98L14.02 3.98L14.02 5.02L9.98 5.02L9.98 3.98Z';

const UnusedGearIcon: FC<Props> = ({ size = 24, color }) => (
  <Svg width={size} height={size} viewBox='0 0 24 24'>
    <Path d={UNUSED_GEAR_PATH} fill={color} fillRule='nonzero' />
  </Svg>
);

export default UnusedGearIcon;
