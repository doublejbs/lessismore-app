import GearFilter from '@/model/gear/GearFilter';
import { normalizeCatalogText } from '@/model/gear-import/CatalogText';
import JapaneseSearchTermKind from '@/model/search/JapaneseSearchTermKind';
import { JAPANESE_SEARCH_TERMS } from '@/model/search/JapaneseSearchTerms';

interface CategoryPattern {
  readonly category: GearFilter;
  readonly pattern: RegExp;
}

interface CategoryMatch {
  readonly category: GearFilter;
  readonly end: number;
  readonly length: number;
}

type CategoryWords = readonly (readonly [
  category: GearFilter,
  words: readonly string[],
])[];

// 종류를 나타내는 말만 둔다 — 모델 이름(`텐서`·`나노 퍼프`)은 넣지 않는다(GE-11).
// 영어는 낱말 단위로만 맞고 복수형(`s`·`es`)은 저절로 맞는다. 띄어쓰기는 있어도 없어도 된다.
const ENGLISH_WORDS: CategoryWords = [
  [
    GearFilter.Tent,
    [
      'tent',
      'tarp',
      'shelter',
      'bivy',
      'bivvy',
      'hammock',
      'zelt',
      'footprint',
      'ground sheet',
      'ground cloth',
      'groundsheet',
      'rain fly',
      'fly sheet',
      'vestibule',
      'tyvek',
      'stake',
      'tent peg',
      'peg',
      'guy line',
      'tent pole',
      'tarp pole',
    ],
  ],
  [
    GearFilter.SleepingBag,
    [
      'sleeping bag',
      'sleep sack',
      'quilt',
      'top quilt',
      'under quilt',
      'bag liner',
      'blanket',
    ],
  ],
  [
    GearFilter.Mat,
    ['pad', 'mat', 'mattress', 'sleeping pad', 'sleeping mat', 'pillow'],
  ],
  [
    GearFilter.Backpack,
    [
      'backpack',
      'rucksack',
      'pack',
      'daypack',
      'pack cover',
      'rain cover',
      'pack liner',
      'sling bag',
      'shoulder bag',
      'tote bag',
      'duffel',
      'duffel bag',
      'sacoche',
    ],
  ],
  [
    GearFilter.Clothing,
    [
      'jacket',
      'parka',
      'hoody',
      'hoodie',
      'fleece',
      'puffy',
      'vest',
      'shell',
      'hardshell',
      'softshell',
      'windbreaker',
      'raincoat',
      'poncho',
      'shirt',
      't-shirt',
      'tee',
      'pant',
      'trouser',
      'shorts',
      'tights',
      'legging',
      'skirt',
      'base layer',
      'mid layer',
      'underwear',
      'boxer',
      'sock',
      'glove',
      'mitt',
      'mitten',
      'hat',
      'cap',
      'beanie',
      'balaclava',
      'neck gaiter',
      'neck warmer',
      'shoe',
      'boot',
      'bootie',
      'sandal',
      'insole',
      'sunglasses',
    ],
  ],
  [GearFilter.Furniture, ['chair', 'stool', 'bench', 'table', 'cot']],
  [
    GearFilter.Lantern,
    [
      'lantern',
      'headlamp',
      'headlight',
      'head lamp',
      'head torch',
      'flashlight',
      'lamp',
      'led',
    ],
  ],
  [
    GearFilter.Cooking,
    [
      'stove',
      'burner',
      'torch',
      'burner sheet',
      'fireplace',
      'windscreen',
      'fuel',
      'gas canister',
      'pot',
      'pan',
      'kettle',
      'skillet',
      'dutch oven',
      'cook set',
      'cookware',
      'cup',
      'mug',
      'tumbler',
      'bowl',
      'plate',
      'spoon',
      'fork',
      'spork',
      'cutlery',
      'chopsticks',
      'cutting board',
      'dripper',
      'bottle',
      'bottle cap',
      'flask',
      'water bag',
      'water filter',
      'cooler',
      'cooler bag',
    ],
  ],
  [
    GearFilter.Electronic,
    [
      'battery',
      'batteries',
      'battery pack',
      'power bank',
      'charger',
      'cable',
      'camera',
      'headphone',
      'earphone',
      'earbud',
      'speaker',
      'radio',
      'gps',
      'smartwatch',
      'watch',
      'solar panel',
      'tripod',
    ],
  ],
  [
    GearFilter.Food,
    [
      'food',
      'snack',
      'meal',
      'coffee',
      'ramen',
      'noodle',
      'jerky',
      'energy bar',
      'energy gel',
    ],
  ],
  [
    GearFilter.Etc,
    [
      'pouch',
      'stuff sack',
      'dry bag',
      'dry sack',
      'food bag',
      'compression bag',
      'compression sack',
      'case',
      'organizer',
      'wallet',
      'gaiter',
      'trekking pole',
      'hiking pole',
      'walking pole',
      'trekking stick',
      'crampon',
      'microspike',
      'snowshoe',
      'ice axe',
      'towel',
      'tenugui',
      'trowel',
      'shovel',
      'hammer',
      'knife',
      'knives',
      'multitool',
      'multi tool',
      'umbrella',
      'rope',
      'carabiner',
      'helmet',
      'harness',
      'first aid kit',
      'repair kit',
      'toothbrush',
      'sunscreen',
      'hand warmer',
      'ice pack',
      'bear canister',
      'strap',
    ],
  ],
];

