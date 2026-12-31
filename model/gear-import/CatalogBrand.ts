/** 브랜드 하나 — 사람마다 다르게 적는 이름을 카탈로그 표기로 잇는다(GE-10). */
export interface CatalogBrand {
  readonly key: string;
  // 카탈로그 `company` 값들. 검색 필터라 대소문자는 가리지 않는다.
  readonly companies: readonly string[];
  // 소문자·숫자만 남긴 이름들(한글·가나는 그대로).
  readonly aliases: readonly string[];
  // 검색어로 쓸 표기(SR-14·SR-15). 없으면 `key`를 따옴표로 묶어 찾는다. 여러 낱말이면 띄어 쓴 이름을 묶는다.
  // 따옴표가 없는 값은 표기가 갈려, 묶으면 빠지는 제품이 있는 브랜드다.
  readonly searchText?: string;
  // 표기가 둘이라 이름으로는 한쪽만 걸리는 브랜드(SR-14·SR-15). `companies`로 거르고 이름은 선택어로 둔다.
  readonly isSearchedByCompany?: boolean;
}

// 카탈로그에 여러 표기로 들어 있거나, LighterPack에서 줄여·다른 문자로 적는 브랜드만 둔다.
// 여기 없는 브랜드는 카탈로그 `company`를 그대로 견준다.
export const CATALOG_BRANDS: readonly CatalogBrand[] = [
  {
    key: 'thermarest',
    companies: ['thermarest', 'Therm-a-Rest'],
    aliases: ['thermarest', '써머레스트', 'サーマレスト'],
    searchText: 'therm-a-rest thermarest',
    isSearchedByCompany: true,
  },
  {
    key: 'hmg',
    companies: ['hmg'],
    aliases: [
      'hmg',
      'hyperlitemountaingear',
      'hyperlitegear',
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
    searchText: '"big agnes"',
  },
  {
    key: 'msr',
    companies: ['msr'],
    aliases: ['msr', 'mountainsafetyresearch', '엠에스알', 'エムエスアール'],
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
    searchText: '"gossamer gear"',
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
      'ズィーパックス',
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
    searchText: '"durston gear"',
  },
  {
    key: 'nemo',
    companies: ['nemo'],
    aliases: ['nemoequipment', 'nemo', '니모', 'ニーモ', 'ニモ'],
  },
  {
    key: 'seatosummit',
    companies: ['sea-to-summit', 'Sea to Summit'],
    aliases: ['seatosummit', 's2s', 'sts', '씨투써밋', 'シートゥサミット'],
    searchText: '"sea to summit"',
  },
  {
    key: 'blackdiamond',
    companies: ['black-diamond', 'Black Diamond'],
    aliases: [
      'blackdiamond',
      'bd',
      '블랙다이아몬드',
      'ブラックダイヤモンド',
      'ブラックダイアモンド',
    ],
    searchText: '"black diamond"',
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
    // 카탈로그에 `Westen`으로도 적혀 있어 두 낱말로는 묶어 찾을 수 없다.
    searchText: 'western',
  },
  {
    key: 'featheredfriends',
    companies: ['Feathered Friends'],
    aliases: ['featheredfriends', 'ff', '페더드프렌즈', 'フェザードフレンズ'],
    searchText: '"feathered friends"',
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
    searchText: '"mountain hardwear"',
  },
  {
    key: 'arcteryx',
    companies: ['arcteryx', "Arc'teryx"],
    aliases: ['arcteryx', '아크테릭스', 'アークテリクス', 'アークテリックス'],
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
    // `Snow Peak`과 `snowpeak`이 섞여 있어, 묶거나 붙이면 한쪽이 빠진다.
    searchText: 'snow peak',
  },
  {
    key: 'gsioutdoors',
    companies: ['gsi-outdoors', 'GSI OUTDOORS'],
    aliases: ['gsioutdoors', 'gsi', '지에스아이', 'ジーエスアイ'],
    searchText: 'gsi',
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
    searchText: '"paago works"',
  },
  {
    key: 'yamatomichi',
    companies: ['yamatomichi', '山と道'],
    aliases: ['yamatomichi', '야마토미치', '山と道'],
  },
  {
    key: 'ula',
    companies: ['ula'],
    aliases: ['ulaequipment', 'ula', 'ultralightadventureequipment'],
  },
  {
    key: 'cnocoutdoors',
    companies: ['Cnoc Outdoors'],
    aliases: ['cnocoutdoors', 'cnoc', '크녹아웃도어', '크녹', 'クノック'],
    searchText: 'cnoc',
  },
  {
    key: '3fulgear',
    companies: ['3f-ul-gear', '3F UL Gear'],
    aliases: ['3fulgear', '3ful', '3f'],
    searchText: '"3f ul gear"',
  },
  {
    key: 'sierradesigns',
    companies: ['sierra-designs', 'Sierra Designs'],
    aliases: [
      'sierradesigns',
      '시에라디자인',
      'シエラデザインズ',
      'シエラデザイン',
      'シェラデザイン',
    ],
    searchText: '"sierra designs"',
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
      'ザノースフェイス',
    ],
    searchText: '"north face"',
  },
  {
    key: 'outdoorresearch',
    companies: ['Outdoor Research'],
    aliases: ['outdoorresearch', '아웃도어리서치', 'アウトドアリサーチ'],
    searchText: '"outdoor research"',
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
    aliases: ['osprey', '오스프리', 'オスプレー', 'オスプレイ'],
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
  {
    key: 'mountainlaureldesigns',
    companies: ['Mountain Laurel Designs'],
    aliases: ['mountainlaureldesigns', 'mountainlaurel', 'mld'],
    searchText: '"mountain laurel designs"',
  },
  {
    key: 'superiorwildernessdesigns',
    companies: ['Superior Wilderness Designs'],
    aliases: ['superiorwildernessdesigns', 'swd'],
    searchText: '"superior wilderness designs"',
  },
  {
    key: 'enlightenedequipment',
    companies: ['Enlightened Equipment'],
    aliases: ['enlightenedequipment', 'ee'],
    searchText: '"enlightened equipment"',
  },
  {
    key: 'sixmoondesigns',
    companies: ['Six Moon Designs'],
    aliases: ['sixmoondesigns', 'sixmoon', 'smd'],
    searchText: '"six moon designs"',
  },
  {
    key: 'ugqoutdoor',
    companies: ['UGQ Outdoor'],
    aliases: ['ugqoutdoor', 'ugq'],
    searchText: '"ugq outdoor"',
  },
  {
    key: 'reicoop',
    companies: ['REI Co-op'],
    aliases: ['reicoop', 'rei'],
    searchText: '"rei co-op"',
  },
  {
    key: 'warbonnet',
    companies: ['Warbonnet'],
    aliases: ['warbonnetoutdoors', 'warbonnet'],
  },
];

/**
 * 검색어를 바꿀 때만 더 쓰는 브랜드(SR-14·SR-15). 카탈로그에 없거나, 표 없이도 `company`로 견줄 수 있어
 * 가져오기(GE-10)는 보지 않는다 — 위 표에 넣으면 그 브랜드 항목의 자동 연결이 달라진다.
 */
const SEARCH_ONLY_BRANDS: readonly CatalogBrand[] = [
  {
    key: 'isuka',
    companies: [],
    aliases: ['isuka', 'イスカ'],
  },
  {
    key: 'nanga',
    companies: [],
    aliases: ['nanga', 'ナンガ'],
  },
  {
    key: 'araitent',
    companies: [],
    aliases: ['araitent', 'アライテント', 'アライ'],
    searchText: '"arai tent"',
  },
  {
    key: 'finetrack',
    companies: [],
    aliases: ['finetrack', 'ファイントラック'],
  },
  {
    key: 'primus',
    companies: [],
    aliases: ['primus', 'プリムス'],
  },
  {
    key: 'mammut',
    companies: [],
    aliases: ['mammut', 'マムート'],
  },
  {
    key: 'karrimor',
    companies: [],
    aliases: ['karrimor', 'カリマー'],
  },
  {
    key: 'gregory',
    companies: [],
    aliases: ['gregory', 'グレゴリー'],
  },
  {
    key: 'mysteryranch',
    companies: [],
    aliases: ['mysteryranch', 'ミステリーランチ'],
    searchText: '"mystery ranch"',
  },
  {
    key: 'deuter',
    companies: [],
    aliases: ['deuter', 'ドイター'],
  },
  {
    key: 'uniflame',
    companies: [],
    aliases: ['uniflame', 'ユニフレーム'],
  },
  {
    key: 'puromonte',
    companies: [],
    aliases: ['puromonte', 'プロモンテ'],
  },
  {
    key: 'granitegear',
    companies: [],
    aliases: ['granitegear', 'グラナイトギア'],
    searchText: '"granite gear"',
  },
  {
    key: 'leki',
    companies: [],
    aliases: ['leki', 'レキ'],
  },
  {
    key: 'katadyn',
    companies: [],
    aliases: ['katadyn', 'カタダイン'],
  },
  {
    key: 'sawyer',
    companies: [],
    aliases: ['sawyer', 'ソーヤー'],
  },
  {
    key: 'garmin',
    companies: [],
    aliases: ['garmin', 'ガーミン'],
  },
  {
    key: 'goalzero',
    companies: [],
    aliases: ['goalzero', 'ゴールゼロ'],
    searchText: '"goal zero"',
  },
  {
    key: 'nalgene',
    companies: [],
    aliases: ['nalgene', 'ナルゲン'],
  },
  {
    key: 'opinel',
    companies: [],
    aliases: ['opinel', 'オピネル'],
  },
  {
    key: 'victorinox',
    companies: [],
    aliases: ['victorinox', 'ビクトリノックス'],
  },
  {
    key: 'salomon',
    companies: [],
    aliases: ['salomon', 'サロモン'],
  },
  {
    key: 'hoka',
    companies: [],
    aliases: ['hoka', 'ホカオネオネ', 'ホカ'],
  },
  {
    key: 'lasportiva',
    companies: [],
    aliases: ['lasportiva', 'スポルティバ', 'ラスポルティバ'],
    searchText: '"la sportiva"',
  },
  {
    key: 'fjallraven',
    companies: [],
    aliases: ['fjallraven', 'フェールラーベン'],
  },
  {
    key: 'haglofs',
    companies: [],
    aliases: ['haglofs', 'ホグロフス'],
  },
  {
    key: 'tetonbros',
    companies: [],
    aliases: ['tetonbros', 'ティートンブロス'],
    searchText: '"teton bros"',
  },
  {
    key: 'kovea',
    companies: [],
    aliases: ['kovea', 'コベア'],
  },
  {
    key: 'yamamountaingear',
    companies: [],
    aliases: ['yamamountaingear'],
    searchText: '"yama mountain gear"',
  },
  {
    key: 'thetentlab',
    companies: ['TheTentLab'],
    aliases: ['thetentlab', 'tentlab'],
    // 카탈로그 표기가 한 낱말이라 `Tent Lab`으로는 걸리지 않는다.
    isSearchedByCompany: true,
  },
];

// 검색어에서 찾는 브랜드 전부(SR-14·SR-15).
export const SEARCH_BRANDS: readonly CatalogBrand[] = [
  ...CATALOG_BRANDS,
  ...SEARCH_ONLY_BRANDS,
];

const BRANDS_BY_ALIAS = new Map(
  CATALOG_BRANDS.flatMap(brand =>
    brand.aliases.map(alias => [alias, brand] as const)
  )
);

export const findCatalogBrand = (alias: string): CatalogBrand | null => {
  return BRANDS_BY_ALIAS.get(alias) ?? null;
};
