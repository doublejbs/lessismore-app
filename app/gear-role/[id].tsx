import { FC, useState } from 'react';
import { Platform } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import GearRoleView from '@/components/gear-role/GearRoleView';
import Layout from '@/components/Layout';
import { AcgLayout } from '@/constants/DesignTokens';
import GearRoleEdit from '@/model/gear-role/GearRoleEdit';
import GearRoleEditDispatcher from '@/model/gear-role/GearRoleEditDispatcher';

// iOS는 네이티브 투명 헤더가 상단을 덮어 뷰가 위 여백을 직접 잡는다(LG-1).
const IOS_EDGES = ['left', 'right', 'bottom'] as const;

const GearRolePage: FC = () => {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [gearRoleEdit] = useState(() =>
    GearRoleEdit.from(router, id ?? '', GearRoleEditDispatcher.new())
  );

  return (
    <Layout
      edges={Platform.OS === 'ios' ? IOS_EDGES : undefined}
      paddingHorizontal={AcgLayout.screenPadding}
    >
      <GearRoleView gearRoleEdit={gearRoleEdit} />
    </Layout>
  );
};

export default GearRolePage;
