/** 브랜드 하나 — 사람마다 다르게 적는 이름을 카탈로그 표기로 잇는다(GE-10). */
export interface CatalogBrand {
  readonly key: string;
  // 카탈로그 `company` 값들. 검색 필터라 대소문자는 가리지 않는다.
  readonly companies: readonly string[];
  // 소문자·숫자만 남긴 이름들(한글·가나는 그대로).
  readonly aliases: readonly string[];
}

// 카탈로그에 여러 표기로 들어 있거나, LighterPack에서 줄여·다른 문자로 적는 브랜드만 둔다.
// 여기 없는 브랜드는 카탈로그 `company`를 그대로 견준다.
export const CATALOG_BRANDS: readonly CatalogBrand[] = [
  {
    key: 'thermarest',
    companies: ['thermarest', 'Therm-a-Rest'],
    aliases: ['thermarest', '써머레스트', 'サーマレスト'],
  },
  {
    key: 'hmg',
    companies: ['hmg'],
    aliases: [
      'hmg',
      'hyperlitemountaingear',
      'hyperlite',
      '하이퍼라이트마운틴기어',
      '하이퍼라이트',
      'ハイパーライトマウンテンギア',
      'ハイパーライト',
    ],
  },
  {
    key: 'bigagnes',
    companies: ['big-agnes', 'Big Agnes'],
    aliases: ['bigagnes', 'ba', '빅아그네스', 'ビッグアグネス'],
  },
  {
    key: 'msr',
    companies: ['msr'],
    aliases: ['msr', 'mountainsafetyresearch', '엠에스알'],
  },
  {
    key: 'gossamergear',
    companies: ['gossamer-gear', 'Gossamer Gear'],
    aliases: [
      'gossamergear',
      'gossamer',
      'gg',
      '고싸머기어',
      '고싸머',
      'ゴッサマーギア',
    ],
  },
  {
    key: 'zpacks',
    companies: ['zpacks'],
    aliases: [
      'zpacks',
      'zpack',
      '지팩스',
      '제트팩스',
      'ゼットパック',
      'ジーパックス',
    ],
  },
  {
    key: 'durstongear',
    companies: ['Durston Gear'],
    aliases: [
      'durstongear',
      'durston',
      '더스턴기어',
      '더스턴',
      'ダーストンギア',
      'ダーストン',
    ],
  },
  {
    key: 'nemo',
    companies: ['nemo'],
    aliases: ['nemoequipment', 'nemo', '니모', 'ニーモ'],
  },
  {
    key: 'seatosummit',
    companies: ['sea-to-summit', 'Sea to Summit'],
    aliases: ['seatosummit', 's2s', 'sts', '씨투써밋', 'シートゥサミット'],
  },
  {
    key: 'blackdiamond',
    companies: ['black-diamond', 'Black Diamond'],
    aliases: ['blackdiamond', 'bd', '블랙다이아몬드', 'ブラックダイヤモンド'],
  },
  {
    key: 'westernmountaineering',
    companies: [
      'western-mountaineering',
      'westen-mountaineering',
      'Western Mountaineering',
    ],
    aliases: [
      'westernmountaineering',
      'wm',
      '웨스턴마운티니어링',
      'ウエスタンマウンテニアリング',
      'ウェスタンマウンテニアリング',
    ],
  },
  {
    key: 'featheredfriends',
    companies: ['Feathered Friends'],
    aliases: ['featheredfriends', 'ff', '페더드프렌즈'],
  },
  {
    key: 'mountainhardwear',
    companies: ['Mountain Hardwear'],
    aliases: [
      'mountainhardwear',
      'mountainhardware',
      'mhw',
      '마운틴하드웨어',
      'マウンテンハードウェア',
    ],
  },
  {
    key: 'arcteryx',
    companies: ['arcteryx', "Arc'teryx"],
    aliases: ['arcteryx', '아크테릭스', 'アークテリクス'],
  },
  {
    key: 'montbell',
    companies: ['montbell'],
    aliases: ['montbell', '몽벨', 'モンベル'],
  },
  {
    key: 'snowpeak',
    companies: ['snowpeak', 'Snow Peak'],
    aliases: ['snowpeak', '스노우피크', 'スノーピーク'],
  },
  {
    key: 'gsioutdoors',
    companies: ['gsi-outdoors', 'GSI OUTDOORS'],
    aliases: ['gsioutdoors', 'gsi', '지에스아이'],
  },
  {
    key: 'evernew',
    companies: ['evernew'],
    aliases: ['evernew', '에버뉴', 'エバニュー'],
  },
  // 카탈로그에는 고싸머기어가 파는 제품으로만 있다.
  {
    key: 'toaks',
    companies: ['toaks', 'gossamer-gear'],
    aliases: ['toaks', '토악스', 'トークス'],
  },
  {
    key: 'jetboil',
    companies: ['jetboil'],
    aliases: ['jetboil', '제트보일', 'ジェットボイル'],
  },
  { key: 'soto', companies: ['soto'], aliases: ['soto', '소토', 'ソト'] },
  {
    key: 'nitecore',
    companies: ['nitecore', 'gossamer-gear'],
    aliases: ['nitecore', '나이트코어', 'ナイトコア'],
  },
  {
    key: 'helinox',
    companies: ['helinox'],
    aliases: ['helinox', '헬리녹스', 'ヘリノックス'],
  },
  {
    key: 'patagonia',
    companies: ['patagonia'],
    aliases: ['patagonia', '파타고니아', 'パタゴニア'],
  },
  {
    key: 'exped',
    companies: ['exped'],
    aliases: ['exped', '엑스패드', 'エクスペド'],
  },
  {
    key: 'zerogram',
    companies: ['zerogram'],
    aliases: ['zerogram', '제로그램', 'ゼログラム'],
  },
  {
    key: 'paagoworks',
    companies: ['PAAGO WORKS'],
    aliases: ['paagoworks', 'paago', '파고웍스', 'パーゴワークス'],
  },
  {
    key: 'yamatomichi',
    companies: ['yamatomichi', '山と道'],
    aliases: ['yamatomichi', '야마토미치', '山と道'],
  },
  { key: 'ula', companies: ['ula'], aliases: ['ulaequipment', 'ula'] },
  {
    key: 'cnocoutdoors',
    companies: ['Cnoc Outdoors'],
    aliases: ['cnocoutdoors', 'cnoc', '크녹아웃도어', '크녹'],
  },
  {
    key: '3fulgear',
    companies: ['3f-ul-gear', '3F UL Gear'],
    aliases: ['3fulgear', '3ful', '3f'],
  },
  {
    key: 'sierradesigns',
    companies: ['sierra-designs', 'Sierra Designs'],
    aliases: ['sierradesigns', '시에라디자인', 'シエラデザインズ'],
  },
  {
    key: 'thenorthface',
    companies: ['The North Face'],
    aliases: [
      'thenorthface',
      'northface',
      'tnf',
      '노스페이스',
      'ノースフェイス',
    ],
  },
  {
    key: 'outdoorresearch',
    companies: ['Outdoor Research'],
    aliases: ['outdoorresearch', '아웃도어리서치', 'アウトドアリサーチ'],
  },
  {
    key: 'naturehike',
    companies: ['naturehike'],
    aliases: ['naturehike', '네이처하이크', 'ネイチャーハイク'],
  },
  {
    key: 'trangia',
    companies: ['trangia'],
    aliases: ['trangia', '트란지아', 'トランギア'],
  },
  {
    key: 'platypus',
    companies: ['platypus'],
    aliases: ['platypus', '플래티퍼스', 'プラティパス'],
  },
  { key: 'petzl', companies: ['petzl'], aliases: ['petzl', '페츨', 'ペツル'] },
  {
    key: 'osprey',
    companies: ['osprey'],
    aliases: ['osprey', '오스프리', 'オスプレー'],
  },
  {
    key: 'altra',
    companies: ['altra'],
    aliases: ['altra', '알트라', 'アルトラ'],
  },
  {
    key: 'tarptent',
    companies: ['tarptent'],
    aliases: ['tarptent', '타프텐트', 'タープテント'],
  },
  {
    key: 'hilleberg',
    companies: ['hilleberg'],
    aliases: ['hilleberg', '힐레베르그', 'ヒルバーグ'],
  },
  {
    key: 'cumulus',
    companies: ['cumulus'],
    aliases: ['cumulus', '큐뮬러스', 'キュムラス'],
  },
];

const BRANDS_BY_ALIAS = new Map(
  CATALOG_BRANDS.flatMap(brand =>
    brand.aliases.map(alias => [alias, brand] as const)
  )
);

export const findCatalogBrand = (alias: string): CatalogBrand | null => {
  return BRANDS_BY_ALIAS.get(alias) ?? null;
};
