import dayjs from 'dayjs';
import app from '@/model/app/App';
import TripExchangeNightsBucket from './TripExchangeNightsBucket';
import TripExchangeSeason from './TripExchangeSeason';

// 그램 → `5.8kg`(소수 첫째 자리, 0이면 생략).
export const formatTripWeight = (grams: number) => {
  const kg = Math.round(grams / 100) / 10;

  return `${kg}kg`;
};

// 장비 한 개 무게(그램) → `450g` — 여행 상세 장비 행과 장비별 여행 부제가 같은 표기를 쓴다(TX-5·TX-10).
export const formatGearWeight = (grams: number) => {
  return `${grams}g`;
};

export const getSeasonLabel = (season: TripExchangeSeason) => {
  return app.getL10n().t(`tripExchange.season.${season}`);
};

const NIGHTS_BUCKET_KEYS: Record<TripExchangeNightsBucket, string> = {
  [TripExchangeNightsBucket.Day]: 'tripExchange.nightsBucket.day',
  [TripExchangeNightsBucket.One]: 'tripExchange.nightsBucket.one',
  [TripExchangeNightsBucket.Two]: 'tripExchange.nightsBucket.two',
  [TripExchangeNightsBucket.ThreePlus]: 'tripExchange.nightsBucket.threePlus',
};

export const getNightsBucketLabel = (bucket: TripExchangeNightsBucket) => {
  return app.getL10n().t(NIGHTS_BUCKET_KEYS[bucket]);
};

export const getWeightLimitLabel = (grams: number) => {
  return app.getL10n().t('tripExchange.weightLimit', { kg: grams / 1000 });
};

// 박 수 → `당일` / `1박 2일`. 값이 없으면 빈 문자열.
export const formatNights = (nights: number | null) => {
  if (nights === null) {
    return '';
  }

  if (nights === 0) {
    return app.getL10n().t('tripExchange.nights.day');
  }

  return app.getL10n().t('tripExchange.nights.range', {
    count: nights,
    days: nights + 1,
  });
};

// `YYYY-MM` → `1월`. 형식이 맞지 않으면 빈 문자열.
export const formatTripMonth = (month: string | null) => {
  return formatMonthWith(month, 'tripExchange.monthFormat');
};

// `YYYY-MM` → `2026년 1월`.
export const formatTripYearMonth = (month: string | null) => {
  return formatMonthWith(month, 'tripExchange.yearMonthFormat');
};

const formatMonthWith = (month: string | null, formatKey: string) => {
  if (!month || !/^\d{4}-\d{2}$/.test(month)) {
    return '';
  }

  const date = dayjs(`${month}-01`);

  if (!date.isValid()) {
    return '';
  }

  return date.format(app.getL10n().t(formatKey));
};
