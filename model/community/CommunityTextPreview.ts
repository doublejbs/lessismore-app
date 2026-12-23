// 카드 본문 미리보기 — `maxLength`를 넘으면 말줄임표로 끊는다. 원문과 번역문에 같은 규칙을 쓴다.
export const getCommunityTextPreview = (text: string, maxLength: number): string => {
  if (text.length <= maxLength) {
    return text;
  }

  return `${text.slice(0, maxLength - 1)}…`;
};
