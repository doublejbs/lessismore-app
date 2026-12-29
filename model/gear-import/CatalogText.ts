import CatalogTokenKind from './CatalogTokenKind';

export interface CatalogToken {
  readonly text: string;
  // 적힌 그대로의 글자 — 띄어쓰기만 다른 말(`X Lite`·`XLite`)을 이어 붙여 견줄 때 쓴다.
  readonly raw: string;
  readonly kind: CatalogTokenKind;
  // Number·Measure의 숫자 부분.
  readonly value?: string;
}

type Replacement = readonly [RegExp, string];

// 같은 뜻의 표기를 하나로 모은다. 띄어쓰기로 갈리는 말은 여기서 붙여 한 조각으로 만든다.
const PHRASES: readonly Replacement[] = [
  [/\(?\btypical setup\b\)?/g, ' '],
  // 카탈로그가 단일 사이즈에 붙이는 꼬리표.
  [/(^|\/) ?free\s*$/g, ' '],
  [/\bsleep(ing)?[ -]?bags?\b/g, ' sleepingbag '],
  [
    /\bsleep(ing)?[ -]?(pads?|mats?|mattress(es)?)\b|\bair ?mattress\b/g,
    ' sleepingpad ',
  ],
  [/\b(power|battery) ?(bank|pack)s?\b/g, ' powerbank '],
  [/\bcook(ing)?[ -]?(system|set|kit|pot|ware)s?\b/g, ' cookset '],
  [/\bhead ?(lamp|light|torch)(es|s)?\b/g, ' headlamp '],
  [/\bground ?(sheet|cloth)s?\b|\bfoot ?prints?\b/g, ' footprint '],
  [/\b(trekking|hiking|walking|trail) (pole|stick)s?\b/g, ' pole '],
  [/\bhip ?belts?\b/g, ' hipbelt '],
  [/\bstuff ?(sack|bag)s?\b/g, ' stuffsack '],
  // 출시 시즌(`S26`·`FW25`)은 제품을 가르지 않는다.
  [/\b(?:ss|fw|s|f)2\d\b/g, ' '],
  [/\bfast boil system\b/g, ' cookset '],
  [/\bwater ?(container|bag|bottle|bladder)s?\b/g, ' bottle '],
  [/\b(two|three|five)[ -]?piece\b|\(pair\)/g, ' '],
  [/\bti\b/g, ' titanium '],
  [/\bmid[ -]?weight\b/g, ' midweight '],
  [/\b(ultra|super)[ -]light\b/g, ' $1light '],
  [/\bpocketrocket\b/g, ' pocket rocket '],
  [/\bregular ?wide\b/g, ' regular wide '],
  [/\blong ?wide\b/g, ' long wide '],
  [/\brw\b/g, ' regular wide '],
  [/\brs\b/g, ' regular short '],
  [/\blw\b/g, ' long wide '],
  [/(\d) ?-?(people|persons?|man|men|人用|인용|인)(?![a-z])/g, '$1p '],
  [/(\d) ?(liters?|litres?|リットル|리터)/g, '$1l '],
  [/(\d) ?(milliliters?|ミリリットル|cc)\b/g, '$1ml '],
  [/(\d) ?° ?c\b/g, '$1c '],
  [/(\d) ?(degrees?|deg|°) ?f?(?![a-z])/g, '$1f '],
];

