'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { FolderTree, Layers, Star, Tag, X } from 'lucide-react';
import { Icon } from '@/components/icons/Icon';
import { ContentStatus, IconName } from '@/constants/enums';
import { APP_ROUTES } from '@/constants/routes';
import { ActionMenu, ArchiveStatusButton, ConfirmDeleteModal } from '@/components/common/CommonUi';
import { CmsContentPreviewModal } from '@/features/revisions/CmsContentPreviewModal';
import { PendingRevisionBadge } from '@/features/revisions/PendingRevisionBadge';
import { usePendingRevisionMap } from '@/features/revisions/usePendingRevisionMap';
import type { ContentRevisionItem } from '@/services/entities/content-revision.service';
import { appToast } from '@/components/common/AppToastHost';
import {
  TreeSelectModal,
  buildTopicTreeNodes,
  type TreeSelectNode,
} from '@/components/common/TreeSelectModal';
import { TagFilterModal } from '@/components/common/TagFilterModal';
import { useRouteScrollRestoration } from '@/hooks/useSmartBack';
import {
  buildUrlWithReturnTo,
  getCurrentRelativeUrl,
  readPositiveIntParam,
  replaceCurrentUrlParams,
  saveRouteScroll,
} from '@/utils/navigation-state.util';
import { useArticleFilterCategories } from '../useArticleFilterCategories';
import { extractErrorMessage } from '@/services/api';
import {
  CmsAction,
  CmsResource,
  useCmsAccess,
} from '@/services/auth/use-cms-access';
import type { TagItem, TopicItem } from '@/types/models';
import {
  ArticleApiService,
  CONTENT_STATUS_LABELS,
  buildArticleArchiveWarning,
  type ArticleItem,
  type CategoryItem,
  type ContentStatusValue,
} from '@/services/entities/article.service';
import { TopicApiService } from '@/services/entities/topic.service';
import { PUBLIC_ROUTES } from '@/services/public/public-content.service';

const TONES: Record<ContentStatusValue, string> = {
  DRAFT: 'bg-slate-100 text-slate-700',
  PENDING_REVIEW: 'bg-amber-100 text-amber-800',
  PUBLISHED: 'bg-emerald-100 text-emerald-800',
  REJECTED: 'bg-red-100 text-red-700',
  ARCHIVED: 'bg-stone-200 text-stone-600',
};

