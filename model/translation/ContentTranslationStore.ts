import { makeAutoObservable, observable } from 'mobx';
import AnalyticsManager from '@/model/analytics/AnalyticsManager';
import L10n from '@/model/l10n/L10n';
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

interface Dependencies {
  readonly service: ContentTranslationService;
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
 * 서로 지우고 다시 받는 일이 없고, 원문이 다른 화면은 그냥 원문을 보인다. 요청은 사용자가 누를 때만 나간다.
 */
class ContentTranslationStore {
  public static new(dependencies: Dependencies) {
    return new ContentTranslationStore(dependencies);
  }

  private readonly entries = observable.map<string, TranslationEntry>(
    {},
    { deep: false }
  );

  private constructor(private readonly dependencies: Dependencies) {
    makeAutoObservable<ContentTranslationStore, 'dependencies'>(this, {
      dependencies: false,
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
    const key = this.getKey(content);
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
      this.setEntry(key, { ...entry, isVisible: !entry.isVisible });

      return;
    }

    const request: TranslationEntry = {
      source: this.getSource(content),
      fields: null,
      isVisible: false,
    };

    this.logToggle(content, ContentTranslationAction.Translate);
    this.setEntry(key, request);

    const result = await this.dependencies.service.translate(
      content,
      this.dependencies.l10n.language
    );

    // 그 사이 원문이 바뀌어 새 요청이 자리를 차지했으면 이 결과는 버린다.
    if (this.entries.get(key) !== request) {
      return;
    }

    if (typeof result === 'string') {
      this.removeEntry(key);
      this.dependencies.getToastManager()?.show({
        message: this.dependencies.l10n.t(FAILURE_MESSAGE_KEYS[result]),
      });

      return;
    }

    this.setEntry(key, { ...request, fields: result, isVisible: true });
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
