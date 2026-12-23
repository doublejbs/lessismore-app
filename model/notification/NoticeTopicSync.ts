import AppLanguage from '../l10n/AppLanguage';
import NoticeTopic from './NoticeTopic';

// 구독해야 할 토픽. topic이 null이면(공지 토글 OFF) 네 토픽을 모두 해제한다.
export type NoticeTopicTarget = {
  topic: NoticeTopic | null;
};

// 네 토픽의 구독·해제가 모두 성공한 마지막 상태. 구독은 토큰에 묶이므로 토큰이 바뀌면 다시 맞춘다.
// 토큰 원문 대신 토큰 문서 id와 같은 해시(tokenId)를 둔다.
export type NoticeTopicRecord = {
  tokenId: string;
  topic: NoticeTopic | null;
};

export type NoticeTopicPlan = {
  subscribe: NoticeTopic[];
  unsubscribe: NoticeTopic[];
};

type NoticeTopicMessaging = {
  getToken: () => Promise<string>;
  subscribeToTopic: (topic: string) => Promise<void>;
  unsubscribeFromTopic: (topic: string) => Promise<void>;
};

type NoticeTopicStorage = {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
  removeItem: (key: string) => Promise<void>;
};

type NoticeTopicSyncDependencies = {
  // 지금 맞춰야 할 상태. 아직 정할 수 없으면(설정 로드 전, 권한 미허용) null — 아무것도 하지 않는다.
  resolveTarget: () => Promise<NoticeTopicTarget | null>;
  getMessaging: () => NoticeTopicMessaging | null;
  getTokenId: (token: string) => string;
  storage: NoticeTopicStorage;
  timeoutMs?: number;
};

export const NOTICE_TOPIC_STORAGE_KEY = 'notification-notice-topic';

const ALL_NOTICE_TOPICS = Object.values(NoticeTopic);

const TOPIC_BY_LANGUAGE: Record<AppLanguage, NoticeTopic> = {
  [AppLanguage.Korean]: NoticeTopic.Korean,
  [AppLanguage.English]: NoticeTopic.English,
  [AppLanguage.Japanese]: NoticeTopic.Japanese,
};

// 오프라인이면 네이티브가 토픽 요청을 끝내지 않고 붙들 수 있다 — 줄이 막히지 않게 실패로 치고 다음에 다시 한다.
const DEFAULT_TIMEOUT_MS = 15 * 1000;

export const resolveNoticeTopicTarget = (
  language: AppLanguage,
  isNoticeEnabled: boolean
): NoticeTopicTarget => ({
  topic: isNoticeEnabled ? TOPIC_BY_LANGUAGE[language] : null,
});

export const parseNoticeTopicRecord = (
  raw: string | null
): NoticeTopicRecord | null => {
  if (!raw) {
    return null;
  }

  try {
    const value = JSON.parse(raw) as Partial<NoticeTopicRecord> | null;

    if (!value || typeof value.tokenId !== 'string' || !value.tokenId) {
      return null;
    }

    if (
      value.topic !== null &&
      !ALL_NOTICE_TOPICS.includes(value.topic as NoticeTopic)
    ) {
      return null;
    }

    return { tokenId: value.tokenId, topic: value.topic as NoticeTopic | null };
  } catch {
    return null;
  }
};

// 마지막 성공 상태와 같으면 null(네트워크 호출 없음), 아니면 네 토픽을 전부 다시 맞추는 계획.
export const planNoticeTopicSync = (
  target: NoticeTopicTarget,
  tokenId: string,
  record: NoticeTopicRecord | null
): NoticeTopicPlan | null => {
  if (record && record.tokenId === tokenId && record.topic === target.topic) {
    return null;
  }

  return {
    subscribe: target.topic ? [target.topic] : [],
    unsubscribe: ALL_NOTICE_TOPICS.filter(topic => topic !== target.topic),
  };
};

/**
 * 공지 토픽 동기화(NT-5·NT-6) — 현재 언어 토픽 하나만 구독하고 나머지는 해제한다.
 *
 * - 한 번에 하나만 돈다. 도는 중에 온 요청은 묶어 두었다가 끝난 뒤 **그때의 상태**로 한 번 더 돈다 —
 *   언어를 빠르게 여러 번 바꿔도 마지막 언어로 끝난다.
 * - 구독·해제가 하나라도 실패하면 완료로 기록하지 않는다. 다음 요청(앱 시작·포그라운드 복귀)이 다시 한다.
 */
class NoticeTopicSync {
  public static from(dependencies: NoticeTopicSyncDependencies) {
    return new NoticeTopicSync(dependencies);
  }

  private running: Promise<void> | null = null;
  private pending = false;

  private constructor(
    private readonly dependencies: NoticeTopicSyncDependencies
  ) {}

  // 돌고 있던 동기화까지 포함해 마지막 요청이 처리되면 끝난다. 실패해도 던지지 않는다.
  public sync(): Promise<void> {
    this.pending = true;

    if (!this.running) {
      this.running = this.drain();
    }

    return this.running;
  }

  private async drain(): Promise<void> {
    while (this.pending) {
      this.pending = false;

      try {
        await this.run();
      } catch (error) {
        console.warn('NoticeTopicSync 공지 토픽 동기화 실패', error); // l10n-ignore: console 개발자 로그
      }
    }

    this.running = null;
  }

  private async run(): Promise<void> {
    const { storage, getTokenId, getMessaging, resolveTarget } =
      this.dependencies;
    const target = await resolveTarget();
    const messaging = target ? getMessaging() : null;

    if (!target || !messaging) {
      return;
    }

    const token = await this.withTimeout(messaging.getToken());

    if (!token) {
      return;
    }

    const tokenId = getTokenId(token);
    const record = parseNoticeTopicRecord(
      await storage.getItem(NOTICE_TOPIC_STORAGE_KEY)
    );
    const plan = planNoticeTopicSync(target, tokenId, record);

    if (!plan) {
      return;
    }

    // 먼저 기록을 지운다 — 일부만 바뀐 채 실패한 뒤 원래 언어로 돌아오면 옛 기록과 같아 보여 건너뛰게 된다.
    await storage.removeItem(NOTICE_TOPIC_STORAGE_KEY);

    const results = await Promise.allSettled([
      ...plan.subscribe.map(topic =>
        this.withTimeout(messaging.subscribeToTopic(topic))
      ),
      ...plan.unsubscribe.map(topic =>
        this.withTimeout(messaging.unsubscribeFromTopic(topic))
      ),
    ]);
    const failure = results.find(result => result.status === 'rejected');

    if (failure) {
      throw failure.reason;
    }

    const next: NoticeTopicRecord = { tokenId, topic: target.topic };

    await storage.setItem(NOTICE_TOPIC_STORAGE_KEY, JSON.stringify(next));
  }

  private async withTimeout<T>(task: Promise<T>): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const timeout = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(
        () => reject(new Error('NoticeTopicSync timeout')),
        this.dependencies.timeoutMs ?? DEFAULT_TIMEOUT_MS
      );
    });

    try {
      return await Promise.race([task, timeout]);
    } finally {
      if (timer) {
        clearTimeout(timer);
      }
    }
  }
}

export default NoticeTopicSync;
