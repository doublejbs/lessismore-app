import { Functions, getFunctions, httpsCallable } from 'firebase/functions';
import Firebase from '@/model/firebase/Firebase';
import AppLanguage from '@/model/l10n/AppLanguage';
import NetworkStatus from '@/model/offline/NetworkStatus';
import ContentTranslationFailure from './ContentTranslationFailure';
import { isForeignText } from './ContentLanguageDetector';
import { TranslatableContent, TranslationTarget } from './TranslatableContent';

// 함수가 사는 곳(TR-4 — 서울 리전).
const FUNCTION_REGION = 'asia-northeast3';
const FUNCTION_NAME = 'translateContent';
// 콜드 스타트 + 긴 글(본문 5,000자) 모델 호출을 기다린다. 넘기면 실패로 끝내고 원문을 둔다.
const TRANSLATION_TIMEOUT_MS = 30000;
// SDK 쪽 타임아웃 — 앱 타임아웃보다 조금 길게 둬 버려진 요청이 SDK 기본값(70초)만큼 붙잡혀 있지 않게 한다.
const CALLABLE_TIMEOUT_MS = TRANSLATION_TIMEOUT_MS + 2000;

const STATUS_OK = 'ok';
const STATUS_UNAVAILABLE = 'unavailable';
// 하루 번역 상한을 넘었을 때의 호출형 함수 오류 코드(TR-4).
const LIMIT_ERROR_CODE = 'functions/resource-exhausted';

// 번역 필드, 아니면 실패 이유.
type ContentTranslationResult =
  | Record<string, string>
  | ContentTranslationFailure;

interface TranslateContentRequest {
  lang: AppLanguage;
  items: TranslationTarget[];
}

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

/**
 * 응답 본문 → 번역 필드. 모양이 틀리거나 번역돼야 할 필드가 하나라도 없으면 실패다.
 * 이미 앱 언어이거나 글자가 없는 필드는 없어도 된다 — 화면이 원문을 그대로 쓴다.
 */
const toFields = (
  data: unknown,
  content: TranslatableContent,
  language: AppLanguage
): ContentTranslationResult => {
  if (!isRecord(data) || !Array.isArray(data.items) || data.items.length !== 1) {
    return ContentTranslationFailure.Failed;
  }

  const item: unknown = data.items[0];

  if (isRecord(item) && item.status === STATUS_UNAVAILABLE) {
    return ContentTranslationFailure.Unavailable;
  }

  if (!isRecord(item) || item.status !== STATUS_OK || !isRecord(item.fields)) {
    return ContentTranslationFailure.Failed;
  }

  const fields: Record<string, string> = {};

  for (const [key, source] of Object.entries(content.fields)) {
    const text = item.fields[key];

    if (typeof text === 'string' && text.trim()) {
      fields[key] = text;
    } else if (isForeignText(source, language)) {
      return ContentTranslationFailure.Failed;
    }
  }

  return fields;
};

/**
 * 콘텐츠 번역(TR-4) — Firebase 호출형 함수 `translateContent`를 부른다. 문서 참조만 보내고 글은 보내지 않는다.
 * 실패(오프라인·미배포·한도 초과·비공개·깨진 응답)는 던지지 않고 이유로 돌려준다.
 */
class ContentTranslationService {
  // 처음 부를 때 만든다 — Firebase 초기화가 끝난 뒤여야 한다.
  private functions: Functions | null = null;

  public static new(firebase: Firebase, networkStatus: NetworkStatus) {
    return new ContentTranslationService(firebase, networkStatus);
  }

  private constructor(
    private readonly firebase: Firebase,
    private readonly networkStatus: NetworkStatus
  ) {}

  public async translate(
    content: TranslatableContent,
    language: AppLanguage
  ): Promise<ContentTranslationResult> {
    if (this.networkStatus.isOffline()) {
      return ContentTranslationFailure.Failed;
    }

    return ContentTranslationService.withTimeout(this.request(content, language));
  }

  private async request(
    content: TranslatableContent,
    language: AppLanguage
  ): Promise<ContentTranslationResult> {
    try {
      const callable = this.getCallable();

      if (!callable) {
        return ContentTranslationFailure.Failed;
      }

      const response = await callable({ lang: language, items: [content.target] });

      return toFields(response.data, content, language);
    } catch (error) {
      console.warn('[ContentTranslationService] 번역 실패', error); // l10n-ignore: 개발자 로그

      return isRecord(error) && error.code === LIMIT_ERROR_CODE
        ? ContentTranslationFailure.LimitReached
        : ContentTranslationFailure.Failed;
    }
  }

  private static async withTimeout(
    request: Promise<ContentTranslationResult>
  ): Promise<ContentTranslationResult> {
    const timer: { id: ReturnType<typeof setTimeout> | null } = { id: null };
    const timeout = new Promise<ContentTranslationFailure>(resolve => {
      timer.id = setTimeout(() => {
        resolve(ContentTranslationFailure.Failed);
      }, TRANSLATION_TIMEOUT_MS);
    });

    try {
      return await Promise.race([request, timeout]);
    } finally {
      if (timer.id !== null) {
        clearTimeout(timer.id);
      }
    }
  }

  private getCallable() {
    if (!this.functions) {
      const firebaseApp = this.firebase.getFirebaseApp();

      if (!firebaseApp) {
        return null;
      }

      this.functions = getFunctions(firebaseApp, FUNCTION_REGION);
    }

    return httpsCallable<TranslateContentRequest, unknown>(
      this.functions,
      FUNCTION_NAME,
      { timeout: CALLABLE_TIMEOUT_MS }
    );
  }
}

export default ContentTranslationService;
