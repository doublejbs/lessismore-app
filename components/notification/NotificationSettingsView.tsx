import { FC, useState } from 'react';
import {
  View,
  StyleSheet,
  Switch,
  TouchableOpacity,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stack, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Layout from '@/components/Layout';
import PretendardText from '@/components/PretendardText';
import { Acg, AcgType, Color } from '@/constants/DesignTokens';
import app from '@/model/app/App';
import { isOverseasEdition } from '@/model/l10n/AppEdition';
import NotificationType from '@/model/notification/NotificationType';
import { observer } from 'mobx-react-lite';

type ToggleKey = 'packing' | 'useless' | 'reengage' | 'community' | 'notice';

type ToggleRow = {
  key: ToggleKey;
  labelKey: string;
};

const TOGGLE_ROWS: ToggleRow[] = [
  { key: 'packing', labelKey: 'notification.packing' },
  { key: 'useless', labelKey: 'notification.useless' },
  { key: 'reengage', labelKey: 'notification.reengage' },
  { key: 'community', labelKey: 'notification.community' },
  { key: 'notice', labelKey: 'notification.notice' },
];

// LG-1: iOS만 네이티브 스택 헤더(리퀴드 글래스)를 쓰고, Android/Web은 기존 커스텀 JS 헤더를 유지한다.
const IS_IOS = Platform.OS === 'ios';
// iOS 네이티브 내비게이션 바 높이 — 고정(비스크롤) 상단 콘텐츠의 시작 위치 보정용.
const NATIVE_HEADER_HEIGHT = 44;
// iOS는 네이티브 투명 헤더가 상단을 덮으므로 top 세이프에어리어를 빼 이중 인셋을 막는다.
const IOS_EDGES = ['left', 'right', 'bottom'] as const;

const NotificationSettingsView: FC = () => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const notificationManager = app.getNotificationManager();
  const l10n = app.getL10n();
  // 해외판은 커뮤니티가 없지만 둘러보기 여행 댓글(TX-13)은 있어 같은 토글을 댓글 알림으로 부른다(NT-6).
  const isOverseas = isOverseasEdition();
  const [settings, setSettings] = useState(
    () =>
      notificationManager?.getSettings() ?? {
        packing: true,
        useless: true,
        reengage: true,
        community: true,
        notice: true,
      }
  );

  const handlePressBack = () => {
    router.back();
  };

  const handleToggle = async (key: ToggleKey, value: boolean) => {
    setSettings(prev => ({ ...prev, [key]: value }));

    if (!notificationManager) {
      return;
    }

    if (key === 'packing') {
      await notificationManager.setPackingEnabled(value);
    } else if (key === 'useless') {
      await notificationManager.setUselessEnabled(value);
    } else if (key === 'reengage') {
      await notificationManager.setReengageEnabled(value);
    } else if (key === 'community') {
      await notificationManager.setCommunityEnabled(value);
    } else {
      await notificationManager.setNoticeEnabled(value);
    }
  };

  // 개발 빌드 전용(NT-9) — 재방문 리마인더를 10초 뒤 발송해 실기기에서 문구·딥링크를 확인한다.
  const handlePressDevNextTrip = () => {
    void notificationManager?.debugFireReengagement(NotificationType.NextTrip);
  };

  const handlePressDevWeekend = () => {
    void notificationManager?.debugFireReengagement(
      NotificationType.WeekendCamp
    );
  };

  const handlePressDevLog = () => {
    void notificationManager?.debugLogReengagement();
  };

  return (
    <Layout edges={IS_IOS ? IOS_EDGES : undefined}>
      {/* LG-1: iOS만 네이티브 투명 헤더 — 글래스 back(원형 chevron)은 시스템에 위임하고
          (headerBlurEffect·headerStyle.backgroundColor 지정 금지), 화면 타이틀은
          네이티브 headerTitle로 통합한다(본문 타이틀 행과 중복 표시 금지). */}
      <Stack.Screen
        options={{
          headerShown: IS_IOS,
          headerTransparent: true,
          headerTitle: l10n.t('notification.title'),
          headerBackButtonDisplayMode: 'minimal',
        }}
      />
      {!IS_IOS && (
        <>
          <View style={styles.header}>
            <TouchableOpacity
              onPress={handlePressBack}
              style={styles.backButton}
            >
              <Ionicons
                name='chevron-back'
                size={24}
                color={Color.textPrimary}
              />
            </TouchableOpacity>
          </View>

          <View style={styles.titleContainer}>
            <PretendardText weight='bold' style={styles.title}>
              {l10n.t('notification.title')}
            </PretendardText>
          </View>
        </>
      )}

      <View
        style={[
          styles.list,
          // LG-1: 고정(비스크롤) 화면이라 토글 리스트가 투명 헤더(상태바+44pt) 아래에서
          // 시작하도록 여백을 준다. 헤더 아래 살짝 띄우는 여백은 기존 톤(24pt)을 따른다.
          IS_IOS && {
            marginTop: insets.top + NATIVE_HEADER_HEIGHT + 24,
          },
        ]}
      >
        {TOGGLE_ROWS.map((row, index) => (
          <View
            key={row.key}
            style={[
              styles.row,
              // 첫 행에는 선을 두지 않는다 — 바로 위가 화면 제목이라 밑줄처럼 읽힌다.
              index === 0 && styles.rowFirst,
            ]}
          >
            <PretendardText weight='medium' style={styles.rowLabel}>
              {l10n.t(
                isOverseas && row.key === 'community'
                  ? 'notification.comments'
                  : row.labelKey
              )}
            </PretendardText>
            <Switch
              value={settings[row.key]}
              onValueChange={value => handleToggle(row.key, value)}
              trackColor={{
                false: Color.borderLight,
                true: Color.textPrimary,
              }}
              thumbColor={Color.background}
              ios_backgroundColor={Color.borderLight}
            />
          </View>
        ))}

        {__DEV__ && (
          <View style={styles.devSection}>
            <TouchableOpacity
              onPress={handlePressDevNextTrip}
              style={styles.devButton}
              accessibilityRole='button'
            >
              <PretendardText style={styles.devLabel}>
                DEV · next-trip reminder in 10s
              </PretendardText>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handlePressDevWeekend}
              style={styles.devButton}
              accessibilityRole='button'
            >
              <PretendardText style={styles.devLabel}>
                DEV · weekend-camp reminder in 10s
              </PretendardText>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handlePressDevLog}
              style={styles.devButton}
              accessibilityRole='button'
            >
              <PretendardText style={styles.devLabel}>
                DEV · sync + log reengagement schedule
              </PretendardText>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </Layout>
  );
};

const styles = StyleSheet.create({
  header: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  backButton: {
    paddingVertical: 8,
  },
  titleContainer: {
    paddingVertical: 24,
  },
  title: {
    ...AcgType.screenTitle,
    color: Acg.ink,
  },
  // 정보 탭 메뉴와 같은 문법(HM-8) — 면 없이 지면에 놓고 행 사이 헤어라인으로 가른다.
  list: {},
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 60,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: Acg.hairline,
  },
  // 첫 행에는 선을 두지 않는다 — 바로 위가 화면 제목이라 밑줄처럼 읽힌다.
  rowFirst: {
    borderTopWidth: 0,
  },
  rowLabel: {
    ...AcgType.rowTitle,
    color: Acg.ink,
  },
  devSection: {
    marginTop: 24,
    borderTopWidth: 1,
    borderTopColor: Acg.hairline,
  },
  devButton: {
    minHeight: 44,
    justifyContent: 'center',
  },
  devLabel: {
    ...AcgType.meta,
    color: Color.textSecondary,
  },
});

export default observer(NotificationSettingsView);
