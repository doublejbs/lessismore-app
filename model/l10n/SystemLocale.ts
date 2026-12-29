import { I18nManager, Platform, Settings } from 'react-native';
import { parseLocaleRegion } from './LocaleRegion';

const getSystemLanguageCode = (): string => {
  let languageCode = '';

  try {
    if (Platform.OS === 'ios') {
      const appleLanguages = Settings.get('AppleLanguages');

      if (Array.isArray(appleLanguages)) {
        if (typeof appleLanguages[0] === 'string') {
          languageCode = appleLanguages[0];
        }
      } else {
        const appleLocale = Settings.get('AppleLocale');

        if (typeof appleLocale === 'string') {
          languageCode = appleLocale;
        }
      }
    } else if (Platform.OS === 'android') {
      const constants = I18nManager.getConstants() as {
        localeIdentifier?: string | null;
      };

      if (typeof constants.localeIdentifier === 'string') {
        languageCode = constants.localeIdentifier;
      }
    } else if (Platform.OS === 'web') {
      if (typeof navigator !== 'undefined' && typeof navigator.language === 'string') {
        languageCode = navigator.language;
      }
    }
  } catch {
    languageCode = '';
  }

  if (languageCode !== '') {
    return languageCode.toLowerCase();
  }

  try {
    return Intl.DateTimeFormat().resolvedOptions().locale.toLowerCase();
  } catch {
    return '';
  }
};

// 기기 **지역**이 실린 로캘 식별자. iOS는 언어 목록(`AppleLanguages`)이 아니라 지역 설정이
// 실리는 `AppleLocale`을 먼저 본다 — 언어가 `en-US`여도 지역은 다를 수 있다(WU-1).
const getSystemRegionIdentifier = (): unknown => {
  if (Platform.OS === 'ios') {
    const appleLanguages = Settings.get('AppleLanguages');

    return (
      Settings.get('AppleLocale') ??
      (Array.isArray(appleLanguages) ? appleLanguages[0] : undefined)
    );
  }

  if (Platform.OS === 'android') {
    const constants = I18nManager.getConstants() as {
      localeIdentifier?: string | null;
    };

    return constants.localeIdentifier;
  }

  return typeof navigator !== 'undefined' ? navigator.language : undefined;
};

/** 기기 지역 코드(대문자). 읽지 못하면 빈 문자열이다. */
const getSystemRegionCode = (): string => {
  try {
    const identifier = getSystemRegionIdentifier();

    return typeof identifier === 'string' ? parseLocaleRegion(identifier) : '';
  } catch {
    return '';
  }
};

export { getSystemLanguageCode, getSystemRegionCode };
