'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ExternalLink,
  MapPin,
  Plus,
  Save,
  Search,
  Send,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { APP_ROUTES } from '@/constants/routes';
import { ContentStatus } from '@/constants/enums';
import { extractErrorMessage, UploadApiService } from '@/services/api';
import { useAuthSession } from '@/services/auth/use-auth-session';
import { isTaxonomyManagerRole, PublicAuthService } from '@/services/auth/public-auth.service';
import { ArticleApiService, type ArticleItem, type ContentStatusValue } from '@/services/entities/article.service';
import {
  ContentRevisionApiService,
  isRevisionPending,
  type ContentRevisionItem,
  type RevisionContentType,
} from '@/services/entities/content-revision.service';
import {
  TimelineApiService,
  type TimelineItem,
  type TimelineNodeItem,
} from '@/services/entities/topic.service';
import { PUBLIC_ROUTES } from '@/services/public/public-content.service';
import { EditorRevisionBanner } from '@/features/revisions/RevisionPanels';
import { StatusPill, YearInput } from '@/features/articles/components/ArticleList';
import { ArchiveStatusButton } from '@/components/common/CommonUi';
import { appToast } from '@/components/common/AppToastHost';
import { LoadingButton, LoadingButtonVariant } from '@/components/common/LoadingButton';
import { useSmartBack } from '@/hooks/useSmartBack';
import { RETURN_TO_QUERY_PARAM, buildUrlWithReturnTo, readCurrentSearchParams } from '@/utils/navigation-state.util';
import { TopicApiService } from '@/services/entities/topic.service';
import { TopicPicker, type PickedTopic } from '@/features/topics/components/TopicEditor';
import { TopicCoverImagePicker } from '@/features/topics/components/TopicCoverImagePicker';
import { validateTimelineEditor } from '../utils/timeline-editor-validation.util';
import {
  TimelineMapPinsTab,
  type TimelineNodeReference,
} from './TimelineMapPinsTab';

enum TimelineEditorTab {
  CONTENT = 'CONTENT',
  MAP = 'MAP',
}

function resolveTimelineSaveAction(
  nextStatus?: ContentStatusValue,
  actionKey?: TimelineSaveAction,
): TimelineSaveAction {
  if (actionKey) return actionKey;
  if (nextStatus === ContentStatus.PUBLISHED) return TimelineSaveAction.PUBLISHED;
  if (nextStatus === ContentStatus.PENDING_REVIEW) return TimelineSaveAction.PENDING_REVIEW;
  if (nextStatus === ContentStatus.DRAFT) return TimelineSaveAction.DRAFT;
  return TimelineSaveAction.SAVE;
}

