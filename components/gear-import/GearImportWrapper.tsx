import { FC, useEffect, useState } from 'react';
import GearImport from '@/model/gear-import/GearImport';
import GearImportDispatcher from '@/model/gear-import/GearImportDispatcher';
import GearImportScreen from './GearImportScreen';

interface Props {
  // 미리 채울 공유 링크. 있으면 바로 불러온다.
  link: string;
}

const GearImportWrapper: FC<Props> = ({ link }) => {
  const [gearImport] = useState(() =>
    GearImport.from(GearImportDispatcher.new(), link)
  );

  useEffect(() => {
    gearImport.initialize();

    return () => gearImport.dispose();
  }, [gearImport]);

  return <GearImportScreen gearImport={gearImport} />;
};

export default GearImportWrapper;