// 일본어·한국어로 적은 제품명과 종류를 카탈로그 표기로 바꾼다. 긴 말부터 바꾼다.
const TRANSLATIONS: readonly Replacement[] = (
  [
    ['ネオエアー', 'neoair'],
    ['ネオエア', 'neoair'],
    ['エックスライト', 'xlite'],
    ['xライト', 'xlite'],
    ['エックスサーモ', 'xtherm'],
    ['xサーモ', 'xtherm'],
    ['ウーバーライト', 'uberlite'],
    ['プロライト', 'prolite'],
    ['zライトソル', 'z lite sol'],
    ['zライト', 'z lite'],
    ['リッジレスト', 'ridgerest'],
    ['ウインドマスター', 'windmaster'],
    ['ウィンドマスター', 'windmaster'],
    ['アミカス', 'amicus'],
    ['ポケットロケット', 'pocket rocket'],
    ['ウィスパーライト', 'whisperlite'],
    ['ハバハバ', 'hubba hubba'],
    ['エリクサー', 'elixir'],
    ['コッパースパー', 'copper spur'],
    ['タイガーウォール', 'tiger wall'],
    ['フライクリーク', 'fly creek'],
    ['ホーネット', 'hornet'],
    ['ドラゴンフライ', 'dragonfly'],
    ['テンサー', 'tensor'],
    ['デュプレックス', 'duplex'],
    ['プラズマ', 'plasma'],
    ['スペリオダウン', 'superior down'],
    ['マリポサ', 'mariposa'],
    ['ゴリラ', 'gorilla'],
    ['クモ', 'kumo'],
    ['チェアゼロ', 'chair zero'],
    ['チェアワン', 'chair one'],
    ['ミニモ', 'minimo'],
    ['フラッシュ', 'flash'],
    ['サウスウエスト', 'southwest'],
    ['サウスウェスト', 'southwest'],
    ['ウインドライダー', 'windrider'],
    ['ウィンドライダー', 'windrider'],
    ['ウルトラライト', 'ultralight'],
    ['レギュラー', 'regular'],
    ['ラージ', 'large'],
    ['ショート', 'short'],
    ['ロング', 'long'],
    ['メンズ', 'mens'],
    ['ウィメンズ', 'womens'],
    ['レディース', 'womens'],
    ['チタニウム', 'titanium'],
    ['チタン', 'titanium'],
    ['グラウンドシート', 'footprint'],
    ['グランドシート', 'footprint'],
    ['フットプリント', 'footprint'],
    ['スリーピングマット', 'sleepingpad'],
    ['スリーピングパッド', 'sleepingpad'],
    ['モバイルバッテリー', 'powerbank'],
    ['ヘッドランプ', 'headlamp'],
    ['ヘッドライト', 'headlamp'],
    ['バックパック', 'backpack'],
    ['ザック', 'backpack'],
    ['テント', 'tent'],
    ['タープ', 'tarp'],
    ['シュラフ', 'sleepingbag'],
    ['寝袋', 'sleepingbag'],
    ['マット', 'sleepingpad'],
    ['バーナー', 'stove'],
    ['ストーブ', 'stove'],
    ['クッカー', 'cookset'],
    ['ポット', 'pot'],
    ['マグ', 'mug'],
    ['チェア', 'chair'],
    ['ダウンジャケット', 'down jacket'],
    ['ジャケット', 'jacket'],
    ['エリート', 'elite'],
    ['オズモ', 'osmo'],
    ['ペグ', 'stake'],
    ['トレッキングポール', 'pole'],
    ['ポール', 'pole'],
    ['그라운드시트', 'footprint'],
    ['풋프린트', 'footprint'],
    ['보조배터리', 'powerbank'],
    ['헤드랜턴', 'headlamp'],
    ['헤드램프', 'headlamp'],
    ['텐트', 'tent'],
    ['배낭', 'backpack'],
    ['백팩', 'backpack'],
    ['침낭', 'sleepingbag'],
    ['슬리핑 매트', 'sleepingpad'],
    ['매트', 'sleepingpad'],
    ['버너', 'stove'],
    ['스토브', 'stove'],
    ['코펠', 'cookset'],
    ['타프', 'tarp'],
    ['체어', 'chair'],
  ] as const
).map(([from, to]) => [new RegExp(from, 'g'), ` ${to} `]);

const CJK_PATTERN = /[ぁ-んァ-ヶ一-龠가-힣]/;

const toWordSet = (words: string): ReadonlySet<string> => {
  return new Set(words.split(/\s+/).filter(Boolean));
};

const FILLERS = toWordSet(
  'the with w and or for of a an in on by to my new ultralight lightweight backpacking hiking camping trekking incl'
);

const COLORS = toWordSet(
  'black white grey gray blue red green yellow orange purple pink brown olive navy tan khaki beige silver gold charcoal lime teal coral cream ivory spruce drab graphite forest'
);

