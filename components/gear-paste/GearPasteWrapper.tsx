import { FC, useEffect, useState } from 'react';
import GearImportDispatcher from '@/model/gear-import/GearImportDispatcher';
import GearPaste from '@/model/gear-paste/GearPaste';
import GearPasteDispatcher from '@/model/gear-paste/GearPasteDispatcher';
import GearPasteScreen from './GearPasteScreen';

const GearPasteWrapper: FC = () => {
  const [gearPaste] = useState(() =>
    GearPaste.from(GearImportDispatcher.new(), GearPasteDispatcher.new())
  );

  useEffect(() => {
    gearPaste.initialize();

    return () => gearPaste.dispose();
  }, [gearPaste]);

  return <GearPasteScreen gearPaste={gearPaste} />;
};

export default GearPasteWrapper;
