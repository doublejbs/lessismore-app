import { FC } from 'react';
import { StyleSheet, View } from 'react-native';
import { Acg } from '@/constants/DesignTokens';

interface Props {
  count: number;
  activePage: number;
}

// 홈 가로 캐러셀의 쪽 점(HM-11·HM-18). 장식이라 스크린 리더에서 읽지 않는다.
const HomeCarouselPageDotsView: FC<Props> = ({ count, activePage }) => {
  return (
    <View style={styles.pageDots} accessible={false}>
      {Array.from({ length: count }, (_, index) => (
        <View
          key={index}
          style={[styles.pageDot, index === activePage && styles.pageDotActive]}
        />
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  pageDots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
    marginTop: 10,
  },
  pageDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Acg.hairline,
  },
  pageDotActive: {
    backgroundColor: Acg.ink,
  },
});

export default HomeCarouselPageDotsView;
