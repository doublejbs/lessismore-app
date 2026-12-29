import { observer } from 'mobx-react-lite';
import { FC } from 'react';
import InfoSingleSelectView from '@/components/info/InfoSingleSelectView';
import app from '@/model/app/App';
import WeightUnit from '@/model/weight/WeightUnit';
import { WEIGHT_UNIT_LABELS } from '@/model/weight/WeightUnitLabel';

// 무게 단위 설정(WU-2). 고르면 열려 있는 화면까지 바로 바뀐다.
const WeightUnitSettingsView: FC = observer(() => {
  const weightUnitStore = app.getWeightUnitStore();

  return (
    <InfoSingleSelectView
      title={app.getL10n().t('info.weightUnit.title')}
      options={Object.values(WeightUnit).map(unit => ({
        key: unit,
        label: WEIGHT_UNIT_LABELS[unit],
        selected: unit === weightUnitStore.unit,
        onSelect: () => void weightUnitStore.setUnit(unit),
      }))}
    />
  );
});

export default WeightUnitSettingsView;
