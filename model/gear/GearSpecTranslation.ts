import AppLanguage from '../l10n/AppLanguage';

// 해외판 스펙 값 표시(GD-8, L10N-13). 카탈로그 specs의 문자열 값은 한국어 크롤 원문이 섞여 있다.
// 자주 쓰는 짧은 값만 여기서 옮기고, 나머지 한글 값은 행째 숨긴다 — 긴 소재 설명은 원문 그대로 보여도 읽을 수 없다.
const HANGUL_PATTERN = /[가-힣]/;
const PERSON_COUNT_PATTERN = /^(\d+(?:\s*[~-]\s*\d+)?)명$/;

type SpecTranslation = { en: string; ja: string };

const SPEC_VALUE_TRANSLATIONS: Record<string, SpecTranslation> = {
  퀼트: { en: 'Quilt', ja: 'キルト' },
  머미: { en: 'Mummy', ja: 'マミー' },
  돔: { en: 'Dome', ja: 'ドーム' },
  '헥사 돔': { en: 'Hexa dome', ja: 'ヘキサドーム' },
  직사각: { en: 'Rectangular', ja: 'レクタングラー' },
  자립형: { en: 'Freestanding', ja: '自立式' },
  자립: { en: 'Freestanding', ja: '自立式' },
  비자립형: { en: 'Non-freestanding', ja: '非自立式' },
  반자립: { en: 'Semi-freestanding', ja: '半自立式' },
  더블월: { en: 'Double wall', ja: 'ダブルウォール' },
  더블: { en: 'Double wall', ja: 'ダブルウォール' },
  싱글월: { en: 'Single wall', ja: 'シングルウォール' },
  재킷: { en: 'Jacket', ja: 'ジャケット' },
  상의: { en: 'Top', ja: 'トップス' },
  하의: { en: 'Bottoms', ja: 'ボトムス' },
  팬츠: { en: 'Pants', ja: 'パンツ' },
  베스트: { en: 'Vest', ja: 'ベスト' },
  양말: { en: 'Socks', ja: 'ソックス' },
  등산화: { en: 'Hiking boots', ja: '登山靴' },
  '트레일 러닝화': {
    en: 'Trail running shoes',
    ja: 'トレイルランニングシューズ',
  },
  샌들: { en: 'Sandals', ja: 'サンダル' },
  '워터 슈즈': { en: 'Water shoes', ja: 'ウォーターシューズ' },
  '다운 재킷': { en: 'Down jacket', ja: 'ダウンジャケット' },
  '방수 재킷': { en: 'Waterproof jacket', ja: '防水ジャケット' },
  '윈드 재킷': { en: 'Wind jacket', ja: 'ウインドジャケット' },
  '인슐레이션 재킷': {
    en: 'Insulated jacket',
    ja: 'インサレーションジャケット',
  },
  '인슐레이티드 에어': { en: 'Insulated air', ja: '断熱エアー' },
  '에어(비단열)': { en: 'Air (uninsulated)', ja: 'エアー（断熱なし）' },
  자동팽창: { en: 'Self-inflating', ja: '自動膨張式' },
  폼: { en: 'Foam', ja: 'フォーム' },
  헤드램프: { en: 'Headlamp', ja: 'ヘッドランプ' },
  랜턴: { en: 'Lantern', ja: 'ランタン' },
  접이식: { en: 'Folding', ja: '折りたたみ式' },
  스크류: { en: 'Screw', ja: 'スクリュー' },
  좌: { en: 'Left', ja: '左' },
  우: { en: 'Right', ja: '右' },
  다운: { en: 'Down', ja: 'ダウン' },
  나일론: { en: 'Nylon', ja: 'ナイロン' },
  폴리에스터: { en: 'Polyester', ja: 'ポリエステル' },
  폴리에스테르: { en: 'Polyester', ja: 'ポリエステル' },
  폴리프로필렌: { en: 'Polypropylene', ja: 'ポリプロピレン' },
  알루미늄: { en: 'Aluminum', ja: 'アルミニウム' },
  스테인리스: { en: 'Stainless steel', ja: 'ステンレス' },
  티타늄: { en: 'Titanium', ja: 'チタン' },
  '3계절': { en: '3-season', ja: '3シーズン' },
};

// 언어에 맞는 스펙 원문. 해외판에서 옮길 수 없는 한글 값은 null(행을 그리지 않는다).
// `4명`은 숫자만 돌려준다 — 단위는 스키마의 `person` 표시가 언어별로 붙인다.
export const localizeSpecValue = (
  value: string | number | boolean,
  language: AppLanguage
): string | number | boolean | null => {
  if (
    language === AppLanguage.Korean ||
    typeof value !== 'string' ||
    !HANGUL_PATTERN.test(value)
  ) {
    return value;
  }

  const trimmed = value.trim();
  const personCount = PERSON_COUNT_PATTERN.exec(trimmed)?.[1];

  if (personCount) {
    return personCount;
  }

  const translation = SPEC_VALUE_TRANSLATIONS[trimmed];

  if (!translation) {
    return null;
  }

  return language === AppLanguage.Japanese ? translation.ja : translation.en;
};
