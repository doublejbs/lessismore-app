import { FC } from 'react';
import {
  ActivityIndicator,
  LayoutChangeEvent,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import PretendardText from '@/components/PretendardText';
import { Acg, AcgRadius, AcgShadow, AcgType } from '@/constants/DesignTokens';
import app from '@/model/app/App';

const PRIMARY_BUTTON_HEIGHT = 48;

interface Props {
  title: string;
  subtitle: string | null;
  canSave: boolean;
  saving: boolean;
  onSave: () => void;
  // 저장된 여행지가 있을 때만 넘긴다.
  onRemove?: (() => void) | undefined;
  onLayout?: (event: LayoutChangeEvent) => void;
}

// 해외판 여행지 지도의 하단 패널(L10N-15) — 고른 자리의 이름과 주 액션, 저장된 여행지 삭제.
const OverseasDestinationPanelView: FC<Props> = ({
  title,
  subtitle,
  canSave,
  saving,
  onSave,
  onRemove,
  onLayout,
}) => {
  const l10n = app.getL10n();
  const isDimmed = !canSave && !saving;
  const isDisabled = !canSave || saving;

  return (
    <View style={styles.panel} {...(onLayout ? { onLayout } : {})}>
      <View style={styles.text}>
        <PretendardText
          style={styles.title}
          weight='semibold'
          numberOfLines={2}
          accessibilityRole='header'
        >
          {title}
        </PretendardText>
        {subtitle ? (
          <PretendardText style={styles.subtitle} numberOfLines={2}>
            {subtitle}
          </PretendardText>
        ) : null}
      </View>

      <TouchableOpacity
        style={[styles.primary, isDimmed && styles.primaryDimmed]}
        onPress={onSave}
        disabled={isDisabled}
        activeOpacity={0.85}
        accessibilityRole='button'
        accessibilityLabel={l10n.t('bagDestination.setLocation')}
        accessibilityState={{ disabled: isDisabled, busy: saving }}
      >
        {saving ? (
          <ActivityIndicator color={Acg.ink} />
        ) : (
          <PretendardText
            style={[styles.primaryText, isDimmed && styles.primaryTextDimmed]}
            weight='semibold'
          >
            {l10n.t('bagDestination.setLocationShort')}
          </PretendardText>
        )}
      </TouchableOpacity>

      {onRemove && (
        <TouchableOpacity
          style={styles.remove}
          onPress={onRemove}
          disabled={saving}
          activeOpacity={0.7}
          accessibilityRole='button'
          accessibilityLabel={l10n.t('bagDestination.overseas.remove')}
          accessibilityState={{ disabled: saving }}
        >
          <PretendardText style={styles.removeText} weight='medium'>
            {l10n.t('bagDestination.overseas.remove')}
          </PretendardText>
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  panel: {
    padding: 16,
    borderRadius: AcgRadius.thumb,
    backgroundColor: Acg.paper,
    boxShadow: AcgShadow.card,
  },
  text: {
    gap: 2,
    marginBottom: 14,
  },
  title: {
    ...AcgType.rowTitle,
    color: Acg.ink,
  },
  subtitle: {
    ...AcgType.rowSubtitle,
    color: Acg.ink,
  },
  primary: {
    minHeight: PRIMARY_BUTTON_HEIGHT,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: PRIMARY_BUTTON_HEIGHT / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Acg.lime,
  },
  primaryDimmed: {
    backgroundColor: Acg.controlFill,
  },
  primaryText: {
    ...AcgType.control,
    color: Acg.ink,
  },
  primaryTextDimmed: {
    color: Acg.textMuted,
  },
  remove: {
    alignSelf: 'center',
    minHeight: 44,
    marginTop: 4,
    marginBottom: -8,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  removeText: {
    ...AcgType.control,
    color: Acg.error,
  },
});

export default OverseasDestinationPanelView;
