import { FC, useEffect, useState } from 'react';
import GearImport from '@/model/gear-import/GearImport';
import GearImportDispatcher from '@/model/gear-import/GearImportDispatcher';
import GearImportScreen from './GearImportScreen';

const GearImportWrapper: FC = () => {
  const [gearImport] = useState(() =>
    GearImport.from(GearImportDispatcher.new())
  );

  useEffect(() => {
    gearImport.initialize();

    return () => gearImport.dispose();
  }, [gearImport]);

  return <GearImportScreen gearImport={gearImport} />;
};

export default GearImportWrapper;
