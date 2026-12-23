import { FC, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { Tabs, useRouter, useSegments } from 'expo-router';
import { NativeTabs } from 'expo-router/unstable-native-tabs';
import { NoAnimationTab } from '@/components/NoAnimationTab';
import { IconSymbol } from '@/components/ui/IconSymbol';
import { observer } from 'mobx-react-lite';
import app from '@/model/app/App';
import { isOverseasEdition } from '@/model/l10n/AppEdition';
import { OVERSEAS_HIDDEN_TABS } from '@/model/l10n/OverseasHiddenTabRoute';

const MAP_TAB = 'map';
const COMMUNITY_TAB = 'community';
const HOME_TAB = 'index';

interface TabLayoutProps {
  // 해외판에서 이 탭을 탭바에서 뺄지.
  isTabHidden: (name: string) => boolean;
}

// iOS는 네이티브 UITabBar(NativeTabs)로 iOS 26 리퀴드 글래스를 받고,
// Android/Web은 기존 커스텀 JS 탭바(react-navigation)를 그대로 쓴다.
//
// 첫 탭은 창고가 아니라 **홈**이다(HM-0 A안, 2026-07-31). iPhone 탭바는 다섯 개가
// 실질 상한이라 홈을 넣으려면 하나를 빼야 했고, 창고는 목적이 분명할 때 가는 화면이라
// 한 뎁스 내려가도 손해가 작다고 보았다. 창고는 `/warehouse` 푸시 라우트로 남으며
// 홈의 창고 미리보기 카드(HM-4)가 그 입구다.
const NativeTabLayout: FC<TabLayoutProps> = observer(({ isTabHidden }) => {
  return (
    <NativeTabs
      tintColor='#000000'
      iconColor={{ default: '#8E8E93', selected: '#000000' }}
      labelStyle={{
        default: { color: '#8E8E93' },
        selected: { color: '#000000' },
      }}
      minimizeBehavior='onScrollDown'
    >
      <NativeTabs.Trigger name='index'>
        <NativeTabs.Trigger.Icon sf='house.fill' drawable='ic_menu_home' />
        <NativeTabs.Trigger.Label>{app.getL10n().t('app.tabs.home')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name='search'>
        <NativeTabs.Trigger.Icon
          sf='magnifyingglass'
          drawable='ic_menu_search'
        />
        <NativeTabs.Trigger.Label>{app.getL10n().t('app.tabs.browse')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name={MAP_TAB} hidden={isTabHidden(MAP_TAB)}>
        <NativeTabs.Trigger.Icon sf='map.fill' drawable='ic_menu_mapmode' />
        <NativeTabs.Trigger.Label>{app.getL10n().t('app.tabs.map')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name='bag'>
        <NativeTabs.Trigger.Icon
          sf='figure.hiking'
          drawable='ic_menu_compass'
        />
        <NativeTabs.Trigger.Label>{app.getL10n().t('app.tabs.bag')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger
        name={COMMUNITY_TAB}
        hidden={isTabHidden(COMMUNITY_TAB)}
      >
        <NativeTabs.Trigger.Icon
          sf='person.2.fill'
          drawable='ic_menu_allfriends'
        />
        <NativeTabs.Trigger.Label>
          {app.getL10n().t('app.tabs.community')}
        </NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
});

const JsTabLayout: FC<TabLayoutProps> = observer(({ isTabHidden }) => {
  const screenOptions: any = {
    tabBarActiveTintColor: 'black',
    headerShown: false,
    tabBarButton: NoAnimationTab,
    tabBarStyle: Platform.select({
      web: {
        height: 65,
        paddingBottom: 8,
      },
      default: {},
    }),
  };

  return (
    <Tabs screenOptions={screenOptions}>
      <Tabs.Screen
        name='index'
        options={{
          title: app.getL10n().t('app.tabs.home'),
          tabBarIcon: ({ color }) => (
            <IconSymbol size={28} name='house.fill' color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name='search'
        options={{
          title: app.getL10n().t('app.tabs.browse'),
          tabBarIcon: ({ color }) => (
            <IconSymbol size={24} name='magnifyingglass' color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name={MAP_TAB}
        options={{
          title: app.getL10n().t('app.tabs.map'),
          tabBarIcon: ({ color }) => (
            <IconSymbol size={26} name='map.fill' color={color} />
          ),
          // 웹은 네이티브 지도 SDK 미지원이라 탭바에서 숨긴다(CS 플랫폼 분기).
          ...(Platform.OS === 'web' || isTabHidden(MAP_TAB)
            ? { href: null }
            : {}),
        }}
      />
      <Tabs.Screen
        name='bag'
        options={{
          title: app.getL10n().t('app.tabs.bag'),
          tabBarIcon: ({ color }) => (
            <IconSymbol size={28} name='figure.hiking' color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name={COMMUNITY_TAB}
        options={{
          title: app.getL10n().t('app.tabs.community'),
          tabBarIcon: ({ color }) => (
            <IconSymbol size={28} name='person.2.fill' color={color} />
          ),
          ...(isTabHidden(COMMUNITY_TAB) ? { href: null } : {}),
        }}
      />
    </Tabs>
  );
});

const TabLayout = observer(() => {
  const router = useRouter();
  const segments: readonly string[] = useSegments();
  const isOverseas = isOverseasEdition();
  // 지금 화면이 탭이면 그 탭, 탭 위에 다른 화면이 떠 있으면 null.
  const visibleTab =
    segments[0] === '(tabs)' ? (segments[1] ?? HOME_TAB) : null;
  // 언어 화면처럼 탭이 덮여 있는 동안에도 아래에 선택된 탭을 알아야 한다.
  const [lastVisibleTab, setLastVisibleTab] = useState(visibleTab);

  if (visibleTab !== null && visibleTab !== lastVisibleTab) {
    setLastVisibleTab(visibleTab);
  }

  const focusedTab = visibleTab ?? lastVisibleTab;
  const shouldLeaveTab =
    isOverseas &&
    visibleTab !== null &&
    OVERSEAS_HIDDEN_TABS.includes(visibleTab);

  // 숨긴 탭에 서 있으면(딥링크 진입·언어 전환) 홈으로 옮긴다(L10N-15). 탭 내비게이터는 `REPLACE`를 처리하지
  // 않으므로 `navigate`를 쓴다 — 탭 기록은 첫 탭 기준이라 뒤로 가기로 숨긴 탭에 돌아오지 않는다.
  useEffect(() => {
    if (shouldLeaveTab) {
      router.navigate('/');
    }
  }, [router, shouldLeaveTab]);

  // 선택된 탭은 옮겨 갈 때까지 숨기지 않는다 — NativeTabs는 선택된 탭이 숨겨져 있으면 개발 빌드에서 예외를 던진다.
  // (앱이 떠 있는 채 밖에서 숨긴 탭으로 들어오는 길은 `replaceOverseasHiddenTabPath`가 먼저 막는다.)
  const isTabHidden = (name: string) =>
    isOverseas && OVERSEAS_HIDDEN_TABS.includes(name) && name !== focusedTab;

  if (Platform.OS === 'ios') {
    return <NativeTabLayout isTabHidden={isTabHidden} />;
  }

  return <JsTabLayout isTabHidden={isTabHidden} />;
});

export default TabLayout;
