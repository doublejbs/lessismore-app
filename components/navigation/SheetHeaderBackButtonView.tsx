import { FC } from 'react';
import { StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { observer } from 'mobx-react-lite';
import app from '@/model/app/App';
import { Acg } from '@/constants/DesignTokens';

interface Props {
  onPress: () => void;
}

// 시트 안에 뜬 화면은 네이티브 스택의 첫 화면이라 시스템 뒤로가기가 없다 — 직접 둔다(GD-15).
const SheetHeaderBackButtonView: FC<Props> = ({ onPress }) => {
  return (
    <TouchableOpacity
      onPress={onPress}
      style={styles.button}
      accessibilityLabel={app.getL10n().t('gearDetail.back')}
      accessibilityRole='button'
    >
      <Ionicons name='chevron-back' size={24} color={Acg.ink} />
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  button: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default observer(SheetHeaderBackButtonView);
