import CommunityComment from '@/model/community/CommunityComment';
import CommunityPost from '@/model/community/CommunityPost';
import PublicTrip from '@/model/trip-exchange/PublicTrip';
import TranslationTargetType from './TranslationTargetType';

// 서버에 보내는 문서 참조(TR-4). 글은 보내지 않는다 — 함수가 Firestore에서 직접 읽는다.
export type TranslationTarget =
  | { readonly type: TranslationTargetType.CommunityPost; readonly postId: string }
  | {
      readonly type: TranslationTargetType.CommunityComment;
      readonly postId: string;
      readonly commentId: string;
    }
  | { readonly type: TranslationTargetType.Trip; readonly bagId: string }
  | {
      readonly type: TranslationTargetType.TripComment;
      readonly bagId: string;
      readonly commentId: string;
    }
  | {
      readonly type: TranslationTargetType.GearComment;
      readonly gearId: string;
      readonly commentId: string;
      // 답글일 때만.
      readonly parentId?: string;
    };

/** 번역할 콘텐츠 하나 — 참조와, 지금 화면이 들고 있는 원문(필드 키 → 원문, 빈 값은 뺀다). */
export interface TranslatableContent {
  readonly target: TranslationTarget;
  readonly fields: Readonly<Record<string, string>>;
}

// 응답 `fields`의 키(TR-4).
export const TRANSLATION_TITLE_FIELD = 'title';
export const TRANSLATION_BODY_FIELD = 'body';
export const TRANSLATION_BAG_NAME_FIELD = 'bagName';
export const TRANSLATION_NAME_FIELD = 'name';

export const getPollOptionTranslationField = (optionId: string): string => {
  return `poll.${optionId}`;
};

const createContent = (
  target: TranslationTarget,
  entries: (readonly [string, string | undefined])[]
): TranslatableContent => {
  const fields: Record<string, string> = {};

  entries.forEach(([key, text]) => {
    if (text && text.trim()) {
      fields[key] = text;
    }
  });

  return { target, fields };
};

export const createCommunityPostContent = (
  post: CommunityPost
): TranslatableContent => {
  return createContent(
    { type: TranslationTargetType.CommunityPost, postId: post.getId() },
    [
      [TRANSLATION_TITLE_FIELD, post.getTitle()],
      [TRANSLATION_BODY_FIELD, post.getBody()],
      ...(post.getPoll()?.options ?? []).map(
        option =>
          [getPollOptionTranslationField(option.id), option.text] as const
      ),
      [TRANSLATION_BAG_NAME_FIELD, post.getBagSnapshot()?.name],
    ]
  );
};

export const createCommunityCommentContent = (
  postId: string,
  comment: CommunityComment
): TranslatableContent => {
  return createContent(
    {
      type: TranslationTargetType.CommunityComment,
      postId,
      commentId: comment.getId(),
    },
    [[TRANSLATION_BODY_FIELD, comment.getBody()]]
  );
};

export const createTripContent = (trip: PublicTrip): TranslatableContent => {
  return createContent(
    { type: TranslationTargetType.Trip, bagId: trip.getId() },
    [[TRANSLATION_NAME_FIELD, trip.getName()]]
  );
};

export const createTripCommentContent = (
  bagId: string,
  comment: CommunityComment
): TranslatableContent => {
  return createContent(
    {
      type: TranslationTargetType.TripComment,
      bagId,
      commentId: comment.getId(),
    },
    [[TRANSLATION_BODY_FIELD, comment.getBody()]]
  );
};

export const createGearCommentContent = (
  gearId: string,
  comment: {
    readonly id: string;
    readonly content: string;
    // 문서에는 최상위 리뷰의 `parentId`가 null로 들어 있다.
    readonly parentId?: string | null;
  }
): TranslatableContent => {
  return createContent(
    {
      type: TranslationTargetType.GearComment,
      gearId,
      commentId: comment.id,
      ...(comment.parentId ? { parentId: comment.parentId } : {}),
    },
    [[TRANSLATION_BODY_FIELD, comment.content]]
  );
};
