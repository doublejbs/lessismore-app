import { FC } from 'react';
import { Keyboard, ScrollView, StyleSheet, View } from 'react-native';
import { observer } from 'mobx-react-lite';
import PretendardText from '@/components/PretendardText';
import { Acg, AcgLayout, AcgType } from '@/constants/DesignTokens';
import app from '@/model/app/App';
import GearImport from '@/model/gear-import/GearImport';
import GearImportLoadResult from '@/model/gear-import/GearImportLoadResult';
import GearImportPrimaryButtonView from './GearImportPrimaryButtonView';
import GearImportTextFieldView from './GearImportTextFieldView';

interface Props {
  gearImport: GearImport;
}

const ERROR_MESSAGE_KEYS: Partial<Record<GearImportLoadResult, string>> = {
  [GearImportLoadResult.InvalidLink]: 'gearImport.link.invalid',
  [GearImportLoadResult.NotFound]: 'gearImport.link.notFound',
  [GearImportLoadResult.Network]: 'gearImport.link.network',
  [GearImportLoadResult.Empty]: 'gearImport.link.empty',
};

// 주소 예시 — 번역하지 않는다.
const LINK_PLACEHOLDER = 'https://lighterpack.com/r/…';

/** 1단계 — 공유 링크 입력(GE-10). 버튼을 입력 바로 아래에 둬 키보드에 가리지 않는다. */
const GearImportLinkView: FC<Props> = ({ gearImport }) => {
  const l10n = app.getL10n();
  const isLoading = gearImport.isLoading();
  const loadError = gearImport.getLoadError();
  const errorMessageKey = loadError ? ERROR_MESSAGE_KEYS[loadError] : undefined;

  const handleLoad = () => {
    Keyboard.dismiss();
    void gearImport.load();
  };

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps='handled'
    >
      <PretendardText style={styles.guide}>
        {l10n.t('gearImport.link.guide')}
      </PretendardText>

      <View style={styles.field}>
        <GearImportTextFieldView
          value={gearImport.getLink()}
          onChangeText={value => gearImport.setLink(value)}
          editable={!isLoading}
          placeholder={LINK_PLACEHOLDER}
          accessibilityLabel={l10n.t('gearImport.link.label')}
          autoCapitalize='none'
          autoCorrect={false}
          keyboardType='url'
          returnKeyType='go'
          onSubmitEditing={handleLoad}
        />
        {errorMessageKey ? (
          <PretendardText
            style={styles.error}
            accessibilityRole='alert'
            accessibilityLiveRegion='polite'
          >
            {l10n.t(errorMessageKey)}
          </PretendardText>
        ) : null}
      </View>

      <GearImportPrimaryButtonView
        label={l10n.t(
          isLoading ? 'gearImport.link.loading' : 'gearImport.link.load'
        )}
        onPress={handleLoad}
        disabled={!gearImport.canLoad()}
        busy={isLoading}
      />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: AcgLayout.screenPadding,
    paddingTop: 8,
    paddingBottom: 24,
    gap: 20,
  },
  guide: {
    ...AcgType.body,
    color: Acg.ink,
  },
  field: {
    gap: 8,
  },
  error: {
    ...AcgType.meta,
    color: Acg.error,
  },
});

export default observer(GearImportLinkView);
