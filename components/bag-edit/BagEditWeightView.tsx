import { FC } from 'react';
import { TextStyle } from 'react-native';
import { observer } from 'mobx-react-lite';
import BagEdit from '@/model/bag-edit/BagEdit';
import BagEditWeightTitleView from './BagEditWeightTitleView';

interface Props {
  bagEdit: BagEdit;
  fontSize: number;
  style?: TextStyle;
}

// 총 무게만 따로 읽는다 — 수량을 누를 때마다 담기 화면 전체가 다시 그려지지 않게 한다(GQ-2).
const BagEditWeightView: FC<Props> = ({ bagEdit, fontSize, style }) => {
  return (
    <BagEditWeightTitleView
      weightGrams={bagEdit.getWeightGram()}
      fontSize={fontSize}
      style={style}
    />
  );
};

export default observer(BagEditWeightView);
