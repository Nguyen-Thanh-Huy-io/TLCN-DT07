'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { FileText, LayoutList } from 'lucide-react';
import { APP_ROUTES } from '@/constants/routes';
import { ContentStatus } from '@/constants/enums';
import { extractErrorMessage } from '@/services/api';
import {
  CmsAction,
  CmsResource,
  useCmsAccess,
} from '@/services/auth/use-cms-access';
import { ConfirmDialog } from '@/components/common/CommonUi';
import { EditorAccessDeniedView } from '@/components/common/EditorAccessDeniedView';
import { appToast } from '@/components/common/AppToastHost';
import { USER_ROLE } from '@/services/auth/public-auth.service';
import { PUBLIC_ROUTES } from '@/services/public/public-content.service';
import { useSmartBack } from '@/hooks/useSmartBack';
import {
  ARTICLE_DRAFT_KEY_PREFIX,
  formatDraftSavedTime,
  readStoredDraft,
  useLocalDraftAutosave,
} from '@/hooks/useLocalDraftAutosave';
import { RETURN_TO_QUERY_PARAM, buildUrlWithReturnTo, readCurrentSearchParams } from '@/utils/navigation-state.util';
import type { TagItem } from '@/types/models';
import {
  ArticleApiService,
  CategoryApiService,
  buildArticleArchiveWarning,
  type ArticleMetadata,
  type ArticlePayload,
  type ArticleUsageSummary,
  type CategoryItem,
  type ContentStatusValue,
} from '@/services/entities/article.service';
import {
  isRevisionPending,
  withPendingDraft,
  type ContentRevisionItem,
} from '@/services/entities/content-revision.service';
import { TopicApiService } from '@/services/entities/topic.service';
import { EditorRevisionBanner } from '@/features/revisions/RevisionPanels';
import type { PickedTopic } from '@/features/topics/components/TopicEditor';
import { ContentBlockEditor } from './ContentBlockEditor';
import {
  ArticleEditorHeaderBar,
  ArticleEditorInfoTab,
  ArticleSaveAction,
  EMPTY_ARTICLE_PAYLOAD,
  buildArticlePayload,
  getArticleSaveToastTitle,
  mapArticleDetailToDraft,
  resolveArticleSaveAction,
  type ArticleDraftSnapshot,
} from './ArticleEditorParts';

export enum ArticleEditorTab {
  INFO = 'INFO',
  CONTENT = 'CONTENT',
}

const ARTICLE_SAVE_ERROR_TITLE = 'Lưu bài viết thất bại';
const ARTICLE_SAVE_FAILED_MSG = 'Lưu bài viết thất bại.';

const TABS_CONFIG = [
  [ArticleEditorTab.INFO, 'Thông tin', LayoutList],
  [ArticleEditorTab.CONTENT, 'Nội dung', FileText],
] as const;

function buildArticleFormFromSnapshot(
  prev: ArticlePayload,
  p: Record<string, unknown>,
): ArticlePayload {
  const strOrNull = (val: unknown) => (typeof val === 'string' ? val : null);
  const numOrNull = (val: unknown) => (typeof val === 'number' ? val : null);
  return {
    ...prev,
    ...(typeof p.title === 'string' ? { title: p.title } : {}),
    ...(typeof p.categoryId === 'string' ? { categoryId: p.categoryId } : {}),
    ...(p.topicId !== undefined ? { topicId: (p.topicId as string | null) ?? null } : {}),
    ...(p.summary !== undefined ? { summary: strOrNull(p.summary) } : {}),
    ...(Array.isArray(p.contentBlocks) ? { contentBlocks: p.contentBlocks as ArticlePayload['contentBlocks'] } : {}),
    ...(p.coverImageUrl !== undefined ? { coverImageUrl: strOrNull(p.coverImageUrl) } : {}),
    ...(p.coverCaption !== undefined ? { coverCaption: strOrNull(p.coverCaption) } : {}),
    ...(p.dateText !== undefined ? { dateText: strOrNull(p.dateText) } : {}),
    ...(p.startYear !== undefined ? { startYear: numOrNull(p.startYear) } : {}),
    ...(p.endYear !== undefined ? { endYear: numOrNull(p.endYear) } : {}),
    ...(typeof p.displayOrder === 'number' ? { displayOrder: p.displayOrder } : {}),
  };
}

