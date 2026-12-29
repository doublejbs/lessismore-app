import GearFilter from '@/model/gear/GearFilter';

type CategoryRule = readonly [GearFilter, RegExp];

/**
 * 이름·설명용 키워드. **위에서부터 처음 맞는 규칙이 이긴다** — 겹치는 말은 순서로 가른다
 * (`Battery pack`은 배낭보다 전자기기, `Tent poles`는 스틱보다 텐트, `Down quilt`는 의류보다 침낭).
 * 영어는 단어 경계로, 일본어는 띄어쓰기가 없어 부분 문자열로 찾는다.
 * 기타(etc)도 규칙으로 둔다 — `Trowel`처럼 기타가 맞는 이름이 카테고리명으로 넘어가 틀리지 않게.
 */
const ITEM_RULES: readonly CategoryRule[] = [
  [
    GearFilter.SleepingBag,
    /\b(sleeping bags?|sleep sack|quilts?|(top|under)quilts?|(sleeping )?bag liners?|sleeping liner)\b|シュラフ|寝袋|スリーピングバッグ|キルト/,
  ],
  [
    GearFilter.Lantern,
    /\b(head ?lamps?|head ?lights?|head ?torch|lanterns?|flash ?lights?|torch)\b|ヘッドランプ|ヘッドライト|ヘッドトーチ|ヘッデン|ランタン|懐中電灯/,
  ],
  [
    GearFilter.Electronic,
    /\b(batter(y|ies)|power ?(bank|core)s?|\d+ ?mah|charg(er|ers|ing)|usb|otg|micro ?sd|sd cards?|cables?|adapters?|(wall|power) plugs?|phones?|smart ?phones?|iphones?|ipads?|ipods?|kindle|e-?reader|tablet|cameras?|dslr|gopro|lens cloth|tripods?|head ?phones?|ear ?(phones?|buds?|pods?)|air ?pods|mp3|gps|in ?reach|garmin|plb|satellite|watch(es)?(?! cap)|radio|solar panel|electronics?)\b|モバイルバッテリー|バッテリー|充電|ケーブル|スマホ|スマートフォン|携帯電話|カメラ|イヤホン|イヤフォン|腕時計|時計|電池|ラジオ|gps/,
  ],
  [
    GearFilter.Tent,
    /\b(tents?|tarps?|tarptent|shelters?|biv(y|vy|ies|ouac)|hammocks?|fly ?sheet|rain ?fly|stakes?|tent pegs?|pegs?|ground ?hogs?|guy ?(lines?|outs?)|ridge ?line|ground ?(sheets?|cloths?)|foot ?prints?|poly ?cr(y)?o|tyvek|(bug|mosquito) net(ting)?|vestibule)\b|テント|ツェルト|タープ|ビビィ|ハンモック|フライシート|ペグ|ガイライン|張り綱|グラウ?ンドシート|フットプリント/,
  ],
  [
    GearFilter.Etc,
    /\b((trekking|hiking|walking|trail) (poles?|sticks?)|poles|bear spray|trowel|potty|dig (dig )?tool|the deuce|first ?aid|med(ical)? ?kit|fak|medicines?|medications?|ibuprofen|pills?|blister|leuko ?tape|bandages?|band ?aids?|tooth ?(brush|paste)|tooth ?(powder|tabs)|floss|toilet(ries| paper)?|tp|wipes|bidet|sanitizer|soap|sun ?(screen|block)|lip ?balm|chap ?stick|deodorant|(bug|insect) (spray|repellent)|repellent|deet|picaridin|towels?|pack ?towl|(pocket )?kni(fe|ves)|multi ?-?tool|leatherman|scissors|tweezers|compass|maps?|guide ?book|wallet|cash|passport|credit cards?|id|keys?|repair|duct tape|tenacious tape|sewing|needle|patch(es)?|whistle|umbrella|journal|notebook|pens?|pencil|contact (case|solution|lens(es)?)|contacts|eye ?glasses|eye drops?|ear ?plugs?|micro ?spikes?|crampons?|ice ?axe|helmet|paracord|rope|carabiners?|trash bags?|garbage bags?|zip ?locs?|hand warmers?)\b|トレッキングポール|ストック|熊鈴|熊(よけ)?スプレー|携帯トイレ|トイレットペーパー|スコップ|ファーストエイド|エマージェンシー|救急|常備薬|薬|絆創膏|歯ブラシ|歯磨き|日焼け止め|虫(除|よ)け|ウェットティッシュ|ティッシュ|タオル|手ぬぐい|ナイフ|マルチツール|コンパス|地図|財布|現金|保険証|リペア|補修|ホイッスル|ゴミ袋|アイゼン|チェーンスパイク|ピッケル|ヘルメット|カイロ|ロープ|細引き|カラビナ|傘/,
  ],
  [
    GearFilter.Mat,
    /\b(pads?|sit ?pad|mats?|mattress(es)?|pillows?|therm-?a-?rest|neo ?air|x-?(therm|lite)|z-? ?(lite|seat)|tensor)\b|マット|スリーピングパッド|枕|ピロー/,
  ],
  [
    GearFilter.Furniture,
    /\b(chairs?|stools?|tables?|cots?)\b|チェア|椅子|テーブル|コット/,
  ],
  [
    GearFilter.Backpack,
    /\b((food|bear|stuff|dry|compression|ditty) ?(bags?|sacks?|bagging)|bear (can(ister)?|vault)|bv ?\d{3}|ursack|(pack|rain) ?covers?|pack ?liners?|(dry|stuff) ?sacks?|fanny ?packs?|(hip|waist|chest|day|summit) ?packs?)\b|スタッフ(サック|バッグ)|ドライ(バッグ|サック)|パックライナー|ザックカバー|レインカバー|防水袋|フードバッグ|ベアキャニスター/,
  ],
  [
    GearFilter.Cooking,
    /\b(stoves?|burners?|pocket ?rocket|jet ?boil|fuel|gas|isobutane|alcohol|esbit|wind ?(screens?|shields?)|pots?|kettles?|pans?|skillet|cook(ing)? ?(sets?|kits?|ware|pots?|system)?|mess kit|mugs?|cups?|bowls?|jars?|plates?|spoons?|sporks?|forks?|utensils?|cutlery|chopsticks|cozy|lighters?|matches|fire ?(starter|steel)|ferro|sponge|bottles?|smart ?water|nalgene|platypus|hydra(pak|tion)|cnoc|bladders?|reservoirs?|water (filters?|bags?|purif\w*|treatment|storage|containers?)|filters?|micro ?filter|sawyer|be ?free|aqua ?(mira|tabs?)|steri ?pen)\b|コッヘル|クッカー|鍋|フライパン|ケトル|やかん|バーナー|ストーブ|コンロ|ガス|od缶|cb缶|燃料|アルコール|エスビット|ライター|マッチ|カップ|マグ|コップ|食器|カトラリー|スプーン|フォーク|箸|水筒|ボトル|プラティパス|ハイドレーション|ウォーターキャリー|浄水|風防|五徳|ゴトク/,
  ],
  [
    GearFilter.Clothing,
    /\b(jackets?|jkt|parkas?|hood(y|ie|ies)|fleece|puff(y|er)|micro ?puff|vests?|shells?|rain ?(gear|wear|coat|pants?|kilt|skirt|suit|mitts?)|ponchos?|wind ?(shirt|pants?|breaker)|shirts?|t-?shirts?|tees?|tank top|pants?|trousers|shorts|leggings|tights|base ?layers?|mid ?layers?|long ?johns|thermals?|underwear|undies|boxers?|briefs|bras?|socks?|gloves?|mitt(s|ens?)|liner gloves|hats?|caps?|visor|beanies?|buffs?|balaclava|bandanas?|neck ?gaiter|gaiters?|head ?net|shoes?|boots?|sandals?|crocs|sneakers|trail ?runners?|insoles?|belt|sun ?glasses|dress|skirt|clothes|clothing|capilene|smart ?wool|darn tough)\b|ジャケット|パーカ|フーディ|レイン(ウェア|ウエア|パンツ|スーツ)|雨具|カッパ|ポンチョ|ウ(ィ|イ)ンド(シェル|ブレーカー|シャツ)|防寒着|ダウン|フリース|シャツ|パンツ|ズボン|タイツ|ベースレイヤー|インナー|アンダーウェア|下着|着替え|靴下|ソックス|手袋|グローブ|帽子|キャップ|ハット|ビーニー|ニット帽|バラクラバ|ネックゲイター|ネックウォーマー|バフ|ゲイター|スパッツ|サングラス|靴|シューズ|サンダル/,
  ],
  [
    GearFilter.Backpack,
    /\b(back ?packs?|ruck ?sacks?|packs?|pouch(es)?|sling bag|shoulder bag|tote)\b|ザック|バックパック|リュック|サコッシュ|ポーチ|ウエストバッグ/,
  ],
  [
    GearFilter.Food,
    /\b(foods?|snacks?|meals?|breakfast|lunch|dinner|coffee|tea|bars|electrolytes?|oatmeal|ramen|noodles|jerky|nuts|trail mix|chocolate|water)\b|食料|食糧|行動食|非常食|食事|朝食|昼食|夕食|ごはん|ご飯|ラーメン|コーヒー|お菓子|おやつ|飲料|^水($|[\s\d(])/,
  ],
];

// LighterPack 카테고리명용 키워드. `Big Three`·`Gear`·`Misc`처럼 뜻이 없는 이름은 맞추지 않고 설명으로 넘긴다.
const SOURCE_CATEGORY_RULES: readonly CategoryRule[] = [
  [
    GearFilter.Electronic,
    /\b(electronics?|electrical|tech|gadgets?|cameras?|photo(graphy)?)\b|電子|ガジェット|家電|電源|カメラ/,
  ],
  [
    GearFilter.Clothing,
    /\b(cloth(es|ing)|worn|wear(ing)?|apparel|foot ?wear|layers?|rain gear)\b|衣類|衣服|ウェア|ウエア|服|着用|行動着/,
  ],
  [
    GearFilter.Cooking,
    /\b(kitchen|cook(ing|ware)?|hydration|water)\b|調理|キッチン|炊事|クッキング|クッカー|食器|水回り/,
  ],
  [GearFilter.Tent, /\b(shelters?|tents?|hammocks?|tarps?)\b|シェルター|テント|幕|住/],
  [GearFilter.SleepingBag, /\b(sleep(ing)?( system)?)\b|寝具|睡眠|就寝/],
  [
    GearFilter.Etc,
    /\b(hygiene|toiletries|medical|medicine|health|first ?aid|repair|tools?|navigation|safety|emergency)\b|衛生|救急|医療|薬|洗面|工具|修理|安全|緊急/,
  ],
  [GearFilter.Food, /\b(foods?|snacks?|meals?)\b|食料|食糧|行動食|^食$/],
  [
    GearFilter.Backpack,
    /\b(back ?packs?|packs?|packing|bags?|storage)\b|ザック|バックパック|パッキング|収納/,
  ],
];

// 전각 영숫자·반각 가타카나 표기 차이를 없앤다.
const normalize = (value: string): string => {
  return value.normalize('NFKC').toLowerCase().trim();
};

const findCategory = (
  value: string,
  rules: readonly CategoryRule[]
): GearFilter | null => {
  const text = normalize(value);

  return rules.find(([, pattern]) => pattern.test(text))?.[0] ?? null;
};

/**
 * 장비 카테고리를 추정한다 — 항목 이름 → LighterPack 카테고리명 → 설명 순서(GE-10).
 * 저장 값은 커스텀 장비와 같은 11개 그룹 키(DM-4)이고, 못 찾으면 `etc`.
 */
export const guessGearCategory = (
  name: string,
  sourceCategory: string,
  description: string
): GearFilter => {
  return (
    findCategory(name, ITEM_RULES) ??
    findCategory(sourceCategory, SOURCE_CATEGORY_RULES) ??
    findCategory(description, ITEM_RULES) ??
    GearFilter.Etc
  );
};
