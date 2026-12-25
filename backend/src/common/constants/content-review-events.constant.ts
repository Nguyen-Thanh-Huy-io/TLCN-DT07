export const CONTENT_REVIEW_EVENTS = {
  REVIEWED: 'cms.content.reviewed',
} as const;

export enum ReviewedContentKind {
  LESSON = 'LESSON',
  ARTICLE = 'ARTICLE',
  TIMELINE = 'TIMELINE',
  REVISION = 'REVISION',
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
