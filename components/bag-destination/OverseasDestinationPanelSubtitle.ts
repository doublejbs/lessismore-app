import app from '@/model/app/App';
import { BagLocation } from '@/model/bag-destination/BagLocation';
import {
  DestinationDescription,
  formatCoordinate,
} from '@/model/bag-destination/DestinationName';
import DestinationNameKind from '@/model/bag-destination/DestinationNameKind';
import { Coordinate } from '@/model/bag-destination/GeoDistance';
import { GeocodeResult } from '@/model/bag-destination/GeocodeResult';

interface Params {
  description: DestinationDescription;
  target: Coordinate;
  place: GeocodeResult | null;
  saved: BagLocation | null;
}

// 하단 패널의 이름 아래 한 줄 — 부근이면 좌표, 고른 장소면 지역명, 저장된 여행지면 그 표시.
export const getPanelSubtitle = ({
  description,
  target,
  place,
  saved,
}: Params): string | null => {
  if (description.kind === DestinationNameKind.Near) {
    return formatCoordinate(target);
  }

  if (place && description.anchor === place) {
    return place.subtitle ?? null;
  }

  return saved && description.anchor === saved
    ? app.getL10n().t('bagDestination.overseas.current')
    : null;
};
