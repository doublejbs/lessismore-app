export class RequestTimeoutError extends Error {}

/**
 * 시간 안에 끝나지 않으면 `RequestTimeoutError`로 던진다. 원래 작업은 취소되지 않는다 —
 * Firestore 쓰기는 연결이 돌아오면 이어지므로, 다시 시도하는 쪽이 그 작업을 먼저 기다려야 한다.
 */
export const withTimeout = async <T>(
  request: Promise<T>,
  timeoutMs: number
): Promise<T> => {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;

  try {
    return await Promise.race([
      request,
      new Promise<never>((_resolve, reject) => {
        timeoutId = setTimeout(() => {
          reject(new RequestTimeoutError());
        }, timeoutMs);
      }),
    ]);
  } finally {
    clearTimeout(timeoutId);
  }
};
