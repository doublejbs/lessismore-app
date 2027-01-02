// 다음 쪽을 받지 못한 뒤 목록이 스스로 다시 부르지 않게 쉬는 시간. 연결이 끊긴 동안 요청이 쏟아지지 않게 한다.
const LOAD_MORE_RETRY_DELAY_MS = 2000;

/** 목록 끝에 닿았을 때 다음 쪽을 불러도 되는지. 방금 실패했으면 잠시 쉰다. */
export const canRetryLoadMore = (failedAt: number): boolean => {
  return Date.now() - failedAt >= LOAD_MORE_RETRY_DELAY_MS;
};
