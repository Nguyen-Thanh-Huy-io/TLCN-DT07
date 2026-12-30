import { ContentStatus } from '@/constants/enums';
import {
  canCmsAccess,
  CmsAction,
  CmsResource,
} from '@/services/auth/cms-rbac.policy';
import { USER_ROLE } from '@/services/auth/public-auth.service';
import type { ContentStatusValue } from '@/services/entities/article.service';
import type {
  TimelineItem,
  TimelineNodeItem,
} from '@/services/entities/topic.service';
import type { PickedTopic } from '@/features/topics/components/TopicEditor';
import type { validateTimelineEditor } from './timeline-editor-validation.util';

export enum TimelineEditorTab {
  CONTENT = 'CONTENT',
  MAP = 'MAP',
}

export enum TimelineSaveAction {
  DRAFT = 'DRAFT',
  PENDING_REVIEW = 'PENDING_REVIEW',
  PUBLISHED = 'PUBLISHED',
  SAVE = 'SAVE',
  ARCHIVE = 'ARCHIVE',
}

export const TIMELINE_SAVE_ERROR_TITLE = 'Lưu dòng thời gian thất bại';
export const TIMELINE_SAVE_FAILED_MSG = 'Lưu dòng thời gian thất bại.';

export type LinkedArticleDraft = { id: string; title: string };
export type NodeDraft = TimelineNodeItem & { key: string; linkedArticles: LinkedArticleDraft[] };

let keySeq = 0;
export const newKey = () => `n${++keySeq}`;

export const emptyNode = (): NodeDraft => ({
  key: newKey(),
  articleId: null,
  linkedArticles: [],
  title: '',
  description: null,
  imageUrl: null,
  dateText: null,
  year: null,
  month: null,
  day: null,
  endYear: null,
});

export const blankToNull = (v: string | null | undefined) => (v && v.trim() ? v.trim() : null);

export function resolveTimelineSaveAction(
  nextStatus?: ContentStatusValue,
  actionKey?: TimelineSaveAction,
): TimelineSaveAction {
  if (actionKey) return actionKey;
  if (nextStatus === ContentStatus.PENDING_REVIEW) {
    return TimelineSaveAction.PENDING_REVIEW;
  }
  if (nextStatus === ContentStatus.PUBLISHED) return TimelineSaveAction.PUBLISHED;
  if (nextStatus === ContentStatus.DRAFT) return TimelineSaveAction.DRAFT;
  return TimelineSaveAction.SAVE;
}

export function buildTimelineSavePayload(params: {
  title: string;
  topicId: string | null;
  slug: string;
  description: string;
  coverImageUrl: string;
  displayOrder: number;
  nextStatus?: ContentStatusValue;
  nodes: NodeDraft[];
}) {
  return {
    title: params.title.trim(),
    topicId: params.topicId,
    slug: blankToNull(params.slug) ?? undefined,
    description: blankToNull(params.description),
    coverImageUrl: blankToNull(params.coverImageUrl),
    displayOrder: Number(params.displayOrder) || 0,
    ...(params.nextStatus ? { status: params.nextStatus } : {}),
    nodes: params.nodes.map((n) => ({
      ...(n.id ? { id: n.id } : {}),
      articleId: n.linkedArticles[0]?.id ?? null,
      articleIds: n.linkedArticles.map((a) => a.id),
      title: n.title.trim(),
      description: blankToNull(n.description),
      imageUrl: blankToNull(n.imageUrl),
      dateText: blankToNull(n.dateText),
      year: n.year,
      month: n.month,
      day: n.day,
      endYear: n.endYear,
    })),
  };
}

export function formatBlockingValidationSummary(blockingErrors: readonly string[]): string {
  const firstErrors = blockingErrors.slice(0, 3).join(' ');
  return blockingErrors.length > 3
    ? `${firstErrors} (và ${blockingErrors.length - 3} lỗi khác).`
    : firstErrors;
}

export function buildSaveSuccessNotice(
  savedStatus: ContentStatusValue,
  hasTopic: boolean,
): string {
  if (savedStatus === ContentStatus.PUBLISHED) {
    return 'Đã xuất bản dòng thời gian.';
  }
  if (savedStatus === ContentStatus.PENDING_REVIEW) {
    return 'Đã gửi duyệt dòng thời gian. Quản trị nội dung khác sẽ kiểm duyệt và xuất bản.';
  }
  if (savedStatus === ContentStatus.DRAFT && !hasTopic) {
    return 'Đã lưu bản nháp. Bạn có thể mở tab "Bản đồ địa danh" để gắn ghim và ranh giới (dữ liệu bản đồ lưu độc lập). Chủ đề / Thời kỳ chỉ bắt buộc trước khi xuất bản.';
  }
  return 'Đã lưu dòng thời gian.';
}

export function resolvePickedTopic(detail: TimelineItem): PickedTopic | null {
  return detail.topic
    ? { id: detail.topic.id, name: detail.topic.name, slug: detail.topic.slug }
    : null;
}

