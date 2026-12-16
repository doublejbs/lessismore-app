import { FC, useState } from 'react';
import { ScrollView, StyleSheet, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { observer } from 'mobx-react-lite';
import { useRouter } from 'expo-router';
import Layout from '@/components/Layout';
import InfoSubScreenHeaderView, {
  IOS_EDGES,
  IS_IOS,
  NATIVE_HEADER_HEIGHT,
} from '@/components/info/InfoSubScreenHeaderView';
import PretendardText from '@/components/PretendardText';
import {
  Acg,
  AcgLayout,
  AcgRow,
  AcgType,
  Color,
  Spacing,
} from '@/constants/DesignTokens';
import app from '@/model/app/App';

/**
 * 여행 공유 설정(TX-6) — 공유 토글, 공유 중인 여행 수, 웹 공개 안내.
 * 끄면 확인 뒤 `enabled: false`를 쓴다(함수가 내 사본을 전부 내린다). 다시 켜면 동의 화면부터.
 */
const TripSharingView: FC = () => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const l10n = app.getL10n();
  const consentStore = app.getTripExchangeConsentStore();
  const isLoggedIn = app.getFirebase().isLoggedIn();
  const isActive = !!consentStore?.isActive();
  const [isSaving, setIsSaving] = useState(false);

  const revoke = async () => {
    if (!consentStore) {
      return;
    }

    setIsSaving(true);

    try {
      await consentStore.revoke();
      app.getAnalyticsManager()?.logEvent('trip_exchange_revoke');
    } catch (error) {
      console.warn('여행 공유 끄기 실패:', error); // l10n-ignore: 개발자 로그
      app.getToastManager()?.showSimple(l10n.t('tripExchange.settings.revokeFailed'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggle = (next: boolean) => {
    if (next) {
      router.push('/trip-exchange-consent');

      return;
    }

    app.getAlertManager()?.show({
      message: l10n.t('tripExchange.settings.revokeConfirmTitle'),
      description: l10n.t('tripExchange.settings.revokeConfirmBody'),
      confirmText: l10n.t('tripExchange.settings.revokeConfirm'),
      cancelText: l10n.t('common.cancel'),
      destructive: true,
      onConfirm: revoke,
    });
  };

  const renderContent = () => {
    if (!isLoggedIn || !consentStore) {
      return (
        <PretendardText style={styles.emptyText}>
          {l10n.t('tripExchange.settings.loginRequired')}
        </PretendardText>
      );
    }

    return (
      <>
        <View style={styles.toggleRow}>
          <PretendardText weight='medium' style={styles.toggleLabel}>
            {l10n.t('tripExchange.settings.toggle')}
          </PretendardText>
          <Switch
            value={isActive}
            onValueChange={handleToggle}
            disabled={isSaving || !consentStore.isLoaded()}
            trackColor={{ false: Color.borderLight, true: Color.textPrimary }}
            thumbColor={Color.background}
            ios_backgroundColor={Color.borderLight}
            accessibilityLabel={l10n.t('tripExchange.settings.toggle')}
          />
        </View>
        {isActive ? (
          <PretendardText style={styles.meta}>
            {l10n.t('tripExchange.settings.sharedCount', {
              count: consentStore.getSharedTripCount(),
            })}
          </PretendardText>
        ) : null}
        <PretendardText style={styles.notice}>
          {l10n.t('tripExchange.settings.webNotice')}
        </PretendardText>
        <PretendardText style={styles.notice}>
          {l10n.t('tripExchange.settings.excludeHint')}
        </PretendardText>
      </>
    );
  };

  return (
    <Layout edges={IS_IOS ? IOS_EDGES : undefined} paddingHorizontal={0}>
      <View style={styles.headerSlot}>
        <InfoSubScreenHeaderView title={l10n.t('tripExchange.settings.title')} />
      </View>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          // iOS는 투명 네이티브 헤더가 상단을 덮으므로 그만큼 내려서 시작한다(LG-1).
          IS_IOS && { paddingTop: insets.top + NATIVE_HEADER_HEIGHT + Spacing.item },
        ]}
        contentInsetAdjustmentBehavior='never'
        showsVerticalScrollIndicator={false}
      >
        {renderContent()}
      </ScrollView>
    </Layout>
  );
};

const styles = StyleSheet.create({
  headerSlot: {
    paddingHorizontal: AcgLayout.screenPadding,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: AcgLayout.screenPadding,
    paddingBottom: AcgLayout.scrollBottom,
    gap: AcgLayout.titleDescriptionGap,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: AcgRow.communityMinHeight,
    paddingVertical: Spacing.item,
    gap: Spacing.item,
  },
  toggleLabel: {
    ...AcgType.rowTitle,
    color: Acg.ink,
    flexShrink: 1,
  },
  meta: {
    ...AcgType.rowSubtitle,
    color: Acg.ink,
  },
  notice: {
    ...AcgType.body,
    color: Acg.textMuted,
  },
  emptyText: {
    ...AcgType.body,
    color: Acg.textMuted,
    textAlign: 'center',
    marginTop: AcgLayout.emptyStateTop,
  },
});

export default observer(TripSharingView);
