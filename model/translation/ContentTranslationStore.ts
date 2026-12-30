import { makeAutoObservable, observable } from 'mobx';
import AnalyticsManager from '@/model/analytics/AnalyticsManager';
import { isOverseasEdition } from '@/model/l10n/AppEdition';
import L10n from '@/model/l10n/L10n';
import NetworkStatus from '@/model/offline/NetworkStatus';
import ToastManager from '@/model/toast/ToastManager';
import { shouldOfferTranslation } from './ContentLanguageDetector';
import ContentTranslationAction from './ContentTranslationAction';
import ContentTranslationFailure from './ContentTranslationFailure';
import ContentTranslationService from './ContentTranslationService';
import ContentTranslationStatus from './ContentTranslationStatus';
import { TranslatableContent } from './TranslatableContent';

const FAILURE_MESSAGE_KEYS: Record<ContentTranslationFailure, string> = {
  [ContentTranslationFailure.Failed]: 'translation.failed',
  [ContentTranslationFailure.Unavailable]: 'translation.unavailable',
  [ContentTranslationFailure.LimitReached]: 'translation.limitReached',
};

// 자동 번역이 동시에 보내는 요청 수(TR-7 — 무료 등급의 분당 한도).
const MAX_AUTO_REQUESTS = 2;

interface Dependencies {
  readonly service: ContentTranslationService;
  readonly networkStatus: NetworkStatus;
  readonly l10n: L10n;
  readonly getToastManager: () => ToastManager | null;
  readonly getAnalyticsManager: () => AnalyticsManager | null;
}

interface TranslationEntry {
  // 요청할 때의 원문. 지금 원문과 다르면 이 번역을 쓰지 않는다(TR-3).
  readonly source: string;
  // null이면 번역 중이다.
  readonly fields: Readonly<Record<string, string>> | null;
  readonly isVisible: boolean;
}

/**
 * 콘텐츠 번역 상태(TR-3) — 콘텐츠 참조 × 앱 언어로 세션 동안 메모리에 둔다. 카드와 상세가 같은 상태를 본다.
 *
 * 원문이 바뀌었는지는 읽을 때 비교만 하고 항목을 지우지 않는다 — 같은 글을 든 두 화면의 원문이 잠시 달라도
 * 서로 지우고 다시 받는 일이 없고, 원문이 다른 화면은 그냥 원문을 보인다. 요청은 사용자가 누를 때(`toggle`)와
 * 해외판의 여행 이름을 자동으로 번역할 때(`autoTranslate`, TR-7)만 나간다.
 */
class ContentTranslationStore {
  public static new(dependencies: Dependencies) {
    return new ContentTranslationStore(dependencies);
  }

  private readonly entries = observable.map<string, TranslationEntry>(
    {},
    { deep: false }
  );
  // 차례를 기다리는 자동 번역(TR-7). 키에 언어가 들어 있어 언어가 바뀐 항목을 차례가 왔을 때 가려낸다.
  private readonly autoQueue = new Map<string, TranslatableContent>();
  // 이미 요청한 적이 있어 자동으로는 다시 요청하지 않을 키(TR-7 — 언어마다 세션에 한 번).
  private readonly attemptedKeys = new Set<string>();
  private autoRequestCount = 0;

  private constructor(private readonly dependencies: Dependencies) {
    makeAutoObservable<
      ContentTranslationStore,
      'dependencies' | 'autoQueue' | 'attemptedKeys' | 'autoRequestCount'
    >(this, {
      dependencies: false,
      autoQueue: false,
      attemptedKeys: false,
      autoRequestCount: false,
    });
  }

  // `번역 보기` 버튼을 둘지(TR-2) — 값 하나라도 앱 언어와 다르면 콘텐츠에 버튼 하나.
  public isOffered(content: TranslatableContent): boolean {
    const { language } = this.dependencies.l10n;

    return Object.values(content.fields).some(text =>
      shouldOfferTranslation(text, language)
    );
  }

  public getStatus(content: TranslatableContent): ContentTranslationStatus {
    const entry = this.findEntry(content);

    if (!entry) {
      return ContentTranslationStatus.Original;
    }

    if (!entry.fields) {
      return ContentTranslationStatus.Loading;
    }

    return entry.isVisible
      ? ContentTranslationStatus.Translated
      : ContentTranslationStatus.Original;
  }

  // 화면에 그릴 글. 번역을 보이는 중이면 번역문, 아니면 원문이다. **표시에만 쓴다**(수정·신고·공유는 원문).
  public getText(content: TranslatableContent, field: string): string {
    const entry = this.findEntry(content);
    const translated = entry?.isVisible ? entry.fields?.[field] : undefined;

    return translated ?? content.fields[field] ?? '';
  }

