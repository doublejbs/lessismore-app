import { observable, runInAction } from 'mobx';

// 여행 ID → 나누기 화면을 떠난 뒤 저장이 끝난 횟수.
const lateSaveCounts = observable.map<string, number>();

/**
 * 나누기 화면을 떠난 뒤에 저장이 끝났음을 그 여행의 상세에 알린다(BW-3). 상세는 화면에 돌아올 때 이미
 * 옛 값을 읽었을 수 있다.
 */
export const notifyLateGearRoleSave = (bagId: string) => {
  runInAction(() => {
    lateSaveCounts.set(bagId, getLateGearRoleSaveCount(bagId) + 1);
  });
};

export const getLateGearRoleSaveCount = (bagId: string): number => {
  return lateSaveCounts.get(bagId) ?? 0;
};