function collectNodeArticleTitles(titles: Map<string, string>, node: TimelineNodeItem): void {
  for (const link of node.articles ?? []) {
    if (link?.article?.id && link.article.title) {
      titles.set(link.article.id, link.article.title);
    }
  }
  if (node.article?.id && node.article.title) {
    titles.set(node.article.id, node.article.title);
  }
}

function buildKnownArticleTitles(
  previousDrafts?: readonly NodeDraft[],
  referenceNodes?: readonly TimelineNodeItem[],
): Map<string, string> {
  const titles = new Map<string, string>();
  for (const draft of previousDrafts ?? []) {
    for (const art of draft.linkedArticles) {
      if (art.id && art.title) titles.set(art.id, art.title);
    }
  }
  for (const node of referenceNodes ?? []) {
    collectNodeArticleTitles(titles, node);
  }
  return titles;
}

function resolveLinkedArticleDrafts(
  node: TimelineNodeItem,
  prevDraft: NodeDraft | undefined,
  knownTitles: ReadonlyMap<string, string>,
): LinkedArticleDraft[] {
  const localTitles = new Map(knownTitles);
  collectNodeArticleTitles(localTitles, node);

  if (Array.isArray(node.articleIds) && node.articleIds.length > 0) {
    return node.articleIds
      .filter((id): id is string => Boolean(id))
      .map((id) => ({
        id,
        title: localTitles.get(id) ?? `Bài viết (${id.slice(0, 8)})`,
      }));
  }

  const fromJoin = (node.articles ?? [])
    .filter((l) => Boolean(l?.article?.id))
    .map((l) => ({ id: l.article.id, title: l.article.title }));
  if (fromJoin.length > 0) return fromJoin;

  if (node.article?.id) {
    return [{ id: node.article.id, title: node.article.title }];
  }

  if (
    node.articles === undefined &&
    node.article === undefined &&
    node.articleIds === undefined &&
    prevDraft
  ) {
    return prevDraft.linkedArticles;
  }

  return [];
}

export function mapTimelineNodesToDrafts(
  items: readonly TimelineNodeItem[] | undefined,
  previousDrafts?: readonly NodeDraft[],
  referenceNodes?: readonly TimelineNodeItem[],
): NodeDraft[] {
  const knownTitles = buildKnownArticleTitles(previousDrafts, referenceNodes);
  return (items ?? []).map((n, idx) => {
    const prevDraft =
      (n.id ? previousDrafts?.find((prev) => prev.id === n.id) : undefined) ??
      previousDrafts?.[idx];
    const linkedArticles = resolveLinkedArticleDrafts(n, prevDraft, knownTitles);
    return { ...n, key: prevDraft?.key ?? newKey(), linkedArticles };
  });
}

export function countVisibleNodeErrors(
  nodes: readonly NodeDraft[],
  nodesByKey: ReturnType<typeof validateTimelineEditor>['nodesByKey'],
  submitted: boolean,
  touchedFields: Readonly<Record<string, boolean>>,
  publishAttempted = false,
): number {
  return nodes.reduce((sum, n) => {
    const nv = nodesByKey[n.key];
    if (!nv) return sum;
    const titleErr =
      submitted || touchedFields[`nodeTitle:${n.key}`] ? nv.errors.title : undefined;
    const publishDateErr = publishAttempted ? nv.publishDateError : null;
    return (
      sum +
      [
        titleErr,
        nv.errors.year,
        nv.errors.endYear,
        nv.errors.month,
        nv.errors.day,
        nv.errors.imageUrl,
        publishDateErr,
      ].filter(Boolean).length
    );
  }, 0);
}

export function getSaveButtonLabel(isPublished: boolean): string {
  return isPublished ? 'Lưu thay đổi' : 'Lưu bản nháp';
}

export function buildUpdateToastSuccess(
  resolvedAction: TimelineSaveAction,
  fallbackMessage: string,
): { title: string; message: string } {
  const title =
    resolvedAction === TimelineSaveAction.PUBLISHED
      ? 'Đã xuất bản dòng thời gian'
      : resolvedAction === TimelineSaveAction.PENDING_REVIEW
        ? 'Đã gửi duyệt dòng thời gian'
        : 'Đã lưu dòng thời gian';
  return {
    title,
    message: fallbackMessage,
  };
}

export function resolveCanEditTimeline(params: {
  isEditMode: boolean;
  role?: string | null;
  isReviewer?: boolean;
  isSuperAdmin?: boolean;
  currentUserId: string | null;
  authorId: string | null;
}): boolean {
  const effectiveRole =
    params.role ??
    (params.isSuperAdmin
      ? USER_ROLE.SUPERADMIN
      : params.isReviewer
        ? USER_ROLE.ADMIN
        : USER_ROLE.MODERATOR);
  const actor = { id: params.currentUserId, role: effectiveRole };
  if (!params.isEditMode) {
    return canCmsAccess(actor, CmsAction.CREATE, CmsResource.TIMELINE);
  }
  return canCmsAccess(actor, CmsAction.EDIT, CmsResource.TIMELINE, {
    createdBy: params.authorId,
  });
}