  // 번역 ↔ 원문. 번역 중이면 아무것도 하지 않는다 — 같은 콘텐츠의 요청은 하나다.
  public async toggle(content: TranslatableContent): Promise<void> {
    const entry = this.findEntry(content);

    if (entry) {
      if (!entry.fields) {
        return;
      }

      this.logToggle(
        content,
        entry.isVisible
          ? ContentTranslationAction.Original
          : ContentTranslationAction.Translate
      );
      this.setEntry(this.getKey(content), {
        ...entry,
        isVisible: !entry.isVisible,
      });

      return;
    }

    this.logToggle(content, ContentTranslationAction.Translate);

    const failure = await this.requestTranslation(content);

    if (failure) {
      this.dependencies.getToastManager()?.show({
        message: this.dependencies.l10n.t(FAILURE_MESSAGE_KEYS[failure]),
      });
    }
  }

  /**
   * 누르지 않아도 번역한다(TR-7) — 해외판에서, 이 언어로 요청한 적이 없는 콘텐츠만. 동시 요청 수를 넘으면
   * 차례를 기다린다. 실패해도 알리지 않고 원문을 두며, 클릭 이벤트를 남기지 않는다.
   */
  public autoTranslate(content: TranslatableContent): void {
    const key = this.getKey(content);

    if (!this.canAutoTranslate(key, content)) {
      return;
    }

    this.autoQueue.set(key, content);
    this.runAutoQueue();
  }

  private runAutoQueue() {
    while (this.autoRequestCount < MAX_AUTO_REQUESTS) {
      const content = this.takeNextAutoContent();

      if (!content) {
        return;
      }

      void this.runAutoRequest(content);
    }
  }

  // 기다리는 사이 언어·연결이 바뀌었거나 사용자가 직접 누른 항목은 버리고 다음 것을 고른다.
  private takeNextAutoContent(): TranslatableContent | null {
    for (const [key, content] of this.autoQueue) {
      this.autoQueue.delete(key);

      if (this.canAutoTranslate(key, content)) {
        return content;
      }
    }

    return null;
  }

  private async runAutoRequest(content: TranslatableContent): Promise<void> {
    this.autoRequestCount += 1;

    try {
      await this.requestTranslation(content);
    } finally {
      this.autoRequestCount -= 1;
      this.runAutoQueue();
    }
  }

  private canAutoTranslate(key: string, content: TranslatableContent): boolean {
    return (
      isOverseasEdition() &&
      !this.dependencies.networkStatus.isOffline() &&
      key === this.getKey(content) &&
      !this.attemptedKeys.has(key) &&
      !this.findEntry(content) &&
      this.isOffered(content)
    );
  }

  // 번역을 받아 보이게 한다. 실패하면 원문으로 되돌리고 이유를 돌려준다 — 알릴지는 부른 쪽이 정한다.
  private async requestTranslation(
    content: TranslatableContent
  ): Promise<ContentTranslationFailure | null> {
    // 언어는 요청할 때의 것으로 고정한다 — 도중에 바뀌어도 결과는 이 언어의 항목에 들어간다.
    const key = this.getKey(content);
    const request: TranslationEntry = {
      source: this.getSource(content),
      fields: null,
      isVisible: false,
    };

    this.attemptedKeys.add(key);
    this.setEntry(key, request);

    const result = await this.fetchTranslation(content);

    // 그 사이 원문이 바뀌어 새 요청이 자리를 차지했으면 이 결과는 버린다.
    if (this.entries.get(key) !== request) {
      return null;
    }

    if (typeof result === 'string') {
      this.removeEntry(key);

      // 연결이 없어 실패한 것은 시도로 치지 않는다(TR-7).
      if (this.dependencies.networkStatus.isOffline()) {
        this.attemptedKeys.delete(key);
      }

      return result;
    }

    this.setEntry(key, { ...request, fields: result, isVisible: true });

    return null;
  }

  // 서비스가 던져도 `번역 중`에 갇히지 않게 실패로 바꾼다.
  private async fetchTranslation(content: TranslatableContent) {
    try {
      return await this.dependencies.service.translate(
        content,
        this.dependencies.l10n.language
      );
    } catch (error) {
      console.warn('[ContentTranslationStore] 번역 실패', error); // l10n-ignore: 개발자 로그

      return ContentTranslationFailure.Failed;
    }
  }

  // 지금 앱 언어·지금 원문에 맞는 항목만 돌려준다.
  private findEntry(content: TranslatableContent): TranslationEntry | null {
    const entry = this.entries.get(this.getKey(content));

    return entry && entry.source === this.getSource(content) ? entry : null;
  }

  private getKey(content: TranslatableContent): string {
    return JSON.stringify([this.dependencies.l10n.language, content.target]);
  }

  private getSource(content: TranslatableContent): string {
    return JSON.stringify(content.fields);
  }

  private logToggle(
    content: TranslatableContent,
    action: ContentTranslationAction
  ) {
    this.dependencies.getAnalyticsManager()?.logClick('content_translate', {
      type: content.target.type,
      action,
      lang: this.dependencies.l10n.language,
    });
  }

  private setEntry(key: string, entry: TranslationEntry) {
    this.entries.set(key, entry);
  }

  private removeEntry(key: string) {
    this.entries.delete(key);
  }
}

export default ContentTranslationStore;