const SIZES: Readonly<Record<string, string>> = {
  r: 'regular',
  reg: 'regular',
  regular: 'regular',
  std: 'standard',
  standard: 'standard',
  s: 'small',
  sm: 'small',
  small: 'small',
  m: 'medium',
  md: 'medium',
  med: 'medium',
  medium: 'medium',
  l: 'large',
  lg: 'large',
  large: 'large',
  xs: 'xs',
  xl: 'xl',
  xxl: 'xxl',
  xxxl: 'xxxl',
  short: 'short',
  long: 'long',
  wide: 'wide',
  tall: 'tall',
  slim: 'slim',
};

const FITS: Readonly<Record<string, string>> = {
  men: 'men',
  man: 'men',
  woman: 'women',
  women: 'women',
  wmn: 'women',
  kid: 'kids',
  junior: 'kids',
  unisex: 'unisex',
};

const VARIANTS = toWordSet(
  'pro lite light lt sv max plus ultra mini solo duo solid mesh classic elite air sl ul hv sul xt nxt version mark ii iii iv insulated non dcf silnylon silpoly dyneema down synthetic titanium carbon aluminum aluminium steel stainless uv extreme trail mummy super deluxe expedition basic micro nano double single floor sol evo original hybrid bikepack endless promise infinity collapsible compact'
);

const ACCESSORIES = toWordSet(
  'footprint pole stake peg repair part spare kit insert inner fly vestibule guyline guy cord line hipbelt strap pocket stuffsack sack cover adapter adaptor handle lid cap support igniter igniters sticker stand case bundle cartridge sealant pouch liner hanger hanging replacement attachment clamp buckle tip basket body mount holder pump cozy coupler skin sleeve valve hose tube sheet net windscreen press ring clip zipper patch duffel accessory table extension topper wedge'
);

// 물건의 종류와 부류. 부류가 다르면 다른 물건이다.
const NOUN_GROUPS: Readonly<Record<string, string>> = {
  tent: 'tent',
  shelter: 'tent',
  tarp: 'tarp',
  bivy: 'bivy',
  bivvy: 'bivy',
  hammock: 'hammock',
  backpack: 'pack',
  pack: 'pack',
  daypack: 'pack',
  rucksack: 'pack',
  bag: 'bag',
  sleepingbag: 'sleep',
  quilt: 'quilt',
  sleepingpad: 'pad',
  pad: 'pad',
  mat: 'pad',
  mattress: 'pad',
  pillow: 'pillow',
  stove: 'stove',
  burner: 'stove',
  cookset: 'pot',
  pot: 'pot',
  cooker: 'pot',
  kettle: 'kettle',
  pan: 'pan',
  skillet: 'pan',
  mug: 'cup',
  cup: 'cup',
  bowl: 'bowl',
  spoon: 'cutlery',
  spork: 'cutlery',
  fork: 'cutlery',
  headlamp: 'light',
  lantern: 'lantern',
  flashlight: 'torch',
  powerbank: 'power',
  battery: 'power',
  charger: 'charger',
  chair: 'chair',
  stool: 'stool',
  cot: 'cot',
  filter: 'filter',
  bottle: 'bottle',
  jacket: 'jacket',
  jkt: 'jacket',
  hoody: 'hoody',
  hoodie: 'hoody',
  parka: 'parka',
  vest: 'vest',
  pant: 'pants',
  shorts: 'shorts',
  shirt: 'shirt',
  tee: 'shirt',
  sock: 'socks',
  glove: 'gloves',
  mitt: 'gloves',
  hat: 'hat',
  beanie: 'hat',
  shoe: 'shoes',
  boot: 'shoes',
};

// 서로 바꿔 부르는 말. 같은 부류라도 여기 없으면 다른 제품이다(`Mitt`·`Glove`, `Spoon`·`Spork`).
const NOUN_SYNONYMS: Readonly<Record<string, string>> = {
  shelter: 'tent',
  bivvy: 'bivy',
  pack: 'backpack',
  daypack: 'backpack',
  rucksack: 'backpack',
  pad: 'sleepingpad',
  mat: 'sleepingpad',
  mattress: 'sleepingpad',
  burner: 'stove',
  battery: 'powerbank',
  jkt: 'jacket',
  hoodie: 'hoody',
  tee: 'shirt',
};