// 한국어는 붙여 쓰므로(`다운자켓`·`시에라컵`) 글자가 이어져 있어도 맞춘다. 다른 말의 일부로 자주
// 나오는 말만 앞뒤를 가른다. `팩`은 배낭·텐트 팩·핫팩에 두루 쓰여 혼자서는 보지 않는다.
const KOREAN_PATTERNS: readonly CategoryPattern[] = [
  {
    category: GearFilter.Tent,
    pattern:
      /텐트(?!마크)|타프|쉘터|셸터|리빙쉘|비비 ?[색쌕]|비비(?![가-힣])|해먹|(?:그라운드|플라이) ?시트|풋프린트|방수포|타이[벡백]|가이 ?라인|(?:텐트|단조|타프) ?팩|팩다운|(?<![가-힣])펙(?![가-힣])|폴대|(?:텐트|타프) ?폴/g,
  },
  {
    category: GearFilter.SleepingBag,
    pattern: /침낭|슬리핑 ?백|퀼트|담요|블랭킷/g,
  },
  {
    category: GearFilter.Mat,
    // `매트 블랙`은 색, `매트릭스`는 이름이다.
    pattern:
      /매트(?!릭스| ?(?:블랙|그레이|화이트))|매트리스|슬리핑 ?패드|자충|베[개게]|필로우|필로(?![가-힣])/g,
  },
  {
    category: GearFilter.Backpack,
    pattern:
      /배낭|백팩|가방|데이팩|(?:팩|레인) ?커버|팩 ?라이너|힙 ?[색쌕]|(?:힙|웨이스트) ?[백팩](?![가-힣])|(?:크로스|슬링|숄더|토트|더플|카고|보스턴) ?백(?![가-힣])|사코슈/g,
  },
  {
    category: GearFilter.Clothing,
    pattern:
      /자켓|재킷|쟈켓|패딩|우모[복바]|우모(?![가-힣])|(?<!알)파카|아노락|바람막이|윈드 ?브레이커|(?:윈드|하드|소프트|레인) ?[쉘셸]|후디(?!니)|후드(?![가-힣])|후드티|[플후]리스|조끼|(?<![가-힣])베스트(?![가-힣])|다운 ?베스트|셔츠|반팔|긴팔|바지|팬츠|쇼츠|레깅스|타이즈|스커트|치마|내복|내의|속옷|팬티|드로즈|(?:베이스|미드) ?레이어|우비|우의|비옷|판초|모자|(?<![가-힣])캡(?![가-힣])|볼캡|버킷햇|(?<![가-힣])햇(?![가-힣])|비니|버프|넥 ?(?:워머|게이터)|[바발]라클라바|머플러|목도리|장갑|글러브|양말|삭스|신발|등산화|트레킹화|러닝화|운동화|슈즈|부츠|부티(?!크)|샌들|슬리퍼|인솔|깔창|선글라스|고글|토시/g,
  },
  {
    category: GearFilter.Furniture,
    pattern: /체어|의자|스툴|벤치(?!레이)|테이블|야전 ?침대/g,
  },
  {
    category: GearFilter.Lantern,
    pattern:
      /[랜렌]턴|(?:헤드)?램프|헤드 ?라이트|손전등|플래시 ?라이트|후레쉬|조명/g,
  },
  {
    category: GearFilter.Cooking,
    pattern:
      /스토브|버너|토치|코펠|쿠커|냄비|[프후]라이팬|주전자|케틀|(?:티|커피) ?포트|그리들|컵|머그|텀블러|보울|그릇|접시|식기|수저|숟가락|젓가락|스푼|포크(?![가-힣])|스포크|커트러리|국자|집게|도마|드리퍼|물통|수통|물병|보틀|보온병|플라스크|수낭|워터 ?(?:백|캐리)|정수기|정수 ?필터|가스(?!켓)|연료|윈드 ?스크린|화로|쿨러|아이스박스|라이터/g,
  },
  {
    category: GearFilter.Electronic,
    pattern:
      /배터리|파워 ?뱅크|충전기|케이블|카메라|삼각대|스피커|라디오|이어폰|헤드폰|드론|선풍기|서큘레이터|스마트 ?워치|시계|태양광|무전기|스마트폰|휴대폰|핸드폰/g,
  },
  {
    category: GearFilter.Food,
    pattern:
      /라면|식량|간식|행동식|비화식|동결 ?건조|에너지 ?[바젤](?![가-힣])|커피|누룽지|육포|햇반|즉석밥|음식|식품/g,
  },
  {
    category: GearFilter.Etc,
    pattern:
      /파우치|주머니|스터프 ?[색쌕백]|드라이 ?[백색쌕]|디[팩백색](?![가-힣])|압축 ?[색쌕백]|패킹 ?큐브|케이스|스패츠|게이터|(?<!플라)스틱|(?:트[레래]킹|등산) ?폴|아이젠|체인젠|스노우? ?슈(?!즈)|설피|피켈|수건|타[월올]|핫팩|아이스 ?팩|손난로|(?<![가-힣])삽(?![가-힣])|모종삽|망치|해머|(?<![가-힣])칼(?![가-힣])|나이프|멀티 ?툴|우산|양산|구급|상비약|휴지|티슈|칫솔|치약|선크림|모기|기피제|카라비너|(?<!글)로프|파라코드|헬멧|하네스|나침반|지갑|호루라기|(?<!독)수리|리페어|스트랩/g,
  },
];

