import { GeocodeResult } from './GeocodeResult';

// 검색 화면에 보이는 출처 문구와 링크(DM-41).
export interface PlaceSearchAttribution {
  text: string;
  url: string;
}

// 해외판 여행지 검색 함수의 응답(DM-41).
export interface PlaceSearchResult {
  places: GeocodeResult[];
  attribution: PlaceSearchAttribution;
}
