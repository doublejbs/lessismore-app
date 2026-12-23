import AppLanguage from '@/model/l10n/AppLanguage';

type StyleExpression = readonly unknown[];

interface StyleLayer {
  layout?: Record<string, unknown>;
  [key: string]: unknown;
}

// 지도 스타일 JSON에서 이 파일이 읽는 부분만 적는다.
export interface MapStyleJson {
  layers: StyleLayer[];
  [key: string]: unknown;
}

const KOREAN_NAME_FIELD = 'name:ko';
const LABEL_KEY = 'text-field';
const TILE_SOURCE = 'openmaptiles';
const PEAK_SOURCE_LAYER = 'mountain_peak';
// 이 레이어 바로 아래에 둔다 — 겹치면 시·읍 이름이 이기고, 산 이름은 마을·장소 이름을 이긴다.
const PEAK_BEFORE_LAYER_ID = 'label_town';
// 지도의 갈색 계열 산길·등고선과 어울리되 흰 테두리 위에서 또렷한 색.
const PEAK_TEXT_COLOR = '#6B4423';

const getField = (field: string): StyleExpression => ['get', field];

const isKoreanName = (value: unknown): boolean =>
  Array.isArray(value) && value[0] === 'get' && value[1] === KOREAN_NAME_FIELD;

/**
 * 라벨로 쓸 이름의 순서(L10N-15). 병기("Mount Fuji\n富士山")는 좁은 지도에서 읽기 어려워 한 표기만 쓴다.
 * 타일의 `name_en`은 영문 이름이 없으면 현지 이름을 담는다(2026-12-23 실제 타일 확인) — 로마자 표기
 * `name:latin`을 그보다 먼저 본다.
 */
const getLabelExpression = (language: AppLanguage): StyleExpression => {
  const fields =
    language === AppLanguage.Japanese
      ? ['name:ja', 'name']
      : ['name:en', 'name:latin', 'name_en', 'name'];

  return ['coalesce', ...fields.map(getField)];
};

const rewriteLabel = (value: unknown, label: StyleExpression): unknown => {
  if (!Array.isArray(value)) {
    return value;
  }

  // 원본 식은 `coalesce(name:ko, 라틴 + 원어 병기)`다 — 병기까지 통째로 바꾼다.
  if (isKoreanName(value) || (value[0] === 'coalesce' && isKoreanName(value[1]))) {
    return label;
  }

  return value.map(item => rewriteLabel(item, label));
};

/**
 * 산 이름(L10N-15) — 원본 스타일에는 산봉우리 라벨이 없다. `▲` + 이름 + 해발(m, 있을 때).
 * `▲`는 스타일이 쓰는 글꼴에 있는 글자다. 첫 줄의 가운데가 봉우리에 오도록 살짝 올린다.
 */
const getPeakLayer = (label: StyleExpression): StyleLayer => ({
  id: 'overseas_mountain_peak',
  type: 'symbol',
  source: TILE_SOURCE,
  'source-layer': PEAK_SOURCE_LAYER,
  minzoom: 7,
  filter: [
    'all',
    ['has', 'name'],
    ['match', ['get', 'class'], ['peak', 'volcano'], true, false],
    // 타일의 `rank`는 1이 가장 높은 봉우리다. 넓게 볼 때는 대표 봉우리만 남긴다.
    ['<=', ['get', 'rank'], ['step', ['zoom'], 1, 9, 2, 10, 3, 11, 5]],
  ],
  layout: {
    [LABEL_KEY]: [
      'format',
      '▲',
      { 'font-scale': 0.7 },
      '\n',
      {},
      label,
      {},
      [
        'case',
        ['has', 'ele'],
        [
          'concat',
          '\n',
          ['to-string', ['round', ['to-number', ['get', 'ele'], 0]]],
          ' m',
        ],
        '',
      ],
      { 'font-scale': 0.85 },
    ],
    'text-font': ['Noto Sans Regular'],
    'text-size': ['interpolate', ['linear'], ['zoom'], 7, 11, 12, 13],
    'text-anchor': 'top',
    'text-offset': [0, -0.4],
    'text-max-width': 8,
    'text-allow-overlap': false,
    // 작을수록 먼저 놓인다 — rank 순, 같은 rank면 높은 봉우리부터.
    'symbol-sort-key': [
      '-',
      ['*', ['get', 'rank'], 10000],
      ['to-number', ['get', 'ele'], 0],
    ],
  },
  paint: {
    'text-color': PEAK_TEXT_COLOR,
    'text-halo-color': 'rgba(255,255,255,0.85)',
    'text-halo-width': 1.5,
  },
});

const addPeakLayer = (
  layers: StyleLayer[],
  label: StyleExpression
): StyleLayer[] => {
  // 원본 스타일에 산 라벨이 생기면 겹쳐 그리지 않는다.
  if (layers.some(layer => layer['source-layer'] === PEAK_SOURCE_LAYER)) {
    return layers;
  }

  const index = layers.findIndex(layer => layer.id === PEAK_BEFORE_LAYER_ID);
  const position = index < 0 ? layers.length : index;

  return [
    ...layers.slice(0, position),
    getPeakLayer(label),
    ...layers.slice(position),
  ];
};

// 스타일의 라벨을 앱 언어로 바꾸고 산 이름을 더한 사본을 돌려준다. 원본은 건드리지 않는다.
export const localizeMapStyle = (
  style: MapStyleJson,
  language: AppLanguage
): MapStyleJson => {
  if (language === AppLanguage.Korean) {
    return style;
  }

  const label = getLabelExpression(language);

  const layers = style.layers.map(layer => {
    if (layer.layout?.[LABEL_KEY] === undefined) {
      return layer;
    }

    return {
      ...layer,
      layout: {
        ...layer.layout,
        [LABEL_KEY]: rewriteLabel(layer.layout[LABEL_KEY], label),
      },
    };
  });

  return { ...style, layers: addPeakLayer(layers, label) };
};