export function StatusPill({ status }: { status: ContentStatusValue }) {
  return (
    <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${TONES[status] ?? TONES.DRAFT}`}>
      {CONTENT_STATUS_LABELS[status] ?? status}
    </span>
  );
}

export function YearInput({
  label,
  value,
  onChange,
  invalid = false,
  error = null,
}: {
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
  invalid?: boolean;
  error?: string | null;
}) {
  const isBce = value !== null && value < 0;
  const display = value === null ? '' : String(Math.abs(value));
  const hasError = invalid || Boolean(error);

  const emit = (raw: string, bce: boolean) => {
    const n = Number.parseInt(raw, 10);
    if (!raw.trim() || Number.isNaN(n) || n === 0) return onChange(null);
    onChange(bce ? -Math.abs(n) : Math.abs(n));
  };

  return (
    <div>
      <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-600">{label}</label>
      <div className="flex items-center gap-2">
        <input
          type="number"
          min={1}
          inputMode="numeric"
          aria-invalid={hasError || undefined}
          value={display}
          onChange={(e) => emit(e.target.value, isBce)}
          className={`w-full rounded-lg border px-3 py-2 text-sm text-slate-800 outline-none ${
            hasError
              ? 'border-red-400 bg-red-50/40 focus:border-red-500'
              : 'border-slate-200 bg-white focus:border-slate-400'
          }`}
        />
        <label className="flex shrink-0 items-center gap-1 text-xs font-semibold text-slate-600">
          <input type="checkbox" checked={isBce} disabled={value === null} onChange={(e) => emit(display, e.target.checked)} />
          TCN
        </label>
      </div>
      {error && <p className="mt-1 text-xs font-medium text-red-600">{error}</p>}
    </div>
  );
}

const PAGE_SIZE = 20;
const FILTER_BTN_ACTIVE = 'border-slate-800 bg-slate-900 text-white';
const FILTER_BTN_IDLE = 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50';

interface ArticleTableRowProps {
  article: ArticleItem;
  pendingRevision?: ContentRevisionItem;
  canFeature: boolean;
  canArchive: boolean;
  canEdit: boolean;
  canDelete: boolean;
  mineOnly: boolean;
  togglingFeaturedId: string | null;
  onToggleFeatured: (article: ArticleItem) => void;
  onOpenDetail: (articleId: string) => void;
  onPreview: (articleId: string) => void;
  onChangeArchiveStatus: (
    article: ArticleItem,
    next: ContentStatus,
    archiveReason?: string,
  ) => void;
  onDelete: (article: ArticleItem) => void;
}

function ArticleTableRow({
  article: a,
  pendingRevision,
  canFeature,
  canArchive,
  canEdit,
  canDelete,
  mineOnly,
  togglingFeaturedId,
  onToggleFeatured,
  onOpenDetail,
  onPreview,
  onChangeArchiveStatus,
  onDelete,
}: ArticleTableRowProps) {
  const openArticle = () => {
    if (canEdit) {
      onOpenDetail(a.id);
      return;
    }
    onPreview(a.id);
  };

  return (
    <tr className="cursor-pointer" onClick={openArticle}>
      <td>
        <div className="flex items-start gap-2">
          {canFeature && (
            <button
              type="button"
              disabled={togglingFeaturedId === a.id}
              onClick={(e) => {
                e.stopPropagation();
                onToggleFeatured(a);
              }}
              title={a.isFeatured ? 'Bỏ ghim nổi bật khỏi Trang chủ' : 'Ghim nổi bật lên Trang chủ'}
              aria-label={a.isFeatured ? 'Bỏ ghim nổi bật' : 'Ghim nổi bật'}
              className={`mt-0.5 shrink-0 rounded p-0.5 transition-colors disabled:opacity-40 ${
                a.isFeatured ? 'text-amber-500 hover:bg-amber-50' : 'text-slate-300 hover:bg-slate-100 hover:text-amber-500'
              }`}
            >
              <Star size={15} className={a.isFeatured ? 'fill-amber-500' : ''} />
            </button>
          )}
          <div className="min-w-0">
            <strong className="text-sm font-semibold text-slate-900">{a.title}</strong>
            {!canFeature && a.isFeatured && (
              <span className="ml-2 text-xs font-bold text-amber-600">★ Nổi bật</span>
            )}
            <div className="text-xs text-slate-500">
              /{a.slug}
              {a.topic?.name ? ` · Chủ đề: ${a.topic.name}` : ''}
              {!mineOnly && a.creatorName ? ` · Tác giả: ${a.creatorName}` : ''}
            </div>
          </div>
        </div>
      </td>
      <td className="text-xs sm:text-sm text-slate-700">
        <span className="inline-flex rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
          {a.category?.name || 'Chưa phân loại'}
        </span>
      </td>
      <td className="text-xs sm:text-sm text-slate-700 whitespace-nowrap">{a.dateText || a.startYear || '—'}</td>
      <td>
        <div className="flex flex-wrap gap-1">
          {a.tags.map((t) => (
            <span key={t.id} className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
              {t.name}
            </span>
          ))}
        </div>
      </td>
      <td>
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusPill status={a.status} />
          <PendingRevisionBadge
            revision={pendingRevision}
            editHref={APP_ROUTES.ARTICLES.DETAIL(a.id)}
          />
        </div>
      </td>
      <td className="text-xs text-slate-500">{new Date(a.updatedAt).toLocaleDateString('vi-VN')}</td>
      <td onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-end gap-1.5">
          {canArchive && !canEdit && (
            <ArchiveStatusButton
              status={a.status}
              isReviewer={canArchive}
              warningNotice={buildArticleArchiveWarning(a.usageSummary)}
              itemTitle={a.title}
              promptReason
              onChangeStatus={(next, reason) =>
                onChangeArchiveStatus(a, next, reason)
              }
              className="secondary-button !h-7 !px-2 !text-xs"
            />
          )}
          <ActionMenu
            onEdit={canEdit ? () => onOpenDetail(a.id) : undefined}
            onView={() =>
              a.status === ContentStatus.PUBLISHED && !canArchive
                ? window.open(PUBLIC_ROUTES.ARTICLE(a.slug), '_blank')
                : onPreview(a.id)
            }
            onDelete={canDelete ? () => onDelete(a) : undefined}
          />
        </div>
      </td>
    </tr>
  );
}

function buildCategoryTreeNodes(categories: CategoryItem[]): TreeSelectNode[] {
  const sorted = [...categories].sort((a, b) => a.displayOrder - b.displayOrder || a.name.localeCompare(b.name, 'vi'));
  const byId = new Map(sorted.map((c) => [c.id, c]));
  const childrenMap = new Map<string, CategoryItem[]>();
  const roots: CategoryItem[] = [];

  for (const c of sorted) {
    if (c.parentId && byId.has(c.parentId)) {
      const list = childrenMap.get(c.parentId) ?? [];
      list.push(c);
      childrenMap.set(c.parentId, list);
    } else {
      roots.push(c);
    }
  }

  const toNode = (c: CategoryItem): TreeSelectNode => {
    const kids = childrenMap.get(c.id) ?? [];
    return {
      id: c.id,
      label: c.name,
      selectable: true,
      children: kids.length > 0 ? kids.map(toNode) : undefined,
    };
  };

  return roots.map(toNode);
}

function findTopicNameById(topics: readonly TopicItem[], targetId: string): string | null {
  for (const topic of topics) {
    if (topic.id === targetId) return topic.name;
    if (topic.children && topic.children.length > 0) {
      const found = findTopicNameById(topic.children, targetId);
      if (found) return found;
    }
  }
  return null;
}

function ArticleTreeFilterButton({
  selectedName,
  idleLabel,
  filterLabel,
  clearLabel,
  icon,
  hasSelection,
  onOpen,
  onClear,
}: {
  selectedName: string | null;
  idleLabel: string;
  filterLabel: string;
  clearLabel: string;
  icon: React.ReactNode;
  hasSelection: boolean;
  onOpen: () => void;
  onClear: () => void;
}) {
  return (
    <div className="inline-flex items-center">
      <button
        type="button"
        onClick={onOpen}
        aria-label={selectedName ? `${filterLabel}: ${selectedName}` : `Lọc theo ${filterLabel}`}
        className={`inline-flex h-9 max-w-[190px] items-center gap-1.5 rounded-lg border px-2.5 text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
          selectedName ? FILTER_BTN_ACTIVE : FILTER_BTN_IDLE
        }`}
        title={selectedName ? `${filterLabel}: ${selectedName}` : `Chọn ${filterLabel.toLowerCase()} để lọc`}
      >
        {icon}
        <span className="truncate">{selectedName ?? idleLabel}</span>
      </button>
      {hasSelection && (
        <button
          type="button"
          onClick={onClear}
          aria-label={clearLabel}
          title={clearLabel}
          className="ml-1 inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
        >
          <X size={13} />
        </button>
      )}
    </div>
  );
}

/** Danh sách bài viết trong CMS: lọc chuyên mục / tag / trạng thái, tìm theo tiêu đề, phân trang server. */
export function ArticleList() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const access = useCmsAccess();
  const canCreate = access.can(CmsAction.CREATE, CmsResource.ARTICLE);
  const canFeature = access.can(CmsAction.FEATURE, CmsResource.ARTICLE);
  const mineOnly = canCreate;
  const pendingRevisions = usePendingRevisionMap('ARTICLE');
  const [items, setItems] = useState<ArticleItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(() => readPositiveIntParam(searchParams, 'page', 1));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState(() => searchParams.get('q') ?? '');
  const [categoryId, setCategoryId] = useState(() => searchParams.get('categoryId') ?? '');
  const [topicId, setTopicId] = useState(() => searchParams.get('topicId') ?? '');
  const [selectedTag, setSelectedTag] = useState<TagItem | null>(null);
  const [status, setStatus] = useState<ContentStatusValue | ''>(
    () => (searchParams.get('status') as ContentStatusValue | '') ?? '',
  );
  const [featuredOnly, setFeaturedOnly] = useState(
    () => searchParams.get('featured') === '1',
  );
  const [togglingFeaturedId, setTogglingFeaturedId] = useState<string | null>(null);
  const categories = useArticleFilterCategories(categoryId, () => {
    setCategoryId('');
    setPage(1);
  }, setError);
  const [topics, setTopics] = useState<TopicItem[]>([]);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [isTopicModalOpen, setIsTopicModalOpen] = useState(false);
  const [isTagModalOpen, setIsTagModalOpen] = useState(false);
  const [deleting, setDeleting] = useState<ArticleItem | null>(null);
  const [previewArticleId, setPreviewArticleId] = useState<string | null>(null);

  useRouteScrollRestoration(APP_ROUTES.ARTICLES.LIST, !loading);

  useEffect(() => {
    replaceCurrentUrlParams(
      {
        q: search.trim(),
        categoryId,
        topicId,
        status,
        featured: featuredOnly ? '1' : '',
        page,
      },
      { page: 1 },
    );
  }, [search, categoryId, topicId, status, featuredOnly, page]);

  const navigateWithReturn = (targetHref: string) => {
    saveRouteScroll(APP_ROUTES.ARTICLES.LIST);
    router.push(buildUrlWithReturnTo(targetHref, getCurrentRelativeUrl(APP_ROUTES.ARTICLES.LIST)));
  };

  useEffect(() => {
    TopicApiService.getTopicTree().then(setTopics).catch(() => setTopics([]));
  }, []);

  const categoryTreeNodes = useMemo(() => buildCategoryTreeNodes(categories), [categories]);
  const selectedCategoryName = useMemo(
    () => categories.find((c) => c.id === categoryId)?.name ?? null,
    [categories, categoryId],
  );
  const topicTreeNodes = useMemo(() => buildTopicTreeNodes(topics), [topics]);
  const selectedTopicName = useMemo(
    () => (topicId ? findTopicNameById(topics, topicId) : null),
    [topics, topicId],
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await ArticleApiService.list({
        page,
        limit: PAGE_SIZE,
        search: search.trim() || undefined,
        categoryId: categoryId || undefined,
        topicId: topicId || undefined,
        tagId: selectedTag?.id || undefined,
        status: status || undefined,
        featured: featuredOnly || undefined,
        mineOnly: mineOnly || undefined,
      });
      setItems(res.items);
      setTotal(res.total);
    } catch (err) {
      setError(extractErrorMessage(err, 'Không tải được danh sách bài viết.'));
      setItems([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [page, search, categoryId, topicId, selectedTag, status, featuredOnly, mineOnly]);

  useEffect(() => {
    const timer = setTimeout(load, 250);
    return () => clearTimeout(timer);
  }, [load]);

  const handleSearchChange = (value: string) => {
    setSearch(value);
    setPage(1);
  };
  const handleCategoryChange = (nextId: string) => {
    setCategoryId(nextId);
    setPage(1);
  };
  const handleTopicChange = (nextId: string) => {
    setTopicId(nextId);
    setPage(1);
  };
  const handleTagChange = (nextTag: TagItem | null) => {
    setSelectedTag(nextTag);
    setPage(1);
  };
  const handleStatusChange = (nextStatus: ContentStatusValue | '') => {
    setStatus(nextStatus);
    setPage(1);
  };
  const handleToggleFeaturedFilter = () => {
    setFeaturedOnly((v) => !v);
    setPage(1);
  };

  const handleToggleFeatured = async (article: ArticleItem) => {
    if (!canFeature || togglingFeaturedId) return;
    const nextValue = !article.isFeatured;
    setTogglingFeaturedId(article.id);
    setError(null);
    setItems((prev) => prev.map((item) => (item.id === article.id ? { ...item, isFeatured: nextValue } : item)));
    try {
      await ArticleApiService.setFeatured(article.id, nextValue);
      if (featuredOnly && !nextValue) {
        void load();
      }
    } catch (err) {
      setItems((prev) => prev.map((item) => (item.id === article.id ? { ...item, isFeatured: article.isFeatured } : item)));
      setError(extractErrorMessage(err, 'Không cập nhật được trạng thái nổi bật.'));
    } finally {
      setTogglingFeaturedId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    const target = deleting;
    setDeleting(null);
    try {
      await appToast.promise(ArticleApiService.remove(target.id), {
        loading: { title: 'Đang xóa bài viết...', message: target.title },
        success: { title: 'Đã xóa bài viết', message: target.title },
        error: (err) => ({
          title: 'Xóa bài viết thất bại',
          message: extractErrorMessage(err, 'Xoá bài viết thất bại.'),
        }),
      });
      void load();
    } catch (err) {
      setError(extractErrorMessage(err, 'Xoá bài viết thất bại.'));
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const selectClass = 'h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs sm:text-sm text-slate-700';

  return (
    <div className="panel management-panel">
      <div className="toolbar flex-wrap gap-2">
        <label className="search-box">
          <Icon name={IconName.SEARCH} size={15} className="text-slate-500" />
          <input
            value={search}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder="Tìm theo tiêu đề, tóm tắt…"
            className="text-slate-800 placeholder:text-slate-500 font-medium text-xs sm:text-sm"
          />
        </label>
        <ArticleTreeFilterButton
          selectedName={selectedCategoryName}
          idleLabel="Chuyên mục"
          filterLabel="Chuyên mục"
          clearLabel="Bỏ lọc chuyên mục"
          icon={<FolderTree size={14} className="shrink-0 opacity-80" />}
          hasSelection={Boolean(categoryId)}
          onOpen={() => setIsCategoryModalOpen(true)}
          onClear={() => handleCategoryChange('')}
        />

        <ArticleTreeFilterButton
          selectedName={selectedTopicName}
          idleLabel="Chủ đề"
          filterLabel="Chủ đề"
          clearLabel="Bỏ lọc chủ đề"
          icon={<Layers size={14} className="shrink-0 opacity-80" />}
          hasSelection={Boolean(topicId)}
          onOpen={() => setIsTopicModalOpen(true)}
          onClear={() => handleTopicChange('')}
        />

        <div className="inline-flex items-center">
          <button
            type="button"
            onClick={() => setIsTagModalOpen(true)}
            className={`inline-flex h-9 max-w-[175px] items-center gap-1.5 rounded-lg border px-2.5 text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
              selectedTag ? FILTER_BTN_ACTIVE : FILTER_BTN_IDLE
            }`}
            title={selectedTag ? `Thẻ: #${selectedTag.name}` : 'Tìm & chọn thẻ để lọc'}
          >
            <Tag size={14} className="shrink-0 opacity-80" />
            <span className="truncate">{selectedTag ? `#${selectedTag.name}` : 'Thẻ (Tag)'}</span>
          </button>
          {selectedTag && (
            <button
              type="button"
              onClick={() => handleTagChange(null)}
              aria-label="Bỏ lọc thẻ"
              title="Bỏ lọc thẻ"
              className="ml-1 inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
            >
              <X size={13} />
            </button>
          )}
        </div>
        <select value={status} onChange={(e) => handleStatusChange(e.target.value as ContentStatusValue | '')} className={selectClass}>
          <option value="">Mọi trạng thái</option>
          {Object.entries(CONTENT_STATUS_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={handleToggleFeaturedFilter}
          aria-pressed={featuredOnly}
          className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs sm:text-sm font-semibold transition-colors ${
            featuredOnly
              ? 'border-amber-500 bg-amber-100 text-amber-900 shadow-2xs ring-1 ring-amber-400/50'
              : FILTER_BTN_IDLE
          }`}
          title="Lọc bài viết đang hiển thị nổi bật trên Trang chủ"
        >
          <Star size={14} className={featuredOnly ? 'fill-amber-500 text-amber-500' : 'text-slate-400'} />
          Nổi bật
        </button>
        {canCreate && (
          <button
            type="button"
            className="primary-button !h-9 !px-3.5 !text-xs sm:!text-sm font-bold ml-auto"
            onClick={() => navigateWithReturn(APP_ROUTES.ARTICLES.CREATE)}
          >
            <Icon name={IconName.PLUS} size={15} />
            Viết bài mới
          </button>
        )}
      </div>

      {error && <div className="mx-4 mb-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}

      <div className="table-scroll">
        <table className="management-table">
          <thead>
            <tr>
              <th>TIÊU ĐỀ</th>
              <th>CHUYÊN MỤC</th>
              <th>NIÊN ĐẠI</th>
              <th>TAG</th>
              <th>TRẠNG THÁI</th>
              <th>CẬP NHẬT</th>
              <th>THAO TÁC</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7} className="p-6 text-center text-slate-500">
                  Đang tải…
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-6 text-center text-slate-500">
                  Không có bài viết phù hợp.
                </td>
              </tr>
            ) : (
              items.map((a) => (
                <ArticleTableRow
                  key={a.id}
                  article={a}
                  pendingRevision={pendingRevisions.get(a.id)}
                  canFeature={canFeature}
                  canArchive={access.can(CmsAction.ARCHIVE, CmsResource.ARTICLE, {
                    createdBy: a.createdBy,
                    createdByRole: a.creatorRole ?? null,
                  })}
                  canEdit={access.can(CmsAction.EDIT, CmsResource.ARTICLE, a)}
                  canDelete={access.can(CmsAction.DELETE, CmsResource.ARTICLE, a)}
                  mineOnly={mineOnly}
                  togglingFeaturedId={togglingFeaturedId}
                  onToggleFeatured={(item) => void handleToggleFeatured(item)}
                  onOpenDetail={(id) => navigateWithReturn(APP_ROUTES.ARTICLES.DETAIL(id))}
                  onPreview={setPreviewArticleId}
                  onChangeArchiveStatus={(item, next, archiveReason) => {
                    void (async () => {
                      const isArchiving = next === ContentStatus.ARCHIVED;
                      const trimmedReason = archiveReason?.trim();
                      const payload = trimmedReason
                        ? { status: next, archiveReason: trimmedReason }
                        : { status: next };
                      try {
                        await appToast.promise(
                          ArticleApiService.update(item.id, payload),
                          {
                            loading: {
                              title: isArchiving ? 'Đang lưu trữ...' : 'Đang xuất bản lại...',
                              message: item.title,
                            },
                            success: {
                              title: isArchiving ? 'Đã lưu trữ bài viết' : 'Đã xuất bản lại bài viết',
                              message: item.title,
                            },
                            error: (err) => ({
                              title: 'Cập nhật thất bại',
                              message: extractErrorMessage(err, 'Không thể đổi trạng thái bài viết.'),
                            }),
                          },
                        );
                        void load();
                      } catch (err) {
                        setError(extractErrorMessage(err, 'Không thể đổi trạng thái bài viết.'));
                      }
                    })();
                  }}
                  onDelete={setDeleting}
                />
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="pagination">
        <span className="text-xs sm:text-sm text-slate-700 font-medium">
          {total} bài viết · trang {page}/{totalPages}
        </span>
        <div>
          <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
            ‹
          </button>
          <button type="button" className="selected">
            {page}
          </button>
          <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
            ›
          </button>
        </div>
      </div>

      <ConfirmDeleteModal
        isOpen={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        title={deleting?.title || ''}
        itemTypeLabel="bài viết"
      />

      <TreeSelectModal
        isOpen={isCategoryModalOpen}
        onClose={() => setIsCategoryModalOpen(false)}
        title="Lọc theo Chuyên mục"
        subtitle="Chọn một chuyên mục gốc hoặc nhánh con để lọc danh sách bài viết"
        nodes={categoryTreeNodes}
        selectedIds={categoryId ? [categoryId] : []}
        onChangeSelected={(ids) => handleCategoryChange(ids[0] ?? '')}
        multiple={false}
        emptyText="Chưa có chuyên mục nào."
        unitLabel="chuyên mục"
        searchPlaceholder="Tìm nhanh chuyên mục..."
      />

      <TreeSelectModal
        isOpen={isTopicModalOpen}
        onClose={() => setIsTopicModalOpen(false)}
        title="Lọc theo Chủ đề"
        subtitle="Chọn một chủ đề gốc, vùng hoặc giai đoạn (tự gồm toàn bộ nhánh con)"
        nodes={topicTreeNodes}
        selectedIds={topicId ? [topicId] : []}
        onChangeSelected={(ids) => handleTopicChange(ids[0] ?? '')}
        multiple={false}
        emptyText="Chưa có chủ đề nào."
        unitLabel="chủ đề"
        searchPlaceholder="Tìm nhanh chủ đề, vùng, tỉnh, giai đoạn..."
      />

      <TagFilterModal
        isOpen={isTagModalOpen}
        onClose={() => setIsTagModalOpen(false)}
        selectedTag={selectedTag}
        onSelect={handleTagChange}
      />

      <CmsContentPreviewModal
        isOpen={Boolean(previewArticleId)}
        kind="ARTICLE"
        contentId={previewArticleId}
        onClose={() => setPreviewArticleId(null)}
        onChanged={() => {
          void load();
        }}
      />
    </div>
  );
}