// 카탈로그 `category`가 어느 부류인지. 다른 값은 판단하지 않는다.
const CATEGORY_GROUPS: Readonly<Record<string, readonly string[]>> = {
  tent: ['tent', 'tarp', 'bivy'],
  shelter: ['tent', 'tarp', 'bivy'],
  tarp: ['tarp', 'tent'],
  backpack: ['pack', 'bag'],
  mat: ['pad', 'pillow', 'sleep'],
  sleeping_bag: ['sleep', 'quilt', 'bag'],
  pillow: ['pillow'],
  stove: ['stove', 'pot'],
  cookware: ['pot', 'stove', 'pan', 'kettle'],
  headlamp: ['light'],
  electronic: ['power', 'charger'],
  chair: ['chair', 'stool', 'cot'],
  bottle: ['bottle', 'filter'],
  clothing: [
    'jacket',
    'hoody',
    'parka',
    'vest',
    'pants',
    'shorts',
    'shirt',
    'socks',
    'gloves',
    'hat',
    'shoes',
  ],
};

// 어느 브랜드에나 있는 말 — 이 말만 맞아서는 어떤 제품인지 알 수 없다.
const COMMON_WORDS = toWordSet(
  'alpha top bottom compression runner gear stuff misc item other water food snack fuel gas canister lighter match fire knife trowel towel toothbrush toothpaste brush soap sunscreen sunglass glass umbrella wallet cash card id key phone cable usb cord plug watch camera book map compass whistle first aid medical med medicine emergency rain wind sun bug insect mosquito head neck foot hand face body gaiter buff balaclava bandana underwear boxer brief bra base layer mid thermal wool merino fleece puffy puff insulation shell wear clothes clothing camp town sleep night day summer winter travel garbage trash ziploc ziplock dry waterproof bear canister hang rope carabiner tape duct needle sewing repair toilet paper hygiene bidet sanitizer wipe lotion balm lip chap deodorant earplug ear bud headphone tripod gps cozy long handle handled plastic wood bamboo folding foldable collapsible extra spare old generic diy homemade custom total weight pocket tool multi multitool toiletry electronics kitchen shelter bucket container jar box tube squeeze screen shield wash cloth sponge crampon microspike spike ice axe helmet permit journal pen notebook running tight legging sleeve zip crew quarter half full'
);

export const splitCamelCase = (value: string): string => {
  return value.replace(/([a-z])([A-Z])/g, '$1 $2');
};

const applyAll = (
  value: string,
  replacements: readonly Replacement[]
): string => {
  return replacements.reduce(
    (text, [pattern, replacement]) => text.replace(pattern, replacement),
    value
  );
};

