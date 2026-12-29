import { Platform } from 'react-native';

// 머리카락 공백(U+200A) — 폭이 1pt 남짓이라 눈에 띄지 않고, 줄 끝 공백이라 줄바꿈을 만들지 않는다.
const HAIR_SPACE = '\u200A';

// 안드로이드는 글자 폭에 딱 맞춘 Text를 픽셀로 반올림할 때 1px 모자랄 수 있고, 그러면 마지막 글자가
// 보이지 않는 다음 줄로 밀린다(일본어 `グループ` → `グルー`, HM-8). 칩 라벨 끝에 여유 폭을 붙여 막는다.
// 화면 표시용이다 — 접근성 라벨에는 원래 문자열을 쓴다.
export const toChipLabelText = (label: string) => {
  if (Platform.OS !== 'android') {
    return label;
  }

  return `${label}${HAIR_SPACE}`;
};
