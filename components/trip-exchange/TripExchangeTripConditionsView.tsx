import { FC } from 'react';
import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { observer } from 'mobx-react-lite';
import PretendardText from '@/components/PretendardText';
import { Acg, AcgLayout, AcgType } from '@/constants/DesignTokens';
import PublicTrip from '@/model/trip-exchange/PublicTrip';
import { getWeatherCodeInfo } from '@/model/weather/WeatherCode';
import app from '@/model/app/App';

interface Props {
  trip: PublicTrip;
}

/**
 * 여행 조건(TX-5) — 머리 아래 여행지 줄(`location-outline` + 이름)과 날씨 줄.
 * 날씨는 커뮤니티 배낭 스냅샷(CM-7)과 같은 표시(상태 아이콘·상태·최저/최고)를 쓰고,
 * 사본에 날짜가 없으므로 날짜 대신 `1일차`·`2일차`로 적는다. 값이 없는 줄은 그리지 않는다.
 */
const TripExchangeTripConditionsView: FC<Props> = ({ trip }) => {
  const l10n = app.getL10n();
  const separator = l10n.t('common.metaSeparator');
  const locationName = trip.getLocationName();
  const weatherDays = trip.getWeatherDays();

  if (!locationName && weatherDays.length === 0) {
    return null;
  }

  return (
    <View style={styles.container}>
      {locationName ? (
        <View
          style={styles.locationRow}
          accessible
          accessibilityLabel={`${l10n.t('tripExchange.detail.campSpotLabel')}, ${locationName}`}
        >
          <Ionicons name='location-outline' size={16} color={Acg.ink} />
          <PretendardText style={styles.locationText} numberOfLines={2}>
            {locationName}
          </PretendardText>
        </View>
      ) : null}
      {weatherDays.length > 0 ? (
        <View style={styles.weatherSection}>
          <PretendardText style={styles.weatherLabel}>
            {l10n.t('tripExchange.detail.weatherLabel')}
          </PretendardText>
          <View style={styles.weatherItems}>
            {weatherDays.map((day, index) => {
              const info = getWeatherCodeInfo(day.code);
              const text = `${l10n.t('tripExchange.detail.weatherDay', {
                day: index + 1,
              })}${separator}${info.label} ${Math.round(day.tempMin)}°/${Math.round(
                day.tempMax
              )}°`;

              return (
                <View
                  key={`weather-${index}`}
                  style={styles.weatherItem}
                  accessible
                  accessibilityLabel={text}
                >
                  <Ionicons name={info.icon} size={14} color={Acg.ink} />
                  <PretendardText style={styles.weatherText}>{text}</PretendardText>
                </View>
              );
            })}
          </View>
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginTop: AcgLayout.titleDescriptionGap,
    gap: AcgLayout.chipGap,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: AcgLayout.chipGap,
  },
  locationText: {
    ...AcgType.rowSubtitle,
    color: Acg.ink,
    flexShrink: 1,
  },
  weatherSection: {
    gap: AcgLayout.chipGap,
  },
  weatherLabel: {
    ...AcgType.meta,
    color: Acg.textMuted,
  },
  weatherItems: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: AcgLayout.chipGap,
  },
  weatherItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: AcgLayout.chipGap,
  },
  weatherText: {
    ...AcgType.meta,
    color: Acg.ink,
  },
});

export default observer(TripExchangeTripConditionsView);
