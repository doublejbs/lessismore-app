import { FC } from 'react';
import { TouchableOpacity, StyleSheet } from 'react-native';
import { observer } from 'mobx-react-lite';
import { Ionicons } from '@expo/vector-icons';
import BagDetail from '@/model/bag-detail/BagDetail';
import PretendardText from '@/components/PretendardText';
import { Acg, AcgType } from '@/constants/DesignTokens';
import app from '@/model/app/App';

interface Props {
  bagDetail: BagDetail;
}

// 여행 기간 + 상황 라벨 행(BD-1). 탭하면 배낭 정보 수정 formSheet(/bag-info-edit)를 연다.
const BagDetailDateView: FC<Props> = ({ bagDetail }) => {
  const handleDatePress = () => {
    bagDetail.openInfoEdit();
  };

  return (
    <TouchableOpacity
      style={styles.dateContainer}
      onPress={handleDatePress}
      accessibilityRole='button'
      accessibilityLabel={app.getL10n().t('bagDetail.dateEdit')}
    >
      <PretendardText style={styles.dateText} numberOfLines={2}>
        {/* 날짜 필드가 없는 레거시 여행은 오늘 날짜를 지어내지 않고 정하라고 안내한다(BD-1). */}
        {bagDetail.hasDates()
          ? `${bagDetail.getDate()} · ${bagDetail.getPhaseLabel()}`
          : app.getL10n().t('bagDetail.dateUnset')}
      </PretendardText>
      {/* 오프라인이면 고칠 수 없다 — 연필을 걷는다(OF-5). */}
      {!bagDetail.isReadOnly() && (
        <Ionicons name='pencil' size={12} color={Acg.textMuted} />
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  dateContainer: {
    alignSelf: 'flex-start',
    // 이름 행과 같은 이유로 폭을 부모로 제한한다(BagDetailNameView 주석 참고).
    maxWidth: '100%',
    alignItems: 'center',
    justifyContent: 'flex-start',
    flexDirection: 'row',
    paddingVertical: 4,
    gap: 6,
    marginBottom: 4,
  },
  dateText: {
    ...AcgType.rowSubtitle,
    color: Acg.textMuted,
    flexShrink: 1,
  },
});

export default observer(BagDetailDateView);