// 종류 표(SR-14)에 없는 일본어. 나머지는 그 표의 영문을 위 영어 표로 읽어 카테고리를 정한다.
const EXTRA_JAPANESE_WORDS: CategoryWords = [
  [GearFilter.Tent, ['ハンモック', 'フライシート']],
  [
    GearFilter.Electronic,
    ['バッテリー', '充電器', 'ケーブル', 'カメラ', 'イヤホン', '電池', '時計'],
  ],
  [GearFilter.Cooking, ['ガス', '燃料', 'ライター', '箸', '食器']],
  [
    GearFilter.Food,
    ['食料', '食糧', '行動食', '非常食', 'ラーメン', 'コーヒー'],
  ],
  [GearFilter.Etc, ['ケース', 'カイロ', '歯ブラシ', '日焼け止め', '熊鈴']],
];

// 다른 말의 일부로 자주 나오는 말(`スポット`의 `ポット`, `アイス`의 `イス`)은 낱말로 떨어져 있을 때만 본다.
const JAPANESE_WHOLE_WORDS: ReadonlySet<string> = new Set([
  'イス',
  'ガス',
  'コット',
  'ポット',
  'マグ',
]);

const toEnglishPattern = (words: readonly string[]): RegExp => {
  // 긴 말을 먼저 두어 `pack cover`가 `pack`으로 끝나지 않게 한다.
  const source = [...words]
    .sort((a, b) => b.length - a.length)
    .map(word => word.replace(/ /g, '[ -]?'))
    .join('|');

  return new RegExp(`(?<![a-z])(?:${source})(?:e?s)?(?![a-z])`, 'g');
};

const toJapanesePattern = (word: string): RegExp => {
  return JAPANESE_WHOLE_WORDS.has(word)
    ? new RegExp(`(?<![ァ-ヺー])${word}(?![ァ-ヺー])`, 'g')
    : new RegExp(word, 'g');
};

const ENGLISH_PATTERNS: readonly CategoryPattern[] = ENGLISH_WORDS.map(
  ([category, words]) => ({ category, pattern: toEnglishPattern(words) })
);

// 가장 뒤에서 끝나는 말이 이긴다. 같은 자리에서 끝나면 긴 말(`백팩`·`battery pack`)이 이긴다.
const findLastCategory = (
  text: string,
  patterns: readonly CategoryPattern[]
): GearFilter | null => {
  let last: CategoryMatch | null = null;

  for (const { category, pattern } of patterns) {
    for (const match of text.matchAll(pattern)) {
      const length = match[0].length;
      const end = match.index + length;

      if (
        !last ||
        end > last.end ||
        (end === last.end && length > last.length)
      ) {
        last = { category, end, length };
      }
    }
  }

  return last?.category ?? null;
};

const JAPANESE_PATTERNS: readonly CategoryPattern[] = [
  ...JAPANESE_SEARCH_TERMS.flatMap(({ japanese, english, kind }) => {
    const category =
      kind === JapaneseSearchTermKind.Name
        ? findLastCategory(english, ENGLISH_PATTERNS)
        : null;

    return category ? [{ category, pattern: toJapanesePattern(japanese) }] : [];
  }),
  ...EXTRA_JAPANESE_WORDS.flatMap(([category, words]) =>
    words.map(word => ({ category, pattern: toJapanesePattern(word) }))
  ),
];

const PATTERNS: readonly CategoryPattern[] = [
  ...ENGLISH_PATTERNS,
  ...KOREAN_PATTERNS,
  ...JAPANESE_PATTERNS,
];

/** 제품명에 든 종류 낱말로 카테고리를 짐작한다. 짐작할 말이 없으면 `기타`다(GE-11). */
export const guessGearCategoryFromName = (name: string): GearFilter => {
  return (
    findLastCategory(normalizeCatalogText(name), PATTERNS) ?? GearFilter.Etc
  );
};
