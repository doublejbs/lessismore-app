import { observer } from 'mobx-react-lite';
import { FC } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Layout from '@/components/Layout';
import PretendardText from '@/components/PretendardText';
import InfoSubScreenHeaderView, {
  IOS_EDGES,
  IS_IOS,
  NATIVE_HEADER_HEIGHT,
} from '@/components/info/InfoSubScreenHeaderView';
import { Acg, AcgType, Color, Spacing } from '@/constants/DesignTokens';
import app from '@/model/app/App';

interface Option {
  key: string;
  label: string;
  selected: boolean;
  onSelect: () => void;
}

interface Props {
  title: string;
  options: readonly Option[];
}

// 정보 탭의 단일 선택 화면 — 언어(L10N-5)와 무게 단위(WU-2)가 같은 모양·접근성을 쓴다.
const InfoSingleSelectView: FC<Props> = observer(({ title, options }) => {
  const insets = useSafeAreaInsets();

  return (
    <Layout edges={IS_IOS ? IOS_EDGES : undefined}>
      <InfoSubScreenHeaderView title={title} />

      <ScrollView
        contentContainerStyle={[
          styles.content,
          IS_IOS && {
            paddingTop: insets.top + NATIVE_HEADER_HEIGHT + Spacing.item,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.list}>
          {options.map(({ key, label, selected, onSelect }) => (
            <Pressable
              key={key}
              onPress={onSelect}
              accessibilityRole='radio'
              accessibilityState={{ selected }}
              style={({ pressed }) => [
                styles.row,
                pressed && styles.rowPressed,
              ]}
            >
              <PretendardText style={styles.label}>{label}</PretendardText>
              {selected && (
                <Ionicons
                  name='checkmark'
                  size={22}
                  color={Color.textPrimary}
                  accessibilityLabel={app.getL10n().t('common.selected')}
                />
              )}
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </Layout>
  );
});

const styles = StyleSheet.create({
  content: {
    paddingTop: Spacing.item,
    paddingBottom: 40,
  },
  list: {
    borderTopWidth: 1,
    borderTopColor: Acg.hairline,
  },
  row: {
    minHeight: 44,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: Acg.hairline,
  },
  rowPressed: {
    backgroundColor: Color.surfaceMuted,
  },
  label: {
    ...AcgType.rowTitle,
    color: Acg.ink,
  },
});

export default InfoSingleSelectView;
