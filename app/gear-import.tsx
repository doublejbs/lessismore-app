import { useLocalSearchParams } from 'expo-router';
import GearImportWrapper from '@/components/gear-import/GearImportWrapper';

// LighterPack 목록 불러오기(GE-10) — 장비 추가 시트(GE-8)의 창고 컨텍스트에서 연다.
// 목록 붙여넣기(GE-12)에 링크만 붙여 넣으면 `link`를 넘겨 바로 불러온다.
export default function GearImportPage() {
  // 같은 이름이 여러 번 오면 배열이다.
  const { link } = useLocalSearchParams<{ link?: string | string[] }>();

  return <GearImportWrapper link={typeof link === 'string' ? link : ''} />;
}
