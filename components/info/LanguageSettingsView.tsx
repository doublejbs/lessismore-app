import { observer } from 'mobx-react-lite';
import { FC } from 'react';
import InfoSingleSelectView from '@/components/info/InfoSingleSelectView';
import app from '@/model/app/App';
import AppLanguage from '@/model/l10n/AppLanguage';

// 언어 이름은 번역하지 않는 자기 표기 고정(L10N-5).
// `시스템 설정 따르기` 행은 두지 않는다(2026-08-23 사용자 결정) — 저장값이 없으면
// 시스템 로캘에서 유도한 언어에 체크가 가고, 사용자가 고르는 순간부터 그 선택이 저장된다.
const LANGUAGE_OPTIONS: readonly { language: AppLanguage; label: string }[] = [
  { language: AppLanguage.Korean, label: '한국어' }, // l10n-ignore: 언어 이름 자기 표기
  { language: AppLanguage.English, label: 'English' },
  { language: AppLanguage.Japanese, label: '日本語' },
];

const LanguageSettingsView: FC = observer(() => {
  const l10n = app.getL10n();

  return (
    <InfoSingleSelectView
      title={l10n.t('info.language.title')}
      options={LANGUAGE_OPTIONS.map(({ language, label }) => ({
        key: language,
        label,
        // 저장값이 없어도 현재 적용 언어(시스템 유도)에 체크가 간다.
        selected: language === l10n.language,
        onSelect: () => void l10n.setLanguage(language),
      }))}
    />
  );
});

export default LanguageSettingsView;
