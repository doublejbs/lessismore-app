// 저장이 끝나지 않아도 화면이 멈추지 않게 읽기가 기다리는 상한.
const WAIT_TIMEOUT_MS = 10000;

const noop = () => undefined;

/**
 * 여행(템플릿)의 저장을 부른 순서대로 처리한다(GQ-2). 앞선 저장이 실패해도 다음 저장은 이어 간다.
 * 읽기는 `waitForIdle`로 앞선 저장을 기다려 옛 값을 읽지 않는다.
 */
class BagWriteQueue {
  private readonly tails = new Map<string, Promise<void>>();

  /** `onLateSettled`는 읽기가 상한까지 기다리다 먼저 읽은 뒤 저장이 끝났을 때 부른다. */
  public constructor(private readonly onLateSettled: (id: string) => void) {}

  /**
   * 여러 여행을 함께 고치는 저장은 ID를 모두 넘긴다. 모든 줄에 한 번에 서므로 서로 기다리다 멈추지 않는다.
   */
  public run<T>(
    ids: string | readonly string[],
    task: () => Promise<T>
  ): Promise<T> {
    const uniqueIds = Array.from(
      new Set(typeof ids === 'string' ? [ids] : ids)
    );
    const result = Promise.all(uniqueIds.map(id => this.tails.get(id))).then(
      () => task()
    );
    const tail = result.then(noop, noop).then(() => {
      uniqueIds.forEach(id => {
        if (this.tails.get(id) === tail) {
          this.tails.delete(id);
        }
      });
    });

    uniqueIds.forEach(id => this.tails.set(id, tail));

    return result;
  }

  /** 앞선 저장이 끝났으면 true, 상한까지 끝나지 않았으면 false — 그때 읽은 값은 옛 값일 수 있다. */
  public async waitForIdle(id: string): Promise<boolean> {
    const tail = this.tails.get(id);

    if (!tail) {
      return true;
    }

    let timeoutId: ReturnType<typeof setTimeout> | undefined;

    const isIdle = await Promise.race([
      tail.then(() => true),
      new Promise<boolean>(resolve => {
        timeoutId = setTimeout(() => {
          void tail.then(() => this.onLateSettled(id));
          resolve(false);
        }, WAIT_TIMEOUT_MS);
      }),
    ]);

    clearTimeout(timeoutId);

    return isIdle;
  }
}

export default BagWriteQueue;
