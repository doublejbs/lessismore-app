import en from '@/locales/en.json';
import ja from '@/locales/ja.json';
import ko from '@/locales/ko.json';

// 저장할 때의 언어와 볼 때의 언어가 다를 수 있어, `{장소} 부근` 문구를 모든 언어로 알아본다(L10N-15).
export const NEAR_NAME_TEMPLATES: readonly string[] = [ko, en, ja].map(
  locale => locale.bagDestination.overseas.near
);
