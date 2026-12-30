import { observable, runInAction } from 'mobx';

// 여행(템플릿) ID → 화면이 읽은 뒤에 저장이 끝난 횟수.
const lateSaveCounts = observable.map<string, number>();

/**
 * 이미 읽어 간 화면이 있을 수 있는 저장이 끝났음을 그 여행(템플릿)을 보여 주는 화면에 알린다. 장비 목록·총
 * 무게·구분·수량 저장이 모두 쓰고(BW-3, GQ-2), 화면은 다시 읽는다.
 */
export const notifyLateBagSave = (id: string) => {
  runInAction(() => {
    lateSaveCounts.set(id, getLateBagSaveCount(id) + 1);
  });
};

export const getLateBagSaveCount = (id: string): number => {
  return lateSaveCounts.get(id) ?? 0;
};

/** 읽는 동안 저장이 끝났으면 그 값은 옛 값일 수 있어 다시 읽는다. */
export const readLatestBag = async <T>(
  id: string,
  read: () => Promise<T>
): Promise<T> => {
  let lateSaveCount: number;
  let result: T;

  do {
    lateSaveCount = getLateBagSaveCount(id);
    result = await read();
  } while (lateSaveCount !== getLateBagSaveCount(id));

  return result;
};
