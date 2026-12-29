// LighterPack 목록 id — 영숫자 4~12자(GE-10).
const LIST_ID_PATTERN = /^[A-Za-z0-9]{4,12}$/;

// 공유(/r)·임베드(/e)·CSV(/csv) 링크. 프로토콜·www·뒤 슬래시·쿼리·해시는 있어도 없어도 된다.
const LIST_URL_PATTERN =
  /^(?:https?:\/\/)?(?:www\.)?lighterpack\.com\/(?:r|e|csv)\/([A-Za-z0-9]{4,12})\/?(?:[?#]\S*)?$/i;

/**
 * 입력에서 LighterPack 목록 id를 꺼낸다. 받는 형식이 아니면 null — 호출부는 요청하지 않는다(GE-10).
 */
export const parseLighterPackListId = (input: string): string | null => {
  const value = input.trim();

  if (LIST_ID_PATTERN.test(value)) {
    return value;
  }

  return LIST_URL_PATTERN.exec(value)?.[1] ?? null;
};

/**
 * 요청 주소는 항상 여기서만 만든다. 검증한 id만 받으므로 다른 호스트로 요청이 나가지 않는다(GE-10).
 */
export const getLighterPackCsvUrl = (listId: string): string => {
  if (!LIST_ID_PATTERN.test(listId)) {
    throw new Error('Invalid LighterPack list id');
  }

  return `https://lighterpack.com/csv/${listId}`;
};