function buildTimelineSavePayload(params: {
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

function formatBlockingValidationSummary(blockingErrors: readonly string[]): string {
  const firstErrors = blockingErrors.slice(0, 3).join(' ');
  return blockingErrors.length > 3
    ? `${firstErrors} (và ${blockingErrors.length - 3} lỗi khác).`
    : firstErrors;
}

function buildSaveSuccessNotice(savedStatus: ContentStatusValue, hasTopic: boolean): string {
  if (savedStatus === ContentStatus.DRAFT && !hasTopic) {
    return 'Đã lưu bản nháp. Bạn có thể mở tab "Bản đồ địa danh" để gắn ghim và ranh giới (dữ liệu bản đồ lưu độc lập). Chủ đề / Thời kỳ chỉ bắt buộc trước khi xuất bản.';
  }
  return 'Đã lưu dòng thời gian.';
}

function NodeArticleSearchBox({
  onPick,
  placeholder = 'Tìm và thêm bài viết vào mốc...',
}: {
  onPick: (article: ArticleItem) => void;
  placeholder?: string;
}) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState<ArticleItem[]>([]);
  const [loading, setLoading] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        setResults((await ArticleApiService.list({ search: query.trim() || undefined, limit: 10, sort: 'title' })).items);
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [query, open]);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('mousedown', close);
    return () => window.removeEventListener('mousedown', close);
  }, []);

  return (
    <div ref={boxRef} className="relative">
      <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2">
        <Search size={14} className="text-slate-400" />
        <input
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          placeholder={placeholder}
          className="w-full text-sm outline-none"
        />
      </div>
      {open && (
        <ul className="absolute z-20 mt-1 max-h-64 w-full overflow-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
          {loading && <li className="px-3 py-2 text-sm text-slate-500">Đang tìm…</li>}
          {!loading && results.length === 0 && <li className="px-3 py-2 text-sm text-slate-500">Không có bài viết phù hợp.</li>}
          {results.map((a) => (
            <li key={a.id}>
              <button
                type="button"
                onClick={() => {
                  onPick(a);
                  setOpen(false);
                  setQuery('');
                }}
                className="flex w-full flex-col items-start px-3 py-2 text-left hover:bg-slate-50"
              >
                <span className="text-sm font-medium text-slate-800">{a.title}</span>
                <span className="text-xs text-slate-500">
                  {[a.category?.name, a.dateText || a.startYear, a.status !== ContentStatus.PUBLISHED ? 'chưa xuất bản' : null]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Mốc trong form — `key` cục bộ để React giữ đúng ô khi đổi thứ tự. */
type LinkedArticleDraft = { id: string; title: string };
type NodeDraft = TimelineNodeItem & { key: string; linkedArticles: LinkedArticleDraft[] };

let keySeq = 0;
const newKey = () => `n${++keySeq}`;

const emptyNode = (): NodeDraft => ({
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

const blankToNull = (v: string | null | undefined) => (v && v.trim() ? v.trim() : null);

const TIMELINE_REVISION_TYPE: RevisionContentType = 'TIMELINE';
const TIMELINE_REVISION_PENDING_NOTICE =
  'Đã gửi bản đề xuất chỉnh sửa. Bản công khai giữ nguyên tới khi người duyệt chấp thuận.';

function resolveTimelineDraftState(
  fetched: TimelineItem,
  open: { revision: ContentRevisionItem; draft: TimelineItem } | null,
  isReviewer: boolean,
): { detail: TimelineItem; pending: ContentRevisionItem | null } {
  if (fetched.status !== ContentStatus.PUBLISHED || !open) {
    return { detail: fetched, pending: null };
  }
  const resolvedDraft =
    open.draft && typeof open.draft === 'object' && !Array.isArray(open.draft)
      ? { ...fetched, ...open.draft }
      : fetched;
  return {
    detail: isReviewer ? fetched : resolvedDraft,
    pending: open.revision ?? null,
  };
}

function resolvePickedTopic(detail: TimelineItem, fetched: TimelineItem): PickedTopic | null {
  if (!detail.topicId) {
    return detail.topic ? { id: detail.topic.id, name: detail.topic.name, slug: detail.topic.slug } : null;
  }
  if (detail.topic?.id === detail.topicId) {
    return { id: detail.topic.id, name: detail.topic.name, slug: detail.topic.slug };
  }
  if (fetched.topic?.id === detail.topicId) {
    return { id: fetched.topic.id, name: fetched.topic.name, slug: fetched.topic.slug };
  }
  return { id: detail.topicId, name: 'Chủ đề trong bản sửa chờ duyệt' };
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

function mapTimelineNodesToDrafts(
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

enum TimelineSaveAction {
  DRAFT = 'DRAFT',
  PENDING_REVIEW = 'PENDING_REVIEW',
  PUBLISHED = 'PUBLISHED',
  SAVE = 'SAVE',
  ARCHIVE = 'ARCHIVE',
}

const TIMELINE_SAVE_ERROR_TITLE = 'Lưu dòng thời gian thất bại';
const TIMELINE_SAVE_FAILED_MSG = 'Lưu dòng thời gian thất bại.';

function countVisibleNodeErrors(
  nodes: readonly NodeDraft[],
  nodesByKey: ReturnType<typeof validateTimelineEditor>['nodesByKey'],
  submitted: boolean,
  touchedFields: Readonly<Record<string, boolean>>,
): number {
  return nodes.reduce((sum, n) => {
    const nv = nodesByKey[n.key];
    if (!nv) return sum;
    const titleErr =
      submitted || touchedFields[`nodeTitle:${n.key}`] ? nv.errors.title : undefined;
    return (
      sum +
      [
        titleErr,
        nv.errors.year,
        nv.errors.endYear,
        nv.errors.month,
        nv.errors.day,
        nv.errors.imageUrl,
      ].filter(Boolean).length
    );
  }, 0);
}

function TimelineEditorTabBar({
  activeTab,
  nodeCount,
  onChangeTab,
}: {
  activeTab: TimelineEditorTab;
  nodeCount: number;
  onChangeTab: (tab: TimelineEditorTab) => void;
}) {
  return (
    <div className="mb-5 flex flex-wrap gap-2 border-b border-slate-200 pb-3">
      <button
        type="button"
        onClick={() => onChangeTab(TimelineEditorTab.CONTENT)}
        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-semibold transition ${
          activeTab === TimelineEditorTab.CONTENT
            ? 'bg-[#7A1F24] text-white shadow-xs'
            : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
        }`}
      >
        Thông tin &amp; Mốc thời gian
      </button>
      <button
        type="button"
        onClick={() => onChangeTab(TimelineEditorTab.MAP)}
        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-semibold transition ${
          activeTab === TimelineEditorTab.MAP
            ? 'bg-[#7A1F24] text-white shadow-xs'
            : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
        }`}
      >
        <MapPin size={14} /> Bản đồ địa danh
        {nodeCount === 0 && (
          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
            Chưa có mốc
          </span>
        )}
      </button>
    </div>
  );
}

function getSaveButtonLabel(isPublished: boolean, isReviewer: boolean): string {
  if (!isPublished) return 'Lưu nháp';
  return isReviewer ? 'Lưu thay đổi' : 'Gửi bản sửa';
}

function buildUpdateToastSuccess(
  result: unknown,
  resolvedAction: TimelineSaveAction,
  fallbackMessage: string,
): { title: string; message: string } {
  if (isRevisionPending(result)) {
    return {
      title: 'Đã gửi bản đề xuất chỉnh sửa',
      message: result.message || TIMELINE_REVISION_PENDING_NOTICE,
    };
  }
  return {
    title:
      resolvedAction === TimelineSaveAction.PUBLISHED
        ? 'Đã xuất bản dòng thời gian'
        : 'Đã lưu dòng thời gian',
    message: fallbackMessage,
  };
}

function TimelineEditorToolbar({
  title,
  timelineId,
  status,
  savedSlug,
  isArchived,
  isReviewer,
  saving,
  savingAction,
  onBack,
  onSave,
}: {
  title: string;
  timelineId?: string;
  status: ContentStatusValue;
  savedSlug: string | null;
  isArchived: boolean;
  isReviewer: boolean;
  saving: boolean;
  savingAction: TimelineSaveAction | null;
  onBack: () => void;
  onSave: (nextStatus?: ContentStatusValue, actionKey?: TimelineSaveAction) => void;
}) {
  const isPublished = status === ContentStatus.PUBLISHED;
  return (
    <div className="sticky top-2 z-20 mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white/95 px-4 py-3 shadow-xs backdrop-blur-sm">
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
        >
          <ArrowLeft size={14} /> Dòng thời gian
        </button>
        <h1 className="min-w-0 truncate text-base font-bold text-slate-900 sm:text-lg">
          {title || 'Dòng thời gian mới'}
        </h1>
        {timelineId && <StatusPill status={status} />}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {savedSlug && isPublished && (
          <a
            href={PUBLIC_ROUTES.TIMELINE(savedSlug)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <ExternalLink size={14} /> Xem công khai
          </a>
        )}
        {!isArchived && (
          <>
            <LoadingButton
              variant={isPublished ? LoadingButtonVariant.PRIMARY : LoadingButtonVariant.SECONDARY}
              loading={savingAction === TimelineSaveAction.SAVE || savingAction === TimelineSaveAction.DRAFT}
              loadingText="Đang lưu..."
              disabled={saving}
              icon={<Save size={15} />}
              onClick={() =>
                onSave(
                  isPublished ? undefined : ContentStatus.DRAFT,
                  isPublished ? TimelineSaveAction.SAVE : TimelineSaveAction.DRAFT,
                )
              }
              className="!h-9 !text-xs sm:!text-sm"
            >
              {getSaveButtonLabel(isPublished, isReviewer)}
            </LoadingButton>
            {!isReviewer && !isPublished && status !== ContentStatus.PENDING_REVIEW && (
              <LoadingButton
                variant={LoadingButtonVariant.PRIMARY}
                loading={savingAction === TimelineSaveAction.PENDING_REVIEW}
                loadingText="Đang gửi..."
                disabled={saving}
                icon={<Send size={15} />}
                onClick={() => onSave(ContentStatus.PENDING_REVIEW, TimelineSaveAction.PENDING_REVIEW)}
                className="!h-9 !text-xs sm:!text-sm"
              >
                Gửi duyệt
              </LoadingButton>
            )}
            {isReviewer && !isPublished && (
              <LoadingButton
                variant={LoadingButtonVariant.PRIMARY}
                loading={savingAction === TimelineSaveAction.PUBLISHED}
                loadingText="Đang xuất bản..."
                disabled={saving}
                icon={<Upload size={15} />}
                onClick={() => onSave(ContentStatus.PUBLISHED, TimelineSaveAction.PUBLISHED)}
                className="!h-9 !text-xs sm:!text-sm"
              >
                Xuất bản
              </LoadingButton>
            )}
            {isReviewer && isPublished && (
              <LoadingButton
                variant={LoadingButtonVariant.SECONDARY}
                loading={savingAction === TimelineSaveAction.DRAFT}
                loadingText="Đang chuyển..."
                disabled={saving}
                onClick={() => onSave(ContentStatus.DRAFT, TimelineSaveAction.DRAFT)}
                className="!h-9 !text-xs sm:!text-sm"
              >
                Chuyển về nháp
              </LoadingButton>
            )}
          </>
        )}
        {timelineId && (
          <ArchiveStatusButton
            status={status}
            isReviewer={isReviewer}
            disabled={saving}
            loading={savingAction === TimelineSaveAction.ARCHIVE}
            onChangeStatus={(next) => onSave(next, TimelineSaveAction.ARCHIVE)}
          />
        )}
      </div>
    </div>
  );
}

export function TimelineEditor({ timelineId }: { timelineId?: string }) {
  const router = useRouter();
  const user = useAuthSession();
  const isReviewer = Boolean(user && isTaxonomyManagerRole(user.role));

  const [title, setTitle] = useState('');
  const [topic, setTopic] = useState<PickedTopic | null>(null);
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [coverImageUrl, setCoverImageUrl] = useState('');
  const [displayOrder, setDisplayOrder] = useState(0);
  const [status, setStatus] = useState<ContentStatusValue>(ContentStatus.DRAFT);
  const [savedSlug, setSavedSlug] = useState<string | null>(null);
  const [nodes, setNodes] = useState<NodeDraft[]>([]);
  const [pendingRevision, setPendingRevision] = useState<ContentRevisionItem | null>(null);
  const [revisionNotice, setRevisionNotice] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState<string | null>(null);
  const [author, setAuthor] = useState<TimelineItem['author']>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [loading, setLoading] = useState(Boolean(timelineId));
  const [savingAction, setSavingAction] = useState<TimelineSaveAction | null>(null);
  const saving = savingAction !== null;
  const goBack = useSmartBack(APP_ROUTES.TIMELINES.LIST);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [publishAttempted, setPublishAttempted] = useState(false);
  const [touchedFields, setTouchedFields] = useState<Record<string, boolean>>({});
  const [activeTab, setActiveTab] = useState<TimelineEditorTab>(TimelineEditorTab.CONTENT);

  const markTouched = useCallback((fieldKey: string) => {
    setTouchedFields((prev) => (prev[fieldKey] ? prev : { ...prev, [fieldKey]: true }));
  }, []);

  const validation = useMemo(
    () => validateTimelineEditor({ title, slug, topic, nodes }),
    [title, slug, topic, nodes],
  );

  const timelineNodeRefs: TimelineNodeReference[] = useMemo(
    () =>
      nodes
        .filter((n) => n.title.trim().length > 0)
        .map((n) => ({
          key: n.key,
          id: n.id,
          title: n.title.trim(),
          dateText: n.dateText ?? null,
          year: n.year ?? null,
          month: n.month ?? null,
          day: n.day ?? null,
          endYear: n.endYear ?? null,
          description: n.description ?? null,
          firstArticle: n.linkedArticles[0]
            ? { id: n.linkedArticles[0].id, title: n.linkedArticles[0].title }
            : null,
        })),
    [nodes],
  );

  const load = useCallback(async (id: string) => {
    setLoading(true);
    setError(null);
    try {
      const [fetched, openDraft] = await Promise.all([
        TimelineApiService.get(id),
        ContentRevisionApiService.openDraft<TimelineItem>(TIMELINE_REVISION_TYPE, id).catch(() => null),
      ]);
      const { detail, pending } = resolveTimelineDraftState(
        fetched,
        openDraft,
        isTaxonomyManagerRole(PublicAuthService.getCurrentUser()?.role),
      );
      setPendingRevision(pending);
      setRejectionReason(fetched.rejectionReason ?? null);
      setAuthor(fetched.author ?? null);
      setTitle(detail.title);
      setTopic(resolvePickedTopic(detail, fetched));
      setSlug(detail.slug ?? fetched.slug);
      setSavedSlug(fetched.slug);
      setDescription(detail.description ?? '');
      setCoverImageUrl(detail.coverImageUrl ?? '');
      setDisplayOrder(detail.displayOrder ?? fetched.displayOrder);
      setStatus(detail.status ?? fetched.status);
      setNodes(mapTimelineNodesToDrafts(detail.nodes, undefined, fetched.nodes));
    } catch (err) {
      setError(extractErrorMessage(err, 'Không tải được dòng thời gian.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (timelineId) {
      queueMicrotask(() => {
        void load(timelineId);
      });
      return;
    }
    const preselectTopicId = readCurrentSearchParams().get('topicId');
    if (preselectTopicId) {
      void TopicApiService.getTopicById(preselectTopicId)
        .then((t) => setTopic({ id: t.id, name: t.name }))
        .catch(() => {});
    }
  }, [timelineId, load, reloadKey]);

  const updateNode = (key: string, patch: Partial<NodeDraft>) =>
    setNodes((list) => list.map((n) => (n.key === key ? { ...n, ...patch } : n)));

  const move = (index: number, delta: number) =>
    setNodes((list) => {
      const target = index + delta;
      if (target < 0 || target >= list.length) return list;
      const next = [...list];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });

  /** Sắp mốc theo năm (mốc chưa có năm giữ cuối) — tiện khi nhập lộn xộn. */
  const sortByYear = () =>
    setNodes((list) =>
      [...list].sort((a, b) => (a.year ?? Infinity) - (b.year ?? Infinity) || (a.month ?? 0) - (b.month ?? 0) || (a.day ?? 0) - (b.day ?? 0)),
    );

  const save = async (nextStatus?: ContentStatusValue, actionKey?: TimelineSaveAction) => {
    setSubmitted(true);
    const publishing = nextStatus === ContentStatus.PUBLISHED;
    setPublishAttempted(publishing);
    if (validation.hasBlockingErrors) {
      return setError(formatBlockingValidationSummary(validation.blockingErrors));
    }
    if (publishing && validation.publishTopicError) {
      return setError(validation.publishTopicError);
    }

    const resolvedAction = resolveTimelineSaveAction(nextStatus, actionKey);
    setSavingAction(resolvedAction);
    setError(null);
    setNotice(null);
    const payload = buildTimelineSavePayload({
      title,
      topicId: topic?.id ?? null,
      slug,
      description,
      coverImageUrl,
      displayOrder,
      nextStatus,
      nodes,
    });
    try {
      if (!timelineId) {
        const created = await appToast.promise(
          TimelineApiService.create({ ...payload, status: nextStatus ?? ContentStatus.DRAFT }),
          {
            loading: { title: 'Đang tạo dòng thời gian...' },
            success: { title: 'Đã tạo dòng thời gian', message: payload.title },
            error: (err) => ({
              title: TIMELINE_SAVE_ERROR_TITLE,
              message: extractErrorMessage(err, TIMELINE_SAVE_FAILED_MSG),
            }),
          },
        );
        const returnTo = readCurrentSearchParams().get(RETURN_TO_QUERY_PARAM);
        router.replace(buildUrlWithReturnTo(APP_ROUTES.TIMELINES.DETAIL(created.id), returnTo));
        return;
      }
      const saved = await appToast.promise(TimelineApiService.update(timelineId, payload), {
        loading: {
          title:
            resolvedAction === TimelineSaveAction.ARCHIVE
              ? 'Đang cập nhật trạng thái lưu trữ...'
              : 'Đang lưu dòng thời gian...',
        },
        success: (result) =>
          buildUpdateToastSuccess(result, resolvedAction, savedSlug ?? payload.title),
        error: (err) => ({
          title: TIMELINE_SAVE_ERROR_TITLE,
          message: extractErrorMessage(err, TIMELINE_SAVE_FAILED_MSG),
        }),
      });
      if (isRevisionPending(saved)) {
        setPendingRevision(saved.revision);
        setRevisionNotice(saved.message || TIMELINE_REVISION_PENDING_NOTICE);
        setError(null);
        setNotice(null);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      setStatus(saved.status);
      setSavedSlug(saved.slug);
      setRejectionReason(saved.rejectionReason ?? null);
      if (saved.author !== undefined) {
        setAuthor(saved.author ?? null);
      }
      setRevisionNotice(null);
      if (Array.isArray(saved.nodes)) {
        setNodes((prev) => mapTimelineNodesToDrafts(saved.nodes, prev));
      }
      setNotice(buildSaveSuccessNotice(saved.status, Boolean(topic)));
    } catch (err) {
      setError(extractErrorMessage(err, TIMELINE_SAVE_FAILED_MSG));
    } finally {
      setSavingAction(null);
    }
  };

  if (loading) return <div className="p-10 text-center text-slate-500">Đang tải…</div>;

  const input = 'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-slate-400';
  const inputError = 'w-full rounded-lg border border-red-400 bg-red-50/40 px-3 py-2 text-sm text-slate-800 outline-none focus:border-red-500';
  const label = 'mb-1 block text-xs font-bold uppercase tracking-wide text-slate-600';
  const showTitleError = (submitted || touchedFields.title) ? validation.titleError : null;
  const showPublishTopicError = publishAttempted ? validation.publishTopicError : null;
  const lockedForEditor = status === ContentStatus.PUBLISHED && !isReviewer;
  const isArchived = status === ContentStatus.ARCHIVED;
  const isEditMode = Boolean(timelineId);

  return (
    <div
      className={
        activeTab === TimelineEditorTab.MAP
          ? 'w-full max-w-none px-4 py-5 sm:px-6'
          : 'mx-auto w-full max-w-[1440px] px-4 py-5 sm:px-6'
      }
    >
      <TimelineEditorToolbar
        title={title}
        timelineId={timelineId}
        status={status}
        savedSlug={savedSlug}
        isArchived={isArchived}
        isReviewer={isReviewer}
        saving={saving}
        savingAction={savingAction}
        onBack={goBack}
        onSave={(nextStatus, actionKey) => void save(nextStatus, actionKey)}
      />

      {isEditMode && author && (
        <div className="-mt-3 mb-4 flex items-center gap-2 px-1 text-xs text-slate-500">
          <span>
            Người tạo:{' '}
            <span className="font-semibold text-slate-700">
              {author.fullName || author.username}
            </span>
          </span>
        </div>
      )}

      {isEditMode && (
        <EditorRevisionBanner
          type={TIMELINE_REVISION_TYPE}
          contentId={timelineId}
          status={status}
          pending={pendingRevision}
          notice={revisionNotice}
          onChanged={(message) => {
            setRevisionNotice(message);
            setReloadKey((k) => k + 1);
          }}
        />
      )}
      {isEditMode && status === ContentStatus.DRAFT && rejectionReason && (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle size={16} className="mt-0.5 shrink-0 text-rose-600" />
            <div className="min-w-0">
              <strong className="block font-bold">Lý do từ chối từ Người duyệt:</strong>
              <p className="mt-1 whitespace-pre-line">{rejectionReason}</p>
            </div>
          </div>
        </div>
      )}
      {error && <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {notice && status !== ContentStatus.PUBLISHED && (
        <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</div>
      )}

      {timelineId && (
        <TimelineEditorTabBar
          activeTab={activeTab}
          nodeCount={nodes.length}
          onChangeTab={setActiveTab}
        />
      )}

      {timelineId && activeTab === TimelineEditorTab.MAP ? (
        <TimelineMapPinsTab
          timelineId={timelineId}
          lockedForEditor={lockedForEditor}
          timelineStatus={status}
          timelineNodes={timelineNodeRefs}
        />
      ) : (
      <fieldset disabled={isArchived} className="space-y-6">
        <div className="grid gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className={label}>Tiêu đề *</label>
            <input
              className={showTitleError ? inputError : input}
              aria-invalid={Boolean(showTitleError) || undefined}
              value={title}
              onBlur={() => markTouched('title')}
              onChange={(e) => {
                setTitle(e.target.value);
                markTouched('title');
              }}
              placeholder="Nhà Trần và ba lần kháng chiến chống Nguyên Mông"
            />
            {showTitleError && (
              <p className="mt-1 flex items-center gap-1 text-xs font-medium text-red-600">
                <AlertCircle size={13} className="shrink-0" />
                {showTitleError}
              </p>
            )}
          </div>
          <div className="sm:col-span-2">
            <label className={label}>Chủ đề / Thời kỳ lịch sử</label>
            <TopicPicker value={topic} onChange={setTopic} placeholder="Gắn dòng thời gian vào Chủ đề / Thời kỳ (vd. Thời Nhà Trần)..." />
            {showPublishTopicError ? (
              <p className="mt-1 flex items-center gap-1 text-xs font-medium text-red-600">
                <AlertCircle size={13} className="shrink-0" />
                {showPublishTopicError}
              </p>
            ) : !topic ? (
              <p className="mt-1 text-xs text-slate-500">
                Có thể để trống khi lưu nháp; bắt buộc gắn trước khi xuất bản.
              </p>
            ) : null}
          </div>
          <div className="sm:col-span-2">
            <label className={label}>Mô tả</label>
            <textarea className={`${input} min-h-[70px]`} value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <TopicCoverImagePicker
              value={coverImageUrl}
              onChange={setCoverImageUrl}
              disabled={isArchived || saving}
              title="Ảnh bìa dòng thời gian"
              compact
            />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          {(() => {
            const visibleNodeErrorCount = countVisibleNodeErrors(
              nodes,
              validation.nodesByKey,
              submitted,
              touchedFields,
            );
            return (
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <h2 className="flex-1 text-base font-bold text-slate-900">
              Các mốc ({nodes.length})
              {visibleNodeErrorCount > 0 && (
                <span className="ml-2 inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2 py-0.5 align-middle text-[11px] font-semibold text-red-700">
                  <AlertCircle size={12} /> {visibleNodeErrorCount} lỗi cần sửa
                </span>
              )}
              {validation.warningsCount > 0 && (
                <span className="ml-2 inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 align-middle text-[11px] font-semibold text-amber-800">
                  <AlertTriangle size={12} /> {validation.warningsCount} cảnh báo
                </span>
              )}
            </h2>
            {nodes.length > 1 && (
              <button type="button" onClick={sortByYear} className="secondary-button !h-8 !text-xs">
                Sắp theo năm
              </button>
            )}
            <button type="button" onClick={() => setNodes((l) => [...l, emptyNode()])} className="primary-button !h-8 !text-xs">
              <Plus size={14} /> Thêm mốc
            </button>
          </div>
            );
          })()}

          {nodes.length === 0 && <p className="text-sm text-slate-500">Chưa có mốc nào.</p>}
          <ol className="space-y-4">
            {nodes.map((n, i) => {
              const nodeValidation = validation.nodesByKey[n.key] ?? {
                errors: {},
                warnings: [],
                hasErrors: false,
                hasOrderWarning: false,
              };
              const showNodeTitleError =
                submitted || touchedFields[`nodeTitle:${n.key}`]
                  ? nodeValidation.errors.title
                  : undefined;
              const hasVisibleNodeError = Boolean(
                showNodeTitleError ||
                  nodeValidation.errors.year ||
                  nodeValidation.errors.endYear ||
                  nodeValidation.errors.month ||
                  nodeValidation.errors.day ||
                  nodeValidation.errors.imageUrl,
              );
              const cardBorderClass = hasVisibleNodeError
                ? 'border-red-300 bg-red-50/20'
                : nodeValidation.warnings.length > 0
                  ? 'border-amber-300 bg-amber-50/20'
                  : 'border-slate-200';
              const monthInvalid = Boolean(nodeValidation.errors.month);
              const dayInvalid = Boolean(nodeValidation.errors.day);

              return (
              <li key={n.key} className={`rounded-lg border p-4 transition-colors ${cardBorderClass}`}>
                <div className="mb-3 flex items-start gap-2">
                  <span className="mt-1.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white">{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <input
                      className={`${showNodeTitleError ? inputError : input} font-semibold`}
                      aria-invalid={Boolean(showNodeTitleError) || undefined}
                      value={n.title}
                      onBlur={() => markTouched(`nodeTitle:${n.key}`)}
                      onChange={(e) => {
                        updateNode(n.key, { title: e.target.value });
                        markTouched(`nodeTitle:${n.key}`);
                      }}
                      placeholder="Tiêu đề mốc *"
                    />
                    {showNodeTitleError && (
                      <p className="mt-1 flex items-center gap-1 text-xs font-medium text-red-600">
                        <AlertCircle size={13} className="shrink-0" />
                        {showNodeTitleError}
                      </p>
                    )}
                  </div>
                  <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="mt-0.5 rounded border border-slate-200 bg-white p-1.5 disabled:opacity-30" title="Lên">
                    <ArrowUp size={14} />
                  </button>
                  <button type="button" onClick={() => move(i, 1)} disabled={i === nodes.length - 1} className="mt-0.5 rounded border border-slate-200 bg-white p-1.5 disabled:opacity-30" title="Xuống">
                    <ArrowDown size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setNodes((l) => l.filter((x) => x.key !== n.key))}
                    className="mt-0.5 rounded border border-slate-200 bg-white p-1.5 text-red-600 hover:bg-red-50"
                    title="Xoá mốc"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
                {(() => {
                  const logicErrors = [
                    nodeValidation.errors.year,
                    nodeValidation.errors.endYear,
                    nodeValidation.errors.month,
                    nodeValidation.errors.day,
                    nodeValidation.errors.imageUrl,
                  ].filter((msg): msg is string => Boolean(msg));
                  if (logicErrors.length === 0) return null;
                  return (
                    <div
                      role="alert"
                      className="mb-3 space-y-1 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800"
                    >
                      {logicErrors.map((msg) => (
                        <p key={msg} className="flex items-start gap-1.5">
                          <AlertCircle size={14} className="mt-0.5 shrink-0 text-red-600" />
                          <span>{msg}</span>
                        </p>
                      ))}
                    </div>
                  );
                })()}
                {nodeValidation.warnings.length > 0 && (
                  <div className="mb-3 space-y-1 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                    {nodeValidation.warnings.map((warning) => (
                      <p key={warning} className="flex items-start gap-1.5">
                        <AlertTriangle size={14} className="mt-0.5 shrink-0 text-amber-600" />
                        <span>{warning}</span>
                      </p>
                    ))}
                    {nodeValidation.hasOrderWarning && nodes.length > 1 && (
                      <button
                        type="button"
                        onClick={sortByYear}
                        className="mt-1 font-semibold text-amber-800 underline hover:text-amber-950 cursor-pointer"
                      >
                        Sắp theo năm ngay
                      </button>
                    )}
                  </div>
                )}
                <div className="grid gap-3 sm:grid-cols-4">
                  <YearInput
                    label="Năm"
                    value={n.year}
                    invalid={Boolean(nodeValidation.errors.year)}
                    error={nodeValidation.errors.year}
                    onChange={(v) => updateNode(n.key, { year: v })}
                  />
                  <div>
                    <label className={label}>Tháng / ngày</label>
                    <div className="flex gap-2">
                      <input
                        className={monthInvalid ? inputError : input}
                        aria-invalid={monthInvalid || undefined}
                        type="number"
                        min={1}
                        max={12}
                        placeholder="Th"
                        value={n.month ?? ''}
                        onChange={(e) => updateNode(n.key, { month: e.target.value ? Number(e.target.value) : null })}
                      />
                      <input
                        className={dayInvalid ? inputError : input}
                        aria-invalid={dayInvalid || undefined}
                        type="number"
                        min={1}
                        max={31}
                        placeholder="Ng"
                        value={n.day ?? ''}
                        onChange={(e) => updateNode(n.key, { day: e.target.value ? Number(e.target.value) : null })}
                      />
                    </div>
                    {(nodeValidation.errors.month || nodeValidation.errors.day) && (
                      <p className="mt-1 text-xs font-medium text-red-600">
                        {nodeValidation.errors.month || nodeValidation.errors.day}
                      </p>
                    )}
                  </div>
                  <YearInput
                    label="Đến năm"
                    value={n.endYear}
                    invalid={Boolean(nodeValidation.errors.endYear)}
                    error={nodeValidation.errors.endYear}
                    onChange={(v) => updateNode(n.key, { endYear: v })}
                  />
                  <div>
                    <label className={label}>Nhãn niên đại</label>
                    <input
                      className={input}
                      value={n.dateText ?? ''}
                      onChange={(e) => updateNode(n.key, { dateText: e.target.value })}
                      placeholder="trống = ghép từ số"
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <label className={label}>Mô tả ngắn</label>
                    <textarea
                      className={`${input} min-h-[60px]`}
                      value={n.description ?? ''}
                      onChange={(e) => updateNode(n.key, { description: e.target.value })}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className={label}>Bài viết gắn với mốc ({n.linkedArticles.length})</label>
                    {n.linkedArticles.length > 0 && (
                      <div className="mb-2 flex flex-wrap gap-1.5">
                        {n.linkedArticles.map((art) => (
                          <span
                            key={art.id}
                            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700"
                          >
                            <Link href={APP_ROUTES.ARTICLES.DETAIL(art.id)} className="hover:underline">
                              {art.title}
                            </Link>
                            <button
                              type="button"
                              aria-label={`Bỏ bài ${art.title}`}
                              onClick={() => {
                                const next = n.linkedArticles.filter((x) => x.id !== art.id);
                                updateNode(n.key, {
                                  linkedArticles: next,
                                  articleId: next[0]?.id ?? null,
                                });
                              }}
                              className="text-slate-400 hover:text-red-600"
                            >
                              <X size={12} />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                    <NodeArticleSearchBox
                      onPick={(a) => {
                        if (n.linkedArticles.some((x) => x.id === a.id)) return;
                        const next = [...n.linkedArticles, { id: a.id, title: a.title }];
                        updateNode(n.key, {
                          linkedArticles: next,
                          articleId: next[0]?.id ?? null,
                          // Mốc mới chưa có tiêu đề → lấy tiêu đề bài viết đầu tiên.
                          ...(!n.title.trim() ? { title: a.title } : {}),
                        });
                      }}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className={label}>Ảnh minh họa mốc</label>
                    <div className="flex items-center gap-2">
                      <input
                        className={`${nodeValidation.errors.imageUrl ? inputError : input} flex-1`}
                        aria-invalid={Boolean(nodeValidation.errors.imageUrl) || undefined}
                        value={n.imageUrl ?? ''}
                        onChange={(e) => updateNode(n.key, { imageUrl: e.target.value })}
                        placeholder="Dán URL hoặc tải ảnh lên..."
                      />
                      <label className="secondary-button !h-9 !px-3 !text-xs shrink-0 cursor-pointer">
                        <Upload size={13} />
                        <span>Tải ảnh</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/gif"
                          className="hidden"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            e.target.value = '';
                            if (!file) return;
                            try {
                              const uploaded = await appToast.promise(
                                UploadApiService.uploadImage(file),
                                {
                                  loading: { title: 'Đang tải ảnh mốc lên...', message: file.name },
                                  success: { title: 'Đã tải ảnh mốc thành công' },
                                  error: (err) => ({
                                    title: 'Tải ảnh thất bại',
                                    message: extractErrorMessage(err, 'Không tải được ảnh mốc lên máy chủ.'),
                                  }),
                                },
                              );
                              if (uploaded?.url) updateNode(n.key, { imageUrl: uploaded.url });
                            } catch (err) {
                              setError(extractErrorMessage(err, 'Không tải được ảnh mốc lên máy chủ.'));
                            }
                          }}
                        />
                      </label>
                    </div>
                    {nodeValidation.errors.imageUrl && (
                      <p className="mt-1 flex items-center gap-1 text-xs font-medium text-red-600">
                        <AlertCircle size={13} className="shrink-0" />
                        {nodeValidation.errors.imageUrl}
                      </p>
                    )}
                  </div>
                </div>
              </li>
              );
            })}
          </ol>
        </div>
      </fieldset>
      )}
    </div>
  );
}
