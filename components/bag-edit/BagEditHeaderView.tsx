import { FC } from 'react';
import { observer } from 'mobx-react-lite';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import BagEdit from '@/model/bag-edit/BagEdit';
import BagEditWeightView from './BagEditWeightView';
import { Color } from '@/constants/DesignTokens';
import app from '@/model/app/App';

interface Props {
  bagEdit: BagEdit;
  onPressBack: () => void;
  onPressAddGear: () => void;
}

// Android/Web 전용 커스텀 헤더 — iOS는 네이티브 스택 헤더(LG-1)를 쓴다.
// 무게 카운트업 타이틀은 BagEditWeightTitleView로 분리해 iOS headerTitle과 공유한다.
const BagEditHeaderView: FC<Props> = ({
  bagEdit,
  onPressBack,
  onPressAddGear,
}) => {
  return (
    <View style={styles.header}>
      <View style={styles.headerContent}>
        <TouchableOpacity
          onPress={onPressBack}
          activeOpacity={0.7}
          hitSlop={12}
          accessibilityRole='button'
          accessibilityLabel={app.getL10n().t('bagEdit.back')}
        >
          <Svg width={24} height={24} viewBox='0 0 24 24' fill='none'>
            <Path
              d='M16.2844 20.475C15.9844 20.475 15.6844 20.375 15.4844 20.075L7.98438 12.575C7.48438 12.075 7.48438 11.375 7.98438 10.875L15.4844 3.375C15.9844 2.875 16.6844 2.875 17.1844 3.375C17.6844 3.875 17.6844 4.575 17.1844 5.075L10.3844 11.775L17.0844 18.475C17.5844 18.975 17.5844 19.675 17.0844 20.175C16.8844 20.375 16.5844 20.475 16.2844 20.475Z'
              fill={Color.textPrimary}
            />
          </Svg>
        </TouchableOpacity>
        <BagEditWeightView
          bagEdit={bagEdit}
          fontSize={28}
          style={styles.weightText}
        />
        {/* 장비 추가 — 상단 헤더 우측 아이콘 버튼(텍스트 없음). */}
        <TouchableOpacity
          onPress={onPressAddGear}
          activeOpacity={0.7}
          hitSlop={12}
          style={styles.addButton}
          accessibilityRole='button'
          accessibilityLabel={app.getL10n().t('bagEdit.addGear')}
        >
          <Svg width={16} height={16} viewBox='0 0 14 14' fill='none'>
            <Path
              d='M14 8H8V14H6V8H0V6H6V0H8V6H14V8Z'
              fill={Color.textPrimary}
            />
          </Svg>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  header: {
    backgroundColor: Color.background,
    paddingVertical: 4,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
  },
  weightText: {
    textAlign: 'center',
    flex: 1,
  },
  addButton: {
    width: 40,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
});

export default observer(BagEditHeaderView);
