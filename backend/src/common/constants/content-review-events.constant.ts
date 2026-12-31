export const CONTENT_REVIEW_EVENTS = {
  REVIEWED: 'cms.content.reviewed',
  SUBMITTED: 'cms.content.submitted',
  ARCHIVE_CHANGED: 'cms.content.archive.changed',
} as const;

export enum ReviewedContentKind {
  LESSON = 'LESSON',
  ARTICLE = 'ARTICLE',
  TIMELINE = 'TIMELINE',
  REVISION = 'REVISION',
  LEARNING_PATH = 'LEARNING_PATH',
  CURRICULUM_TRACK = 'CURRICULUM_TRACK',
  QUIZ = 'QUIZ',
}

export enum ReviewDecision {
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

export interface ContentReviewedPayload {
  readonly kind: ReviewedContentKind;
  readonly decision: ReviewDecision;
  readonly contentId: string;
  readonly title: string;
  readonly authorId: string | null | undefined;
  readonly reviewerId?: string | null;
  readonly reason?: string | null;
  readonly linkUrl: string;
}

export interface ContentSubmittedPayload {
  readonly kind: ReviewedContentKind;
  readonly contentId: string;
  readonly title: string;
  readonly authorId: string | null | undefined;
  readonly linkUrl: string;
  readonly detail?: string;
}

export interface ContentArchiveChangedPayload {
  readonly kind: ReviewedContentKind;
  readonly archived: boolean;
  readonly contentId: string;
  readonly title: string;
  readonly authorId: string | null | undefined;
  readonly actorId?: string | null;
  readonly reason?: string | null;
  readonly linkUrl: string;
}
