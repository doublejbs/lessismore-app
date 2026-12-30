import { FC, Fragment } from 'react';
import { StyleProp, TextStyle } from 'react-native';
import AcgDisplayText from '@/components/acg/AcgDisplayText';
import app from '@/model/app/App';

interface Props {
  // `getGearWeightParts`가 만든 조각.
  parts: readonly string[];
  style?: StyleProp<TextStyle>;
}

// 장비 메타의 무게 조각(GQ-3) — `180g · 60g × 3`. `PretendardText` 안에 중첩해 숫자만 콘덴스드로 적는다.
const GearWeightPartsView: FC<Props> = ({ parts, style }) => {
  const separator = app.getL10n().t('common.metaSeparator');

  return parts.map((part, index) => (
    <Fragment key={part}>
      {index > 0 ? separator : ''}
      <AcgDisplayText style={style}>{part}</AcgDisplayText>
    </Fragment>
  ));
};

export default GearWeightPartsView;
