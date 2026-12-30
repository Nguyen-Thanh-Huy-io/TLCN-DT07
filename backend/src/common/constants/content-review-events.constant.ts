export const CONTENT_REVIEW_EVENTS = {
  REVIEWED: 'cms.content.reviewed',
  SUBMITTED: 'cms.content.submitted',
} as const;

export enum ReviewedContentKind {
  LESSON = 'LESSON',
  ARTICLE = 'ARTICLE',
  TIMELINE = 'TIMELINE',
  REVISION = 'REVISION',
  LEARNING_PATH = 'LEARNING_PATH',
  CURRICULUM_TRACK = 'CURRICULUM_TRACK',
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
