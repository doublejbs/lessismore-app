// 저장을 기다리는 상한. 연결이 나쁘면 요청 하나가 몇 분씩 매달리기도 한다.
const WRITE_DEADLINE_MS = 15000;

/**
 * 저장이 상한 안에 끝나지 않으면 실패로 끝낸다.
 *
 * `task`는 서버에 쓰기 직전마다 받은 함수를 부른다 — 이미 실패로 알린 저장이 나중에 연결됐을 때 뒤늦게
 * 실행되지 않게 거기서 멈춘다.
 */
export const runWithWriteDeadline = async <T>(
  task: (assertInTime: () => void) => Promise<T>,
  deadlineMs = WRITE_DEADLINE_MS
): Promise<T> => {
  let isExpired = false;
  let timeoutId: ReturnType<typeof setTimeout> | undefined;

  const assertInTime = () => {
    if (isExpired) {
      throw new Error('Write deadline exceeded');
    }
  };

  try {
    return await Promise.race([
      task(assertInTime),
      new Promise<never>((_, reject) => {
        timeoutId = setTimeout(() => {
          isExpired = true;
          reject(new Error('Write deadline exceeded'));
        }, deadlineMs);
      }),
    ]);
  } finally {
    clearTimeout(timeoutId);
  }
};
