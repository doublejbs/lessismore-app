import AppLanguage from './AppLanguage';
import { getAppLanguage } from './L10nRegistry';

/**
 * 해외판 여부(L10N-15) — 앱 언어가 한국어가 아니면 지도 계열·한국 전용 콘텐츠를 숨긴다.
 * L10n의 observable을 읽으므로 observer 안에서 부르면 언어 전환에 바로 반응한다.
 */
export const isOverseasEdition = (): boolean => {
  return getAppLanguage() !== AppLanguage.Korean;
};
