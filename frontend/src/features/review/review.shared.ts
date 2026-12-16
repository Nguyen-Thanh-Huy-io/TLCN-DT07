import { ContentStatus } from '@/constants/enums';
import { getInitials } from '@/utils/common';

export interface ReviewPost {
  id: string;
  title: string;
  summary: string;
  author: string;
  createdAt: string;
  status: ReviewTabState;
  rawStatus: string;
  rejectionReason?: string | null;
}

export interface ContentBlockData {
  id?: string;
  type?: string;
  kind?: string;
  heading?: string;
  text?: string;
  caption?: string;
  imageUrl?: string;
}

export interface ArticleReferenceData {
  id?: string;
  title?: string;
  source?: string;
  url?: string;
}

export interface ReviewConfirmAction {
  type: ContentStatus.PUBLISHED | ContentStatus.REJECTED;
  item: ReviewPost;
}

export enum ReviewTabState {
  PENDING = 'Chờ duyệt',
  APPROVED = 'Đã duyệt',
  REJECTED = 'Bị từ chối',
}

export enum NoticeTone {
  OK = 'ok',
  ERROR = 'error',
}

export const STATUS_LABELS: Record<string, ReviewTabState> = {
  [ContentStatus.PENDING_REVIEW]: ReviewTabState.PENDING,
  [ContentStatus.PUBLISHED]: ReviewTabState.APPROVED,
  [ContentStatus.REJECTED]: ReviewTabState.REJECTED,
};

export const REVIEW_TAB_STATUS: Record<ReviewTabState, ContentStatus> = {
  [ReviewTabState.PENDING]: ContentStatus.PENDING_REVIEW,
  [ReviewTabState.APPROVED]: ContentStatus.PUBLISHED,
  [ReviewTabState.REJECTED]: ContentStatus.REJECTED,
};

export const REVIEW_TABS = [
  ReviewTabState.PENDING,
  ReviewTabState.APPROVED,
  ReviewTabState.REJECTED,
] as const;

export const BLOCK_TYPE_IMAGE = 'image';
export const BORDER_COLOR_LIGHT = '#e5e7eb';
export const BORDER_LIGHT = `1px solid ${BORDER_COLOR_LIGHT}`;

const UNKNOWN_CREATOR_MARK = '—';
const UNKNOWN_CREATOR_LABEL = 'Không rõ';

export const creatorLabel = (name: string | undefined): string =>
  name && name !== UNKNOWN_CREATOR_MARK ? name : UNKNOWN_CREATOR_LABEL;

export const REVIEW_PAGE_LIMIT_OPTIONS = [20, 50, 100] as const;

export function parseReviewSubTab(raw: string | null): ReviewTabState {
  if (!raw) return ReviewTabState.PENDING;
  return REVIEW_TABS.find((t) => t === raw) ?? ReviewTabState.PENDING;
}

export function parseReviewPageLimit(raw: string | null): number {
  if (!raw) return REVIEW_PAGE_LIMIT_OPTIONS[0];
  const parsed = Number.parseInt(raw, 10);
  return REVIEW_PAGE_LIMIT_OPTIONS.includes(parsed as (typeof REVIEW_PAGE_LIMIT_OPTIONS)[number])
    ? parsed
    : REVIEW_PAGE_LIMIT_OPTIONS[0];
}

export const creatorInitials = (label: string): string =>
  label === UNKNOWN_CREATOR_LABEL ? '?' : getInitials(label);
