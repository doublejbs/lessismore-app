import OfficialRegion from '../model/gear/OfficialRegion';

/**
 * 브랜드별 공식 사이트 표(GD-5b).
 *
 * 2026-12-31에 열리는 것을 확인한 주소만 넣는다. 키는 브랜드 슬러그(`company`)를 소문자 영숫자만
 * 남긴 값이다. `productHosts`는 공식 제품 사이트의 호스트와 나라이며 하위 도메인도 포함한다.
 */
export interface OfficialBrand {
  home: Readonly<Partial<Record<OfficialRegion, string>>>;
  productHosts: Readonly<Record<string, OfficialRegion>>;
}

// 같은 브랜드의 다른 슬러그 표기 → 표의 키.
export const OFFICIAL_BRAND_ALIASES: Readonly<Record<string, string>> = {
  westenmountaineering: 'westernmountaineering',
  hyperlitemountaingear: 'hmg',
  durston: 'durstongear',
};

// 브랜드가 직접 운영하지 않는 판매 대행사 스토어. 링크는 쓰되 `공식몰`이라 부르지 않는다.
export const DISTRIBUTOR_HOSTS: readonly string[] = [
  'isuka-kistore.shop-pro.jp',
  'iwatani-primus.jp',
];

export const OFFICIAL_BRANDS: Readonly<Record<string, OfficialBrand>> = {
  arcteryx: {
    home: {
      [OfficialRegion.Us]: 'https://arcteryx.com/us/en',
      [OfficialRegion.Jp]: 'https://arcteryx.jp/',
    },
    productHosts: {
      'arcteryx.com': OfficialRegion.Us,
      'arcteryx.jp': OfficialRegion.Jp,
    },
  },
  veilance: {
    home: {
      [OfficialRegion.Us]: 'https://arcteryx.com/us/en/c/veilance',
      [OfficialRegion.Jp]: 'https://arcteryx.jp/',
    },
    productHosts: {},
  },
  montbell: {
    home: {
      [OfficialRegion.Jp]: 'https://www.montbell.jp/',
      [OfficialRegion.Hq]: 'https://www.montbell.jp/',
    },
    productHosts: {
      'webshop.montbell.jp': OfficialRegion.Jp,
    },
  },
  blackdiamond: {
    home: {
      [OfficialRegion.Us]: 'https://blackdiamondequipment.com/',
    },
    productHosts: {
      'blackdiamondequipment.com': OfficialRegion.Us,
    },
  },
  snowpeak: {
    home: {
      [OfficialRegion.Us]: 'https://www.snowpeak.com/',
      [OfficialRegion.Jp]: 'https://www.snowpeak.co.jp/',
    },
    productHosts: {
      'snowpeak.com': OfficialRegion.Us,
      'snowpeak.co.jp': OfficialRegion.Jp,
    },
  },
  fjallraven: {
    home: {
      [OfficialRegion.Us]: 'https://www.fjallraven.com/us/en-us/',
      [OfficialRegion.Jp]: 'https://www.fjallraven.jp/',
    },
    productHosts: {
      'fjallraven.com': OfficialRegion.Hq,
      'fjallraven.jp': OfficialRegion.Jp,
    },
  },
  scarpa: {
    home: {
      [OfficialRegion.Us]: 'https://us.scarpa.com/',
      [OfficialRegion.Hq]: 'https://scarpa.com/',
    },
    productHosts: {
      'us.scarpa.com': OfficialRegion.Us,
      'scarpa.com': OfficialRegion.Hq,
    },
  },
  cotopaxi: {
    home: {
      [OfficialRegion.Us]: 'https://www.cotopaxi.com/',
      [OfficialRegion.Jp]: 'https://cotopaxi.jp/',
    },
    productHosts: {
      'cotopaxi.com': OfficialRegion.Us,
      'cotopaxi.jp': OfficialRegion.Jp,
    },
  },
  helinox: {
    home: {
      [OfficialRegion.Us]: 'https://helinox.com/',
      [OfficialRegion.Jp]: 'https://helinox.co.jp/',
    },
    productHosts: {
      'helinox.com': OfficialRegion.Us,
      'helinox.co.jp': OfficialRegion.Jp,
      'helinox.co.kr': OfficialRegion.Hq,
    },
  },
  sierradesigns: {
    home: {
      [OfficialRegion.Us]: 'https://sierradesigns.com/',
    },
    productHosts: {
      'sierradesigns.com': OfficialRegion.Us,
    },
  },
  rab: {
    home: {
      [OfficialRegion.Us]: 'https://rab.equipment/us/',
    },
    productHosts: {
      'rab.equipment': OfficialRegion.Hq,
    },
  },
  patagonia: {
    home: {
      [OfficialRegion.Us]: 'https://www.patagonia.com/home/',
      [OfficialRegion.Jp]: 'https://www.patagonia.jp/home/',
    },
    productHosts: {
      'patagonia.com': OfficialRegion.Us,
      'patagonia.jp': OfficialRegion.Jp,
    },
  },
  seatosummit: {
    home: {
      [OfficialRegion.Us]: 'https://seatosummit.com/',
    },
    productHosts: {
      'seatosummit.com': OfficialRegion.Hq,
    },
  },
  exped: {
    home: {
      [OfficialRegion.Us]: 'https://www.expedusa.com/',
      [OfficialRegion.Hq]: 'https://www.exped.com/',
    },
    productHosts: {
      'expedusa.com': OfficialRegion.Us,
      'exped.com': OfficialRegion.Hq,
    },
  },
  madrock: {
    home: {
      [OfficialRegion.Us]: 'https://madrock.com/',
    },
    productHosts: {
      'madrock.com': OfficialRegion.Us,
    },
  },
  msr: {
    home: {
      [OfficialRegion.Us]: 'https://cascadedesigns.com/',
      [OfficialRegion.Jp]: 'https://e-mot.co.jp/msr/',
    },
    productHosts: {
      'cascadedesigns.com': OfficialRegion.Us,
    },
  },
  thermarest: {
    home: {
      [OfficialRegion.Us]: 'https://cascadedesigns.com/',
    },
    productHosts: {
      'cascadedesigns.com': OfficialRegion.Us,
    },
  },
  bigagnes: {
    home: {
      [OfficialRegion.Us]: 'https://www.bigagnes.com/',
    },
    productHosts: {
      'bigagnes.com': OfficialRegion.Us,
    },
  },
  ciele: {
    home: {
      [OfficialRegion.Us]: 'https://cieleathletics.com/',
    },
    productHosts: {
      'cieleathletics.com': OfficialRegion.Hq,
    },
  },
  hmg: {
    home: {
      [OfficialRegion.Us]: 'https://hyperlitemountaingear.com/',
    },
    productHosts: {
      'hyperlitemountaingear.com': OfficialRegion.Us,
    },
  },
  gsioutdoors: {
    home: {
      [OfficialRegion.Us]: 'https://gsioutdoors.com/',
    },
    productHosts: {
      'gsioutdoors.com': OfficialRegion.Us,
    },
  },
  palante: {
    home: {
      [OfficialRegion.Us]: 'https://palantepacks.com/',
    },
    productHosts: {
      'palantepacks.com': OfficialRegion.Us,
    },
  },
  karma8a: {
    home: {
      [OfficialRegion.Us]: 'https://karma8a.com/',
    },
    productHosts: {
      'karma8a.com': OfficialRegion.Hq,
    },
  },
  sungod: {
    home: {
      [OfficialRegion.Us]: 'https://www.sungod.co/',
    },
    productHosts: {
      'sungod.co': OfficialRegion.Hq,
    },
  },
  vango: {
    home: {
      [OfficialRegion.Hq]: 'https://www.vango.co.uk/',
    },
    productHosts: {
      'vango.co.uk': OfficialRegion.Hq,
    },
  },
  '7mesh': {
    home: {
      [OfficialRegion.Us]: 'https://7mesh.com/',
    },
    productHosts: {
      '7mesh.com': OfficialRegion.Hq,
    },
  },
  trangia: {
    home: {
      [OfficialRegion.Hq]: 'https://trangia.se/en/',
    },
    productHosts: {
      'trangia.se': OfficialRegion.Hq,
    },
  },
  hilleberg: {
    home: {
      [OfficialRegion.Hq]: 'https://hilleberg.com/eng/',
    },
    productHosts: {
      'hilleberg.com': OfficialRegion.Hq,
    },
  },
  mysteryranch: {
    home: {
      [OfficialRegion.Us]: 'https://www.mysteryranch.com/',
    },
    productHosts: {
      'mysteryranch.com': OfficialRegion.Us,
    },
  },
  nalgene: {
    home: {
      [OfficialRegion.Us]: 'https://nalgene.com/',
    },
    productHosts: {
      'nalgene.com': OfficialRegion.Us,
    },
  },
  naturehike: {
    home: {
      [OfficialRegion.Hq]: 'https://www.naturehike.com/',
    },
    productHosts: {
      'naturehike.com': OfficialRegion.Hq,
    },
  },
  valandre: {
    home: {
      [OfficialRegion.Hq]: 'https://www.valandre.com/',
    },
    productHosts: {
      'valandre.com': OfficialRegion.Hq,
    },
  },
  altra: {
    home: {
      [OfficialRegion.Us]: 'https://www.altrarunning.com/en-us',
    },
    productHosts: {
      'altrarunning.com': OfficialRegion.Us,
    },
  },
  newbalance: {
    home: {
      [OfficialRegion.Us]: 'https://www.newbalance.com/',
    },
    productHosts: {
      'newbalance.com': OfficialRegion.Us,
    },
  },
  hestra: {
    home: {
      [OfficialRegion.Hq]: 'https://www.hestragloves.com/',
    },
    productHosts: {
      'hestragloves.com': OfficialRegion.Hq,
    },
  },
  mountainhardwear: {
    home: {
      [OfficialRegion.Us]: 'https://www.mountainhardwear.com/',
      [OfficialRegion.Jp]: 'https://www.mountainhardwear.jp/',
    },
    productHosts: {
      'mountainhardwear.com': OfficialRegion.Us,
      'mountainhardwear.jp': OfficialRegion.Jp,
    },
  },
  salomon: {
    home: {
      [OfficialRegion.Us]: 'https://www.salomon.com/en-us',
      [OfficialRegion.Jp]: 'https://salomon.jp/',
    },
    productHosts: {
      'salomon.com': OfficialRegion.Hq,
      'salomon.jp': OfficialRegion.Jp,
    },
  },
  ula: {
    home: {
      [OfficialRegion.Us]: 'https://www.ula-equipment.com/',
    },
    productHosts: {
      'ula-equipment.com': OfficialRegion.Us,
    },
  },
  deuter: {
    home: {
      [OfficialRegion.Us]: 'https://www.deuter.com/us-en',
    },
    productHosts: {
      'deuter.com': OfficialRegion.Hq,
    },
  },
  leki: {
    home: {
      [OfficialRegion.Us]: 'https://lekiusa.com/',
      [OfficialRegion.Hq]: 'https://www.leki.com/',
    },
    productHosts: {
      'lekiusa.com': OfficialRegion.Us,
      'leki.com': OfficialRegion.Hq,
    },
  },
  jetboil: {
    home: {
      [OfficialRegion.Us]: 'https://www.jetboil.com/',
    },
    productHosts: {
      'jetboil.com': OfficialRegion.Us,
    },
  },
  lowa: {
    home: {
      [OfficialRegion.Us]: 'https://us.lowa.com/',
    },
    productHosts: {
      'us.lowa.com': OfficialRegion.Us,
      'lowa.com': OfficialRegion.Hq,
    },
  },
  uniflame: {
    home: {
      [OfficialRegion.Jp]: 'https://www.uniflame.co.jp/',
      [OfficialRegion.Hq]: 'https://www.uniflame.co.jp/',
    },
    productHosts: {
      'uniflame.co.jp': OfficialRegion.Jp,
    },
  },
  soto: {
    home: {
      [OfficialRegion.Us]: 'https://sotooutdoors.com/',
      [OfficialRegion.Jp]: 'https://soto.shinfuji.co.jp/',
    },
    productHosts: {
      'sotooutdoors.com': OfficialRegion.Us,
      'soto.shinfuji.co.jp': OfficialRegion.Jp,
    },
  },
  yamatomichi: {
    home: {
      [OfficialRegion.Jp]: 'https://www.yamatomichi.com/',
      [OfficialRegion.Hq]: 'https://www.yamatomichi.com/',
    },
    productHosts: {
      'yamatomichi.com': OfficialRegion.Hq,
    },
  },
  evernew: {
    home: {
      [OfficialRegion.Jp]: 'https://www.evernew.co.jp/',
      [OfficialRegion.Hq]: 'https://www.evernew.co.jp/',
    },
    productHosts: {
      'evernew-global.com': OfficialRegion.Hq,
      'evernew.co.jp': OfficialRegion.Jp,
    },
  },
  paagoworks: {
    home: {
      [OfficialRegion.Jp]: 'https://www.paagoworks.com/',
      [OfficialRegion.Hq]: 'https://www.paagoworks.com/',
    },
    productHosts: {
      'paagoworks.com': OfficialRegion.Hq,
    },
  },
  tarptent: {
    home: {
      [OfficialRegion.Us]: 'https://www.tarptent.com/',
    },
    productHosts: {
      'tarptent.com': OfficialRegion.Us,
    },
  },
  liteway: {
    home: {
      [OfficialRegion.Hq]: 'https://liteway.equipment/',
    },
    productHosts: {
      'liteway.equipment': OfficialRegion.Hq,
    },
  },
  durstongear: {
    home: {
      [OfficialRegion.Us]: 'https://durstongear.com/',
    },
    productHosts: {
      'durstongear.com': OfficialRegion.Hq,
    },
  },
  gossamergear: {
    home: {
      [OfficialRegion.Us]: 'https://www.gossamergear.com/',
    },
    productHosts: {
      'gossamergear.com': OfficialRegion.Us,
    },
  },
  westernmountaineering: {
    home: {
      [OfficialRegion.Us]: 'https://www.westernmountaineering.com/',
    },
    productHosts: {
      'westernmountaineering.com': OfficialRegion.Us,
    },
  },
  zpacks: {
    home: {
      [OfficialRegion.Us]: 'https://zpacks.com/',
    },
    productHosts: {
      'zpacks.com': OfficialRegion.Us,
    },
  },
  nemo: {
    home: {
      [OfficialRegion.Us]: 'https://www.nemoequipment.com/',
    },
    productHosts: {
      'nemoequipment.com': OfficialRegion.Us,
    },
  },
  kelty: {
    home: {
      [OfficialRegion.Us]: 'https://kelty.com/',
    },
    productHosts: {
      'kelty.com': OfficialRegion.Us,
    },
  },
  featheredfriends: {
    home: {
      [OfficialRegion.Us]: 'https://featheredfriends.com/',
    },
    productHosts: {
      'featheredfriends.com': OfficialRegion.Us,
    },
  },
  mammut: {
    home: {
      [OfficialRegion.Us]: 'https://www.mammut.com/us/en',
      [OfficialRegion.Jp]: 'https://www.mammut.jp/',
    },
    productHosts: {
      'mammut.com': OfficialRegion.Hq,
      'mammut.jp': OfficialRegion.Jp,
    },
  },
  primus: {
    home: {
      [OfficialRegion.Us]: 'https://primusequipment.com/',
      [OfficialRegion.Hq]: 'https://primusequipment.com/',
    },
    productHosts: {
      'primusequipment.com': OfficialRegion.Hq,
      'iwatani-primus.jp': OfficialRegion.Jp,
    },
  },
  nitecore: {
    home: {
      [OfficialRegion.Hq]: 'https://www.nitecore.com/',
    },
    productHosts: {
      'nitecore.com': OfficialRegion.Hq,
    },
  },
  flextail: {
    home: {
      [OfficialRegion.Hq]: 'https://www.flextail.com/',
    },
    productHosts: {
      'flextail.com': OfficialRegion.Hq,
    },
  },
  isuka: {
    home: {},
    productHosts: {
      'isuka-kistore.shop-pro.jp': OfficialRegion.Jp,
    },
  },
  nanga: {
    home: {
      [OfficialRegion.Jp]: 'https://nanga.jp/',
      [OfficialRegion.Hq]: 'https://nanga.jp/',
    },
    productHosts: {
      'nanga.jp': OfficialRegion.Jp,
    },
  },
  araitent: {
    home: {
      [OfficialRegion.Jp]: 'https://arai-tent.co.jp/',
      [OfficialRegion.Hq]: 'https://arai-tent.co.jp/',
    },
    productHosts: {
      'arai-tent.co.jp': OfficialRegion.Jp,
    },
  },
  finetrack: {
    home: {
      [OfficialRegion.Jp]: 'https://www.finetrack.com/',
      [OfficialRegion.Hq]: 'https://www.finetrack.com/',
    },
    productHosts: {
      'finetrack.com': OfficialRegion.Jp,
    },
  },
  '3fulgear': {
    home: {},
    productHosts: {
      '3fulgear.com': OfficialRegion.Hq,
    },
  },
  samaya: {
    home: {},
    productHosts: {
      'samaya-equipment.com': OfficialRegion.Hq,
    },
  },
  cumulus: {
    home: {},
    productHosts: {
      'cumulus.equipment': OfficialRegion.Hq,
    },
  },
  bonfus: {
    home: {},
    productHosts: {
      'bonfus.com': OfficialRegion.Hq,
    },
  },
  thule: {
    home: {},
    productHosts: {
      'thule.com': OfficialRegion.Hq,
    },
  },
  klattermusen: {
    home: {},
    productHosts: {
      'klattermusen.com': OfficialRegion.Hq,
    },
  },
  granitegear: {
    home: {},
    productHosts: {
      'granitegear.com': OfficialRegion.Hq,
    },
  },
  katabaticgear: {
    home: {},
    productHosts: {
      'katabaticgear.com': OfficialRegion.Hq,
    },
  },
  kolonsport: {
    home: {},
    productHosts: {
      'kolonsport.com': OfficialRegion.Hq,
    },
  },
  cayl: {
    home: {},
    productHosts: {
      'cayl.co.kr': OfficialRegion.Hq,
    },
  },
  featherdown: {
    home: {},
    productHosts: {
      'featherdown.co.kr': OfficialRegion.Hq,
    },
  },
  backcountry: {
    home: {},
    productHosts: {
      'backcountry.co.kr': OfficialRegion.Hq,
    },
  },
  kovea: {
    home: {},
    productHosts: {
      'kovea.co.kr': OfficialRegion.Hq,
    },
  },
  zerogram: {
    home: {},
    productHosts: {
      'zerogram.co.kr': OfficialRegion.Hq,
    },
  },
  mysterywall: {
    home: {},
    productHosts: {
      'mysterywall.com': OfficialRegion.Hq,
    },
  },
  amgtitanium: {
    home: {},
    productHosts: {
      'amg-titanium.co.kr': OfficialRegion.Hq,
    },
  },
  ccolore: {
    home: {},
    productHosts: {
      'ccolore.com': OfficialRegion.Hq,
    },
  },
  gorpville: {
    home: {},
    productHosts: {
      'gorpville.com': OfficialRegion.Hq,
    },
  },
  oel: {
    home: {},
    productHosts: {
      'oel.co.kr': OfficialRegion.Hq,
    },
  },
  cornertrip: {
    home: {},
    productHosts: {
      'cornertrip.co.kr': OfficialRegion.Hq,
    },
  },
  burningkan: {
    home: {},
    productHosts: {
      'burningkan.com': OfficialRegion.Hq,
    },
  },
  veracamp: {
    home: {},
    productHosts: {
      'veracamp.com': OfficialRegion.Hq,
    },
  },
  gregory: {
    home: {},
    productHosts: {
      'gregory.jp': OfficialRegion.Jp,
    },
  },
  warbonnet: {
    home: {
      [OfficialRegion.Us]: 'https://www.warbonnetoutdoors.com/',
    },
    productHosts: {
      'warbonnetoutdoors.com': OfficialRegion.Us,
    },
  },
  mountainlaureldesigns: {
    home: {
      [OfficialRegion.Us]: 'https://mountainlaureldesigns.com/',
    },
    productHosts: {
      'mountainlaureldesigns.com': OfficialRegion.Us,
    },
  },
  superiorwildernessdesigns: {
    home: {
      [OfficialRegion.Us]: 'https://www.swdbackpacks.com/',
    },
    productHosts: {
      'swdbackpacks.com': OfficialRegion.Us,
    },
  },
  liteaf: {
    home: {
      [OfficialRegion.Us]: 'https://liteaf.com/',
    },
    productHosts: {
      'liteaf.com': OfficialRegion.Us,
    },
  },
  redpawpacks: {
    home: {
      [OfficialRegion.Us]: 'https://redpawpacks.com/',
    },
    productHosts: {
      'redpawpacks.com': OfficialRegion.Us,
    },
  },
  seekoutside: {
    home: {
      [OfficialRegion.Us]: 'https://seekoutside.com/',
    },
    productHosts: {
      'seekoutside.com': OfficialRegion.Us,
    },
  },
  ugqoutdoor: {
    home: {
      [OfficialRegion.Us]: 'https://ugqoutdoor.com/',
    },
    productHosts: {
      'ugqoutdoor.com': OfficialRegion.Us,
    },
  },
  thetentlab: {
    home: {
      [OfficialRegion.Us]: 'https://www.thetentlab.com/',
    },
    productHosts: {
      'thetentlab.com': OfficialRegion.Us,
    },
  },
  enlightenedequipment: {
    home: {
      [OfficialRegion.Us]: 'https://enlightenedequipment.com/',
    },
    productHosts: {
      'enlightenedequipment.com': OfficialRegion.Us,
    },
  },
  ursack: {
    home: {
      [OfficialRegion.Us]: 'https://ursack.com/',
    },
    productHosts: {
      'ursack.com': OfficialRegion.Us,
    },
  },
  froggtoggs: {
    home: {
      [OfficialRegion.Us]: 'https://www.froggtoggs.com/',
    },
    productHosts: {
      'froggtoggs.com': OfficialRegion.Us,
    },
  },
  marmot: {
    home: {
      [OfficialRegion.Us]: 'https://www.marmot.com/',
    },
    productHosts: {
      'marmot.com': OfficialRegion.Us,
    },
  },
  reicoop: {
    home: {
      [OfficialRegion.Us]: 'https://www.rei.com/',
    },
    productHosts: {
      'rei.com': OfficialRegion.Us,
    },
  },
  sixmoondesigns: {
    home: {
      [OfficialRegion.Us]: 'https://www.sixmoondesigns.com/',
    },
    productHosts: {
      'sixmoondesigns.com': OfficialRegion.Us,
    },
  },
  lightheartgear: {
    home: {
      [OfficialRegion.Us]: 'https://lightheartgear.com/',
    },
    productHosts: {
      'lightheartgear.com': OfficialRegion.Us,
    },
  },
  slingfin: {
    home: {
      [OfficialRegion.Us]: 'https://www.slingfin.com/',
    },
    productHosts: {
      'slingfin.com': OfficialRegion.Us,
    },
  },
  yamamountaingear: {
    home: {
      [OfficialRegion.Us]: 'https://yamamountaingear.com/',
    },
    productHosts: {
      'yamamountaingear.com': OfficialRegion.Us,
    },
  },
  outdoorvitals: {
    home: {
      [OfficialRegion.Us]: 'https://outdoorvitals.com/',
    },
    productHosts: {
      'outdoorvitals.com': OfficialRegion.Us,
    },
  },
  vargo: {
    home: {
      [OfficialRegion.Us]: 'https://vargooutdoors.com/',
    },
    productHosts: {
      'vargooutdoors.com': OfficialRegion.Us,
    },
  },
  zenbivy: {
    home: {
      [OfficialRegion.Us]: 'https://zenbivy.com/',
    },
    productHosts: {
      'zenbivy.com': OfficialRegion.Us,
    },
  },
};
