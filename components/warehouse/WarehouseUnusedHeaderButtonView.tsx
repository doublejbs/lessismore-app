import { FC } from 'react';
import { observer } from 'mobx-react-lite';
import { StyleProp, TouchableOpacity, ViewStyle } from 'react-native';
import { useRouter } from 'expo-router';
import UnusedGearIcon from '@/components/warehouse/UnusedGearIcon';
import GearFilter from '@/model/gear/GearFilter';
import { Acg } from '@/constants/DesignTokens';
import app from '@/model/app/App';

interface Props {
  // 안 쓴 장비 수(WH-2-1). 화면에 그리지 않고 접근성 라벨에만 쓴다.
  count: number;
  // 창고에서 보고 있던 1차 카테고리 — 도착 화면이 승계한다(전체면 파라미터를 붙이지 않는다).
  category: GearFilter;
  // 호출측이 자리에 맞게 면을 입힌다(Android/Web 헤더의 원형 버튼).
  style?: StyleProp<ViewStyle>;
}

/**
 * WH-2-1 `안 쓴 장비` 입구 — 창고 상단 바 오른쪽의 아이콘 버튼(빗금 친 배낭, SVG).
 *
 * **토글이 아니라 내비게이션이다.** 누르면 전용 화면으로 간다(SR-4 패턴).
 * 개수는 화면에 그리지 않고 접근성 라벨로만 읽힌다. 라벨의 `N`은 창고에 걸린 카테고리
 * 범위에서 센 값이고, 그 카테고리를 `?category=`로 넘겨 도착 화면의 목록 수와 맞춘다.
 * 검색어는 넘기지 않는다(도착 화면에 검색 인풋이 없다).
 */
const WarehouseUnusedHeaderButtonView: FC<Props> = ({
  count,
  category,
  style,
}) => {
  const router = useRouter();
  const label =
    count > 0
      ? app.getL10n().t('warehouse.unusedGearCount', { count })
      : app.getL10n().t('warehouse.unusedGear');

  const handlePress = () => {
    app
      .getAnalyticsManager()
      ?.logClick('warehouse_unused', { from: 'warehouse', category });

    if (category === GearFilter.All) {
      router.push('/warehouse-unused');
    } else {
      router.push(`/warehouse-unused?category=${category}`);
    }
  };

  return (
    <TouchableOpacity
      onPress={handlePress}
      style={style}
      hitSlop={8}
      accessibilityRole='button'
      accessibilityLabel={label}
    >
      <UnusedGearIcon size={24} color={Acg.ink} />
    </TouchableOpacity>
  );
};

export default observer(WarehouseUnusedHeaderButtonView);