export function ArticleEditor({ articleId }: { articleId?: string }) {
  const router = useRouter();
  const access = useCmsAccess();
  const canPublish = access.can(CmsAction.REVIEW, CmsResource.ARTICLE);
  const canFeature = access.can(CmsAction.FEATURE, CmsResource.ARTICLE);
  const isEdit = Boolean(articleId);
  const draftStorageKey = `${ARTICLE_DRAFT_KEY_PREFIX}${articleId ?? 'new'}`;

  const [initialCreateDraft] = useState<ArticleDraftSnapshot | null>(() =>
    isEdit ? null : (readStoredDraft<ArticleDraftSnapshot>(draftStorageKey)?.data ?? null),
  );
  const [form, setForm] = useState<ArticlePayload>(() => initialCreateDraft?.form ?? EMPTY_ARTICLE_PAYLOAD);
  const [authorId, setAuthorId] = useState<string | null>(null);
  const [creatorRole, setCreatorRole] = useState<string | null>(null);
  const [topic, setTopic] = useState<PickedTopic | null>(() => initialCreateDraft?.topic ?? null);
  const [status, setStatus] = useState<ContentStatusValue>(ContentStatus.DRAFT);
  const [rejectionReason, setRejectionReason] = useState<string | null>(null);
  const [reviewerName, setReviewerName] = useState<string | null>(null);
  const [savedSlug, setSavedSlug] = useState<string | null>(null);
  const [usageSummary, setUsageSummary] = useState<ArticleUsageSummary | null>(null);
  const [timelineNodeCount, setTimelineNodeCount] = useState(0);
  const [tab, setTab] = useState<ArticleEditorTab>(ArticleEditorTab.INFO);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [selectedTags, setSelectedTags] = useState<TagItem[]>(() => initialCreateDraft?.selectedTags ?? []);
  const [loading, setLoading] = useState(isEdit);
  const [savingAction, setSavingAction] = useState<ArticleSaveAction | null>(null);
  const saving = savingAction !== null;
  const goBack = useSmartBack(APP_ROUTES.ARTICLES.LIST);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pendingRevision, setPendingRevision] = useState<ContentRevisionItem | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [metadata, setMetadata] = useState<ArticleMetadata>(() => initialCreateDraft?.metadata ?? {});
  const [aliasesText, setAliasesText] = useState(() => initialCreateDraft?.aliasesText ?? '');
  const [sourcesText, setSourcesText] = useState(() => initialCreateDraft?.sourcesText ?? '');
  const [contentKey, setContentKey] = useState(0);
  const [isDirty, setIsDirty] = useState(false);
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false);
  const titleInputRef = useRef<HTMLInputElement>(null);

  const canEditContent = isEdit
    ? access.can(CmsAction.EDIT, CmsResource.ARTICLE, { createdBy: authorId })
    : access.can(CmsAction.CREATE, CmsResource.ARTICLE);
  const canArchive = isEdit
    ? access.can(CmsAction.ARCHIVE, CmsResource.ARTICLE, {
        createdBy: authorId,
        createdByRole: creatorRole,
      })
    : access.can(CmsAction.ARCHIVE, CmsResource.ARTICLE);

  const draftSnapshot = useMemo<ArticleDraftSnapshot>(
    () => ({ form, topic, selectedTags, metadata, aliasesText, sourcesText }),
    [form, topic, selectedTags, metadata, aliasesText, sourcesText],
  );

  const autosave = useLocalDraftAutosave<ArticleDraftSnapshot>({
    storageKey: draftStorageKey,
    data: draftSnapshot,
    enabled: canEditContent && !loading,
    isDirty,
  });

  const handleDiscardRestoredDraft = () => {
    autosave.discardRestoredDraft();
    setIsDirty(false);
    if (!articleId) {
      setForm(EMPTY_ARTICLE_PAYLOAD);
      setTopic(null);
      setSelectedTags([]);
      setMetadata({});
      setAliasesText('');
      setSourcesText('');
      setContentKey((k) => k + 1);
      return;
    }
    setReloadKey((k) => k + 1);
  };

  const set = <K extends keyof ArticlePayload>(key: K, value: ArticlePayload[K]) => {
    setIsDirty(true);
    setForm((f) => ({ ...f, [key]: value }));
  };

  useEffect(() => {
    if (!isDirty) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  useEffect(() => {
    CategoryApiService.list().then(setCategories).catch(() => setCategories([]));
  }, []);

  const loadArticle = useCallback(async (id: string) => {
    try {
      const fetched = await ArticleApiService.get(id);
      const { detail, pending } = await withPendingDraft('ARTICLE', id, fetched);
      const localDraft = readStoredDraft<ArticleDraftSnapshot>(draftStorageKey)?.data ?? null;
      setPendingRevision(pending);
      setAuthorId(fetched.createdBy ?? null);
      setCreatorRole(fetched.creatorRole ?? null);
      setStatus(detail.status);
      setRejectionReason(fetched.rejectionReason ?? null);
      setReviewerName(fetched.reviewerName ?? null);
      setSavedSlug(fetched.slug);
      setUsageSummary(fetched.usageSummary ?? null);
      setTimelineNodeCount(fetched.timelineNodes?.length ?? 0);
      const snapshot = localDraft ?? mapArticleDetailToDraft(detail, fetched);
      setTopic(snapshot.topic);
      setForm(snapshot.form);
      setSelectedTags(snapshot.selectedTags);
      setMetadata(snapshot.metadata);
      setAliasesText(snapshot.aliasesText);
      setSourcesText(snapshot.sourcesText);
      setContentKey((k) => k + 1);
    } catch (err) {
      setError(extractErrorMessage(err, 'Không tải được bài viết.'));
    } finally {
      setLoading(false);
    }
  }, [draftStorageKey]);

  useEffect(() => {
    let active = true;
    if (articleId) {
      void Promise.resolve().then(() => {
        if (active) void loadArticle(articleId);
      });
    }
    return () => { active = false; };
  }, [articleId, loadArticle, reloadKey]);

  const parsedSources = useMemo(
    () => sourcesText.split(/\r?\n/).map((line) => line.trim()).filter(Boolean),
    [sourcesText],
  );

  const toPayload = (nextStatus?: ContentStatusValue): ArticlePayload =>
    buildArticlePayload({ form, metadata, aliasesText, sourcesText, canFeature, nextStatus });

  const save = async (nextStatus?: ContentStatusValue, actionKey?: ArticleSaveAction) => {
    if (!form.title.trim()) {
      setError('Bài viết cần có tiêu đề.');
      setTab(ArticleEditorTab.INFO);
      requestAnimationFrame(() => titleInputRef.current?.focus());
      return;
    }
    const effectiveStatus = nextStatus ?? ContentStatus.DRAFT;
    const resolvedAction = resolveArticleSaveAction(nextStatus, actionKey);
    const toastTitles = getArticleSaveToastTitle(resolvedAction, !articleId);
    setSavingAction(resolvedAction);
    setError(null);
    setNotice(null);
    try {
      if (!articleId) {
        const created = await appToast.promise(ArticleApiService.create(toPayload(effectiveStatus)), {
          loading: { title: toastTitles.loading },
          success: { title: toastTitles.success, message: form.title.trim() },
          error: (err) => ({ title: ARTICLE_SAVE_ERROR_TITLE, message: extractErrorMessage(err, ARTICLE_SAVE_FAILED_MSG) }),
        });
        setIsDirty(false);
        autosave.clearDraft();
        const returnTo = readCurrentSearchParams().get(RETURN_TO_QUERY_PARAM);
        router.replace(buildUrlWithReturnTo(APP_ROUTES.ARTICLES.DETAIL(created.id), returnTo));
        return;
      }
      const preserveStatus =
        (status === ContentStatus.PUBLISHED || status === ContentStatus.ARCHIVED) &&
        !nextStatus;
      const payload = preserveStatus ? toPayload() : toPayload(effectiveStatus);
      const saved = await appToast.promise(ArticleApiService.update(articleId, payload), {
        loading: { title: toastTitles.loading },
        success: (result) =>
          isRevisionPending(result) ? { title: 'Đã gửi bản sửa chờ duyệt', message: result.message } : { title: toastTitles.success },
        error: (err) => ({ title: ARTICLE_SAVE_ERROR_TITLE, message: extractErrorMessage(err, ARTICLE_SAVE_FAILED_MSG) }),
      });
      setIsDirty(false);
      autosave.clearDraft();
      if (isRevisionPending(saved)) {
        setPendingRevision(saved.revision);
        setNotice(saved.message);
      } else {
        setStatus(saved.status);
        setSavedSlug(saved.slug);
        if (saved.reviewerName !== undefined) setReviewerName(saved.reviewerName ?? null);
        setRejectionReason(saved.rejectionReason ?? null);
        setNotice(saved.status === ContentStatus.PUBLISHED ? 'Đã xuất bản bài viết.' : 'Đã lưu bài viết.');
      }
    } catch (err) {
      setError(extractErrorMessage(err, ARTICLE_SAVE_FAILED_MSG));
    } finally {
      setSavingAction(null);
    }
  };

  const handleArchiveStatus = async (
    nextStatus: ContentStatusValue,
    archiveReason?: string,
  ) => {
    if (!articleId) return;
    setSavingAction(ArticleSaveAction.ARCHIVE);
    setError(null);
    setNotice(null);
    try {
      const payload = archiveReason
        ? { status: nextStatus, archiveReason }
        : { status: nextStatus };
      const saved = await appToast.promise(ArticleApiService.update(articleId, payload), {
        loading: { title: nextStatus === ContentStatus.ARCHIVED ? 'Đang chuyển vào lưu trữ...' : 'Đang xuất bản lại...' },
        success: (result) =>
          !isRevisionPending(result) && result.status === ContentStatus.ARCHIVED
            ? { title: 'Đã lưu trữ bài viết' }
            : { title: 'Đã xuất bản lại bài viết' },
        error: (err) => ({ title: 'Đổi trạng thái thất bại', message: extractErrorMessage(err, 'Không thể đổi trạng thái lưu trữ bài viết.') }),
      });
      if (!isRevisionPending(saved)) {
        setStatus(saved.status);
        setRejectionReason(saved.rejectionReason ?? null);
        setNotice(saved.status === ContentStatus.ARCHIVED ? 'Đã chuyển bài viết vào lưu trữ.' : 'Đã xuất bản lại bài viết.');
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Không thể đổi trạng thái lưu trữ bài viết.'));
    } finally {
      setSavingAction(null);
    }
  };

  const handleUseSnapshot = useCallback(
    (rev: ContentRevisionItem) => {
      const p = (rev.payload ?? {}) as Record<string, unknown>;
      setForm((prev) => buildArticleFormFromSnapshot(prev, p));
      if (p.metadata && typeof p.metadata === 'object' && !Array.isArray(p.metadata)) {
        const nextMeta = p.metadata as ArticleMetadata;
        setMetadata(nextMeta);
        if (Array.isArray(nextMeta.aliases)) setAliasesText(nextMeta.aliases.join('\n'));
        if (Array.isArray(nextMeta.sources)) setSourcesText(nextMeta.sources.join('\n'));
      }
      if (p.topicId === null || p.topicId === '') {
        setTopic(null);
      } else if (typeof p.topicId === 'string' && p.topicId !== topic?.id) {
        void TopicApiService.getTopicById(p.topicId)
          .then((t) => setTopic({ id: t.id, name: t.name }))
          .catch(() => {});
      }
      setContentKey((k) => k + 1);
      setIsDirty(true);
      setNotice(
        `Đã nạp nội dung từ phiên bản v${rev.version} — hãy chỉnh sửa thêm rồi bấm Lưu để gửi bản sửa chờ duyệt.`,
      );
      appToast.info('Đã nạp phiên bản cũ', `Phiên bản v${rev.version}`);
    },
    [topic?.id],
  );

  const categoryName = useMemo(() => categories.find((c) => c.id === form.categoryId)?.name, [categories, form.categoryId]);

  if (loading) return <div className="p-10 text-center text-slate-500">Đang tải bài viết…</div>;

  if (
    isEdit &&
    !error &&
    !canEditContent &&
    access.user?.role === USER_ROLE.MODERATOR
  ) {
    return (
      <EditorAccessDeniedView
        entityLabel="Bài viết"
        backLabel="Quay lại danh sách bài viết"
        publicHref={
          savedSlug && status === ContentStatus.PUBLISHED
            ? PUBLIC_ROUTES.ARTICLE(savedSlug)
            : null
        }
        onBack={goBack}
      />
    );
  }

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-4">
      <ArticleEditorHeaderBar
        title={form.title}
        isEdit={isEdit}
        status={status}
        reviewerName={reviewerName}
        savedSlug={savedSlug}
        canEditContent={canEditContent}
        canPublish={canPublish}
        canArchive={canArchive}
        archiveWarningNotice={buildArticleArchiveWarning(usageSummary, timelineNodeCount)}
        saving={saving}
        savingAction={savingAction}
        onBack={() => (isDirty ? setLeaveConfirmOpen(true) : goBack())}
        onSave={(nextStatus, actionKey) => void save(nextStatus, actionKey)}
        onArchiveStatus={(nextStatus, archiveReason) =>
          void handleArchiveStatus(nextStatus, archiveReason)
        }
      />

      {!canEditContent && !error && (
        <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900">
          {access.readOnlyMessage(CmsResource.ARTICLE)}
        </div>
      )}

      {autosave.restoredAt !== null && canEditContent && (
        <div
          role="status"
          data-testid="article-draft-restored-banner"
          className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-900"
        >
          <span>Đã khôi phục bản nháp tự lưu lúc {formatDraftSavedTime(autosave.restoredAt)}</span>
          <button
            type="button"
            onClick={handleDiscardRestoredDraft}
            className="cursor-pointer rounded-md border border-amber-300 bg-white px-2.5 py-1 font-semibold text-amber-900 hover:bg-amber-100"
          >
            Bỏ bản nháp tạm
          </button>
        </div>
      )}

      {isEdit && (
        <EditorRevisionBanner
          type="ARTICLE" contentId={articleId} status={status} pending={pendingRevision} notice={notice}
          onChanged={(message) => { setNotice(message); setReloadKey((k) => k + 1); }}
          onUseSnapshot={canEditContent && !canPublish ? handleUseSnapshot : undefined}
        />
      )}
      {isEdit && status === ContentStatus.REJECTED && rejectionReason && (
        <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-900">
          <strong className="block font-bold">Lý do từ chối từ Người duyệt:</strong>
          <p className="mt-1 whitespace-pre-line">{rejectionReason}</p>
        </div>
      )}
      {isEdit && status === ContentStatus.ARCHIVED && rejectionReason && (
        <div
          role="status"
          className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900"
        >
          <strong className="block font-bold">Lý do lưu trữ:</strong>
          <p className="mt-1 whitespace-pre-line">{rejectionReason}</p>
        </div>
      )}
      {error && (
        <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>
      )}
      {notice && status !== ContentStatus.PUBLISHED && (
        <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</div>
      )}

      <div className="mb-4 flex gap-2">
        {TABS_CONFIG.map(([key, text, IconCmp]) => (
          <button
            key={key} type="button" onClick={() => setTab(key)}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-bold ${tab === key ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'}`}
          >
            <IconCmp size={15} /> {text}
          </button>
        ))}
      </div>

      {tab === ArticleEditorTab.INFO && (
        <ArticleEditorInfoTab
          isEdit={isEdit}
          form={form}
          topic={topic}
          categories={categories}
          selectedTags={selectedTags}
          aliasesText={aliasesText}
          sourcesText={sourcesText}
          saving={saving}
          canFeature={canFeature}
          error={error}
          titleInputRef={titleInputRef}
          onChangeField={set}
          onClearError={() => setError(null)}
          onChangeAliases={(next) => { setIsDirty(true); setAliasesText(next); }}
          onChangeSources={(next) => { setIsDirty(true); setSourcesText(next); }}
          onChangeTopic={(next) => { setTopic(next); set('topicId', next?.id ?? null); }}
          onChangeTags={(nextTags) => { setSelectedTags(nextTags); set('tagIds', nextTags.map((t) => t.id)); }}
        />
      )}

      {tab === ArticleEditorTab.CONTENT && (
        <ContentBlockEditor
          key={contentKey} value={form.contentBlocks} onChange={(blocks) => set('contentBlocks', blocks)}
          documentTitle={form.title || 'Bài viết mới'} documentSubtitle={topic?.name ?? categoryName ?? 'Chưa phân loại'}
          thumbnailUrl={form.coverImageUrl ?? ''} selectedTags={selectedTags}
          sourceReferenceNote={parsedSources.join('; ')} topicId={form.topicId ?? undefined}
          onOpenInfoTab={() => setTab(ArticleEditorTab.INFO)}
          readOnly={!canEditContent}
        />
      )}

      <ConfirmDialog
        isOpen={leaveConfirmOpen}
        onClose={() => setLeaveConfirmOpen(false)}
        onConfirm={() => { setIsDirty(false); goBack(); }}
        title="Rời khỏi trang biên tập?"
        message="Bạn có thay đổi chưa được lưu. Nếu rời đi ngay bây giờ, dữ liệu vừa nhập sẽ không được giữ lại."
        confirmLabel="Rời trang"
        cancelLabel="Ở lại tiếp tục soạn"
        tone="warning"
      />
    </div>
  );
}
