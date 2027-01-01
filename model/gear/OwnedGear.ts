import Gear, { GearExtra } from './Gear';

interface GearChanges {
  readonly isAdded?: boolean;
  readonly bags?: string[];
  readonly createDate?: number;
  readonly extra?: GearExtra;
}

// Gear에 값을 바꾸는 함수를 두지 않으려고 새로 만든다.
const copyGear = (
  gear: Gear,
  {
    isAdded = gear.isAdded(),
    bags = gear.getBags(),
    createDate = gear.getCreateDate(),
    extra = gear.getExtra(),
  }: GearChanges
): Gear => {
  return new Gear(
    gear.getId(),
    gear.getName(),
    gear.getCompany(),
    gear.getWeight(),
    isAdded,
    gear.getIsCustom(),
    gear.getCategory(),
    gear.getUseless(),
    gear.getUsed(),
    bags,
    createDate,
    gear.getColor(),
    gear.getCompanyKorean(),
    gear.getNameKorean(),
    extra
  );
};

const toExtra = (
  { imageUrl: _imageUrl, ...extra }: GearExtra,
  myImageUrl: string | undefined
): GearExtra => {
  return { ...extra, ...(myImageUrl ? { imageUrl: myImageUrl } : {}) };
};

const hasSameBags = (left: readonly string[], right: readonly string[]) => {
  return (
    left.length === right.length && left.every(bagId => right.includes(bagId))
  );
};

/**
 * 카탈로그 장비에 창고 보유 여부와 담긴 배낭(GE-8), 본인 사진을 입힌다. `myGear`는 창고의 같은 장비이고, 없으면 null이다.
 *
 * 검색 결과 행도 창고와 같은 셀을 쓰므로 본인 사진을 이어받아 같은 장비가 화면마다 달라 보이지 않게 한다
 * (WH-1·SR-2, GD-13). 미보유 장비에는 사진과 배낭을 남기지 않는다(DataModel §1). 바뀐 것이 없으면 받은 장비를
 * 그대로 돌려준다.
 */
export const toOwnedGear = (gear: Gear, myGear: Gear | null): Gear => {
  const isAdded = myGear !== null;
  const imageUrl = myGear?.getImageUrl();
  // 옛 창고 문서에는 `bags`가 없을 수 있다.
  const bags = myGear?.getBags() ?? [];

  if (
    gear.isAdded() === isAdded &&
    gear.getImageUrl() === imageUrl &&
    hasSameBags(gear.getBags() ?? [], bags)
  ) {
    return gear;
  }

  return copyGear(gear, {
    isAdded,
    bags,
    extra: toExtra(gear.getExtra(), imageUrl),
  });
};

/** 창고에 새로 담을 장비. 담는 시각을 적는다. 한 목록에서 잇달아 담아도 창고의 최근 추가순이 담은 순서가 되게 한다. */
export const toGearAddedNow = (gear: Gear): Gear => {
  return copyGear(gear, { bags: [], createDate: Date.now() });
};

/** 배낭에 담은 뒤의 장비. */
export const toGearInBag = (gear: Gear, bagId: string): Gear => {
  const bags = gear.getBags() ?? [];

  return bags.includes(bagId)
    ? gear
    : copyGear(gear, { isAdded: true, bags: [...bags, bagId] });
};