/** 상표 기호·악센트·전각 차이를 없앤 소문자. 가나의 탁점은 지킨다. */
export const normalizeCatalogText = (value: unknown): string => {
  return String(value ?? '')
    .replace(/[™®©]/g, '')
    .normalize('NFKC')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .normalize('NFC')
    .replace(/['’`]/g, '');
};

// 브랜드·붙여 쓴 이름 비교용 — 글자와 숫자만 남긴다.
export const toCompactText = (value: unknown): string => {
  return normalizeCatalogText(value).replace(/[^\p{L}\p{N}]/gu, '');
};

const singularize = (word: string): string => {
  return word.length > 3 && /[^su]s$/.test(word) ? word.slice(0, -1) : word;
};

const toWordToken = (word: string): CatalogToken => {
  const text = singularize(word);

  // `short`는 길이, `shorts`는 옷이다.
  if (word === 'shorts') {
    return { text: word, raw: word, kind: CatalogTokenKind.Noun };
  }

  if (SIZES[text]) {
    return { text: SIZES[text], raw: word, kind: CatalogTokenKind.Size };
  }

  if (FITS[text]) {
    return { text: FITS[text], raw: word, kind: CatalogTokenKind.Fit };
  }

  const kinds: readonly (readonly [boolean, CatalogTokenKind])[] = [
    [FILLERS.has(text), CatalogTokenKind.Filler],
    [COLORS.has(text), CatalogTokenKind.Color],
    [ACCESSORIES.has(text), CatalogTokenKind.Accessory],
    [NOUN_GROUPS[text] !== undefined, CatalogTokenKind.Noun],
    [VARIANTS.has(text), CatalogTokenKind.Variant],
  ];

  return {
    text,
    raw: word,
    kind: kinds.find(([matches]) => matches)?.[1] ?? CatalogTokenKind.Name,
  };
};

const MEASURE_PATTERN =
  /^(\d+(?:\.\d+)?)(l|ml|p|f|c|in|cm|mm|mah|g|oz|lb|lbs|kg)$/;

const toMeasureToken = (
  rawValue: string,
  unit: string
): CatalogToken | null => {
  // 이름에 적힌 무게는 제품을 가르지 않는다 — 무게 칸으로 견준다.
  if (['g', 'oz', 'lb', 'lbs', 'kg'].includes(unit)) {
    return null;
  }

  const value = String(Number(rawValue));
  const text =
    unit === 'l' ? `${Number(rawValue) * 1000}ml` : `${value}${unit}`;

  return {
    text,
    raw: `${value}${unit}`,
    kind: CatalogTokenKind.Measure,
    value,
  };
};

// 세대 표시(`V2`·`Gen 3`)의 숫자는 인원·용량과 섞지 않는다.
const VERSION_PATTERN = /^(?:v|gen|mk) ?\d/;

const TOKEN_PATTERN =
  /(?<![a-z])(?:v|gen|mk) ?\d+(?![\d.])|\d+(?:\.\d+)?(?:ml|mah|in|cm|mm|oz|lbs?|kg|[lpfcg])(?![a-z])|\d+(?:\.\d+)?\+?|[a-z\u00df-\u024f]+|[가-힣]+|[ぁ-んァ-ヶー一-龠々]+/g;

/** 이름을 뜻이 붙은 조각으로 나눈다. */
export const tokenizeCatalogText = (value: unknown): CatalogToken[] => {
  const normalized = normalizeCatalogText(value);
  const text = applyAll(
    CJK_PATTERN.test(normalized)
      ? applyAll(normalized, TRANSLATIONS)
      : normalized,
    PHRASES
  ).replace(/(\d)["”]/g, '$1in ');

  return (text.match(TOKEN_PATTERN) ?? []).flatMap(part => {
    const measure = MEASURE_PATTERN.exec(part);

    if (measure) {
      return toMeasureToken(measure[1], measure[2]) ?? [];
    }

    if (VERSION_PATTERN.test(part)) {
      const version = part.replace(' ', '');

      return {
        text: version,
        raw: version,
        kind: CatalogTokenKind.Variant,
      };
    }

    if (/^\d/.test(part)) {
      const number = part.endsWith('+') ? part : String(Number(part));

      return {
        text: number,
        raw: number,
        kind: CatalogTokenKind.Number,
        value: number,
      };
    }

    return toWordToken(part);
  });
};

export const isCommonWord = (token: CatalogToken): boolean => {
  return COMMON_WORDS.has(token.text);
};

export const isSameNoun = (a: CatalogToken, b: CatalogToken): boolean => {
  return (
    (NOUN_SYNONYMS[a.text] ?? a.text) === (NOUN_SYNONYMS[b.text] ?? b.text)
  );
};

export const getNounGroup = (token: CatalogToken): string => {
  return NOUN_GROUPS[token.text] ?? token.text;
};

const GARMENT_GROUPS: ReadonlySet<string> = new Set(
  CATEGORY_GROUPS['clothing']
);

// 옷·신발의 종류(`Jacket`·`Pant`)인지.
export const isGarment = (token: CatalogToken): boolean => {
  return GARMENT_GROUPS.has(getNounGroup(token));
};

export const getCategoryNounGroups = (
  category: string
): readonly string[] | null => {
  return CATEGORY_GROUPS[category] ?? null;
};
