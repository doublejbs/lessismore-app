import GearFilter from '@/model/gear/GearFilter';
import { guessGearCategoryFromName } from '@/model/gear/custom/GearCategoryGuess';
import { splitGearName } from '@/model/gear/custom/GearNameSplit';
import {
  isCommonWord,
  toCompactText,
  tokenizeCatalogText,
} from '@/model/gear-import/CatalogText';
import CatalogTokenKind from '@/model/gear-import/CatalogTokenKind';
import { guessGearCategory } from '@/model/gear-import/GearImportCategory';

// 장비 이름에는 잘 쓰지 않고 묶음 이름에만 쓰는 말. 나머지는 이름용 표로 찾는다.
const KOREAN_GROUP_PATTERNS: readonly (readonly [GearFilter, RegExp])[] = [
  [GearFilter.SleepingBag, /취침|침구|수면|잠자리/],
  [GearFilter.Clothing, /의류|옷|착용|복장/],
  [GearFilter.Cooking, /취사|주방|조리|식기|요리|키친|쿠킹/],
  [GearFilter.Electronic, /전자|전기/],
  [GearFilter.Lantern, /조명/],
  [GearFilter.Furniture, /가구/],
  [GearFilter.Food, /식량|식품|음식|먹거리|먹을/],
];

const guessGroupCategory = (group: string): GearFilter => {
  const category = guessGearCategoryFromName(group);

  if (category !== GearFilter.Etc) {
    return category;
  }

  return (
    KOREAN_GROUP_PATTERNS.find(([, pattern]) => pattern.test(group))?.[0] ??
    guessGearCategory('', group, '')
  );
};

// 뒤의 말이 이기므로, 앞에 둔 `텐트`가 남으면 이름에는 종류를 나타내는 말이 없다.
const hasCategoryWord = (name: string): boolean => {
  return (
    guessGearCategoryFromName(name) !== GearFilter.Etc ||
    guessGearCategoryFromName(`tent / ${name}`) !== GearFilter.Tent
  );
};

const GROUP_WORD_PATTERN = new RegExp(
  `^(?:${KOREAN_GROUP_PATTERNS.map(([, { source }]) => source).join('|')})(?:용품|도구|기기|장비|제품|류)?$`
);
const WORD_SEPARATOR_PATTERN = /[ /,&+·]+/;

const TYPE_TOKEN_KINDS: readonly CatalogTokenKind[] = [
  CatalogTokenKind.Noun,
  CatalogTokenKind.Accessory,
  CatalogTokenKind.Filler,
];

// 제품 이름이 아니라 색·재질·메모로 적는 말.
const NOTE_PATTERN =
  /^(?:블랙|검정색?|화이트|흰색|그레이|회색|티타늄|알루미늄|카본|새것|공용|대여|빌림|미정|없음|필수|선택|구매 ?예정)$/;

const NOTE_TOKEN_KINDS: readonly CatalogTokenKind[] = [
  CatalogTokenKind.Color,
  CatalogTokenKind.Variant,
  CatalogTokenKind.Size,
  CatalogTokenKind.Filler,
];

/** `titanium`·`블랙`·`공용`처럼 앞말을 꾸미기만 하는 말인지. */
export const isGearNote = (text: string): boolean => {
  return (
    NOTE_PATTERN.test(text) ||
    tokenizeCatalogText(text).every(({ kind }) =>
      NOTE_TOKEN_KINDS.includes(kind)
    )
  );
};

// 재질·온도·색·크기를 적은 낱말. 이 말만 모인 조각은 장비가 아니라 설명이다.
const DESCRIPTION_WORD_PATTERN =
  /^(?:(?:구스|덕|오리털?|거위털?)?다운|구스|나일론|실나일론|폴리(?:에스터)?|고어텍스|메리노(?:울)?|울|면|플리스|스틸|스테인리스|플라스틱|합성|방수|발수|경량|초경량|자립식?|비자립식?|머미형?|사각형?|영상|영하|사이즈|남성용?|여성용?|빨강|빨간색|파랑|파란색|노랑|노란색|초록색?|녹색|카키색?|베이지색?|네이비|남색|갈색|브라운|레드|블루|그린|옐로우?|오렌지|주황색?|스몰|미디엄|라지|레귤러|롱|숏|down|goose|nylon|silnylon|sil|poly|polyester|dcf|gore-?tex|merino|wool|fleece|steel|stainless|plastic|synthetic|waterproof|ultralight|freestanding|ダウン|ナイロン|ウール|メリノ|チタン|アルミ|化繊|防水|軽量|黒|白|赤|青|緑|[smlx]{1,3}|[-+~]?\d+(?:[.,~/x×*-]\d+)*(?:도|℃|°[cf]?|度|인용?|人用?|l|리터|cm|mm|m|인치|fp|필|d|데니어)?)$/i;
const DESCRIPTION_END_PATTERN =
  /(?:포함|별도|있음|없음|제외|제거|가능|付き|なし)$/;

/** `다운`·`영하 10도`·`커버 포함`처럼 앞에 적은 장비를 설명하는 말인지. */
export const isGearDescription = (text: string): boolean => {
  const words = text.split(WORD_SEPARATOR_PATTERN).filter(Boolean);

  return (
    isGearNote(text) ||
    DESCRIPTION_END_PATTERN.test(text) ||
    words.every(word => DESCRIPTION_WORD_PATTERN.test(word) || isGearNote(word))
  );
};

/** 이름만 보고 장비인 줄 알 수 있는지 — 종류를 나타내는 말이나 아는 브랜드가 있다. */
export const isKnownGearName = (text: string): boolean => {
  return hasCategoryWord(text) || splitGearName(text).company !== '';
};

// 종류를 나타내는 말로 끝나는지. `체어원`은 `체어` 뒤에 말이 더 있어 종류가 아니다.
const endsWithCategoryWord = (word: string): boolean => {
  return Array.from(word).some((_, index) => {
    const end = word.slice(index);

    return hasCategoryWord(end) && !hasCategoryWord(end.slice(0, -1));
  });
};

/** 제품 이름이 아니라 종류만 적은 말인지 — `배낭`·`취사도구`·`Sleeping bag`. */
export const isGearTypeName = (text: string): boolean => {
  const name = text.toLowerCase();
  const words = name.split(WORD_SEPARATOR_PATTERN).filter(Boolean);

  if (words.length === 0 || toCompactText(name) === '') {
    return false;
  }

  const isKnownWords = tokenizeCatalogText(name).every(token => {
    return TYPE_TOKEN_KINDS.includes(token.kind) || isCommonWord(token);
  });

  return (
    (isKnownWords && hasCategoryWord(name)) ||
    words.every(word => {
      return (
        GROUP_WORD_PATTERN.test(word) ||
        // 영어 낱말은 위에서 통째로 보았다.
        (!/[a-z]/.test(word) && endsWithCategoryWord(word))
      );
    })
  );
};

/** 이름으로 카테고리를 짐작하고, 이름에 종류가 없으면 묶음 이름으로 짐작한다(GE-12). */
export const guessPastedGearCategory = (
  name: string,
  group: string
): GearFilter => {
  return group === '' || hasCategoryWord(name)
    ? guessGearCategoryFromName(name)
    : guessGroupCategory(group);
};
