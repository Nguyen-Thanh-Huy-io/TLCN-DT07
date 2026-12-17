'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  Eye,
  EyeOff,
  ExternalLink,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { extractErrorMessage } from '@/services/api';
import { appToast } from '@/components/common/AppToastHost';
import { ConfirmDialog } from '@/components/common/CommonUi';
import {
  DEFAULT_PAGE_SIZE,
  TablePaginationBar,
  paginateItems,
} from '@/components/common/TablePaginationBar';
import {
  CategoryApiService,
  type CategoryItem,
} from '@/services/entities/article.service';
import { PUBLIC_ROUTES } from '@/services/public/public-content.service';
import {
  CategoryFormCard,
  CategoryStatusFilter,
  renderCategoryIcon,
  toCategorySlug,
  type CategoryDraft,
} from './CategoryManagerParts';
import {
  buildVisibleCategoryRows,
  collectCollapsibleCategoryIds,
} from '../utils/category-hierarchy.util';

export { CategoryStatusFilter, toCategorySlug };

const EMPTY_DRAFT: CategoryDraft = {
  parentId: '',
  name: '',
  slug: '',
  slugTouched: false,
  articleCount: 0,
  description: '',
  icon: 'crown',
  displayOrder: 1,
  isActive: true,
};

const STATUS_FILTER_TABS = [
  [CategoryStatusFilter.ALL, 'Tất cả'],
  [CategoryStatusFilter.ACTIVE, 'Đang hoạt động'],
  [CategoryStatusFilter.HIDDEN, 'Đã ẩn'],
  [CategoryStatusFilter.EMPTY, 'Chưa có bài viết'],
] as const;

const DEPTH_PADDING_CLASSES = ['pl-0', 'pl-6', 'pl-12', 'pl-16'] as const;
const DEFAULT_STAT_TONE = 'text-slate-900';
const ROW_ICON_BTN_CLASS =
  'rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 transition-colors hover:bg-slate-100 cursor-pointer';
const pad2 = (n: number) => String(n).padStart(2, '0');

export function CategoryManager() {
  const [items, setItems] = useState<CategoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<CategoryDraft | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<CategoryStatusFilter>(
    CategoryStatusFilter.ALL,
  );
  const [collapsedIds, setCollapsedIds] = useState<Record<string, boolean>>({});
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [pendingDeleteCategory, setPendingDeleteCategory] =
    useState<CategoryItem | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setItems(await CategoryApiService.list());
    } catch (err) {
      setError(extractErrorMessage(err, 'Không tải được chuyên mục.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => {
      load();
    });
  }, [load]);

  const stats = useMemo(() => {
    const totalCategories = items.length;
    const totalArticles = items.reduce(
      (sum, c) => sum + (c._count?.articles ?? 0),
      0,
    );
    const emptyCategories = items.filter(
      (c) => (c._count?.articles ?? 0) === 0,
    ).length;
    return { totalCategories, totalArticles, emptyCategories };
  }, [items]);

  const existingSlugs = useMemo(
    () => new Set(items.filter((c) => c.id !== draft?.id).map((c) => c.slug)),
    [items, draft?.id],
  );

  const rootCategories = useMemo(
    () =>
      items
        .filter((c) => !c.parentId)
        .sort(
          (a, b) =>
            a.displayOrder - b.displayOrder ||
            a.name.localeCompare(b.name, 'vi'),
        )
        .map((c) => ({ id: c.id, name: c.name })),
    [items],
  );

  const visibleRows = useMemo(
    () => buildVisibleCategoryRows(items, search, statusFilter, collapsedIds),
    [items, search, statusFilter, collapsedIds],
  );

  const collapsibleIds = useMemo(
    () => collectCollapsibleCategoryIds(items),
    [items],
  );

  const paginated = useMemo(
    () => paginateItems(visibleRows, page, pageSize),
    [visibleRows, page, pageSize],
  );

  const hasActiveFilter =
    Boolean(search.trim()) || statusFilter !== CategoryStatusFilter.ALL;

  const areAllCollapsed =
    collapsibleIds.length > 0 &&
    collapsibleIds.every((id) => Boolean(collapsedIds[id]));

  const toggleCategoryCollapse = (categoryId: string) => {
    setCollapsedIds((prev) => ({
      ...prev,
      [categoryId]: !prev[categoryId],
    }));
  };

  const toggleAllCategories = () => {
    if (areAllCollapsed) {
      setCollapsedIds({});
      return;
    }
    const next: Record<string, boolean> = {};
    for (const id of collapsibleIds) {
      next[id] = true;
    }
    setCollapsedIds(next);
  };

  const handleOpenCreate = (parentId = '') => {
    const siblings = items.filter((c) => (c.parentId ?? '') === parentId);
    const nextOrder =
      siblings.length > 0
        ? Math.max(...siblings.map((c) => c.displayOrder)) + 1
        : 1;
    setDraft({ ...EMPTY_DRAFT, parentId, displayOrder: nextOrder });
    setError(null);
  };

  const handleOpenEdit = (c: CategoryItem) => {
    setDraft({
      id: c.id,
      parentId: c.parentId ?? '',
      name: c.name,
      slug: c.slug,
      slugTouched: true,
      originalSlug: c.slug,
      articleCount: c._count?.articles ?? 0,
      description: c.description ?? '',
      icon: c.icon ?? 'crown',
      displayOrder: c.displayOrder,
      isActive: c.isActive !== false,
    });
    setError(null);
  };

  const save = async () => {
    if (!draft || !draft.name.trim()) return;
    setSaving(true);
    setError(null);
    const payload = {
      name: draft.name.trim(),
      slug: (draft.slug.trim() || toCategorySlug(draft.name)).trim() || undefined,
      parentId: draft.parentId || null,
      description: draft.description.trim() || null,
      icon: draft.icon.trim() || null,
      displayOrder: Math.max(0, Math.trunc(Number(draft.displayOrder) || 0)),
      isActive: draft.isActive,
    };
    try {
      if (draft.id) await CategoryApiService.update(draft.id, payload);
      else await CategoryApiService.create(payload);
      setDraft(null);
      await load();
    } catch (err) {
      setError(extractErrorMessage(err, 'Lưu chuyên mục thất bại.'));
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (c: CategoryItem) => {
    setError(null);
    try {
      await CategoryApiService.update(c.id, { isActive: c.isActive === false });
      await load();
    } catch (err) {
      setError(
        extractErrorMessage(err, 'Cập nhật trạng thái chuyên mục thất bại.'),
      );
    }
  };

  const confirmRemoveCategory = async () => {
    const target = pendingDeleteCategory;
    if (!target) return;
    setError(null);
    try {
      await CategoryApiService.remove(target.id);
      appToast.success(
        'Đã xoá chuyên mục',
        `"${target.name}" đã được xoá khỏi hệ thống.`,
      );
      await load();
    } catch (err) {
      const msg = extractErrorMessage(err, 'Xoá chuyên mục thất bại.');
      setError(msg);
      appToast.error('Xoá chuyên mục thất bại', msg);
    }
  };

  return (
    <div className="w-full space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Quản lý chuyên mục
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Phân loại và tổ chức cây chuyên mục bài viết trên HISGO.
          </p>
        </div>
        <button
          type="button"
          onClick={() => handleOpenCreate()}
          className="primary-button !h-10 !px-4 !text-sm font-bold"
        >
          <Plus size={16} /> Thêm chuyên mục
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[
          {
            value: pad2(stats.totalCategories),
            label: 'Chuyên mục',
            tone: DEFAULT_STAT_TONE,
          },
          {
            value: pad2(stats.totalArticles),
            label: 'Bài viết',
            tone: DEFAULT_STAT_TONE,
          },
          {
            value: pad2(stats.emptyCategories),
            label: 'Chuyên mục trống',
            tone: 'text-amber-600',
          },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs"
          >
            <div className={`text-3xl font-bold tracking-tight tabular-nums ${card.tone}`}>
              {card.value}
            </div>
            <div className="mt-1 text-xs font-semibold uppercase tracking-wider text-slate-500">
              {card.label}
            </div>
          </div>
        ))}
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-700">
          {error}
        </div>
      )}

      {draft && (
        <CategoryFormCard
          draft={draft}
          rootCategories={rootCategories}
          saving={saving}
          existingSlugs={existingSlugs}
          onChange={setDraft}
          onSave={save}
          onCancel={() => setDraft(null)}
        />
      )}

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
        <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-3.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            {STATUS_FILTER_TABS.map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setStatusFilter(key);
                  setPage(1);
                }}
                className={`rounded-full border px-3 py-1 text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                  statusFilter === key
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 hover:bg-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
            {collapsibleIds.length > 0 && !hasActiveFilter && (
              <button
                type="button"
                onClick={toggleAllCategories}
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 hover:text-slate-900 cursor-pointer whitespace-nowrap"
              >
                {areAllCollapsed ? (
                  <>
                    <ChevronsUpDown size={13} />
                    <span>Mở rộng</span>
                  </>
                ) : (
                  <>
                    <ChevronsDownUp size={13} />
                    <span>Thu gọn</span>
                  </>
                )}
              </button>
            )}
            <div className="relative w-full sm:w-72">
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Tìm chuyên mục, đường dẫn..."
                className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-7 text-xs text-slate-800 outline-none focus:border-slate-400 focus:bg-white"
              />
              {search && (
                <button
                  type="button"
                  aria-label="Xoá tìm kiếm"
                  onClick={() => {
                    setSearch('');
                    setPage(1);
                  }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="px-5 py-3">Tên chuyên mục</th>
                <th className="px-4 py-3">Đường dẫn</th>
                <th className="px-4 py-3">Trạng thái</th>
                <th className="px-4 py-3 text-right">Bài viết</th>
                <th className="px-5 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-slate-500">
                    Đang tải danh sách chuyên mục…
                  </td>
                </tr>
              ) : paginated.pageItems.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-slate-500">
                    Không có chuyên mục nào phù hợp.
                  </td>
                </tr>
              ) : (
                paginated.pageItems.map((row) => {
                  const c = row.category;
                  const count = c._count?.articles ?? 0;
                  const isActive = c.isActive !== false;
                  const publicHref = PUBLIC_ROUTES.CATEGORY(c.slug);
                  const indentClass =
                    DEPTH_PADDING_CLASSES[
                      Math.min(row.depth, DEPTH_PADDING_CLASSES.length - 1)
                    ];
                  return (
                    <tr
                      key={c.id}
                      className="hover:bg-slate-50/60 transition-colors"
                    >
                      <td className="px-5 py-3.5">
                        <div className={`flex items-start gap-2.5 ${indentClass}`}>
                          {row.hasChildren ? (
                            <button
                              type="button"
                              onClick={() => toggleCategoryCollapse(c.id)}
                              aria-label={
                                row.isCollapsed
                                  ? `Mở rộng ${c.name}`
                                  : `Thu gọn ${c.name}`
                              }
                              className="mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 cursor-pointer"
                            >
                              {row.isCollapsed ? (
                                <ChevronRight size={14} />
                              ) : (
                                <ChevronDown size={14} />
                              )}
                            </button>
                          ) : (
                            <span className="mt-1.5 flex h-6 w-6 shrink-0 items-center justify-center font-mono text-xs text-slate-400">
                              {row.depth > 0 ? '↳' : ''}
                            </span>
                          )}

                          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50">
                            {renderCategoryIcon(c.icon)}
                          </span>

                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <strong className="font-semibold text-slate-900">
                                {c.name}
                              </strong>
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-500">
                                #{c.displayOrder}
                              </span>
                              {row.hasChildren && (
                                <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                                  {row.childCount} nhánh con
                                </span>
                              )}
                              {row.parentName && (
                                <span className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                                  Thuộc: {row.parentName}
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 text-xs text-slate-500">
                              {c.description || 'Chuyên mục nội dung'}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <a
                          href={publicHref}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex max-w-[230px] items-center gap-1 rounded-md bg-slate-100 px-2 py-1 font-mono text-xs text-slate-700 hover:bg-slate-200/70 hover:text-slate-900"
                        >
                          <span className="truncate">{publicHref}</span>
                          <ExternalLink size={11} className="shrink-0 text-slate-400" />
                        </a>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                              isActive
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                : 'border-slate-200 bg-slate-100 text-slate-600'
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                isActive ? 'bg-emerald-500' : 'bg-slate-400'
                              }`}
                            />
                            {isActive ? 'Đang hoạt động' : 'Đã ẩn'}
                          </span>
                          {count === 0 && (
                            <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">
                              Chưa có bài viết
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-slate-800">
                        {count}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-end gap-1.5">
                          {!c.parentId && (
                            <button
                              type="button"
                              title={`Thêm chuyên mục con cho "${c.name}"`}
                              onClick={() => handleOpenCreate(c.id)}
                              className="rounded-lg border border-slate-200 bg-white p-1.5 text-blue-600 transition-colors hover:bg-blue-50 cursor-pointer"
                            >
                              <Plus size={14} />
                            </button>
                          )}
                          <button
                            type="button"
                            title={isActive ? 'Ẩn chuyên mục' : 'Hiện chuyên mục'}
                            onClick={() => toggleActive(c)}
                            className={ROW_ICON_BTN_CLASS}
                          >
                            {isActive ? <EyeOff size={14} /> : <Eye size={14} />}
                          </button>
                          <button
                            type="button"
                            title="Chỉnh sửa"
                            onClick={() => handleOpenEdit(c)}
                            className={ROW_ICON_BTN_CLASS}
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            type="button"
                            title={
                              count > 0
                                ? 'Chuyên mục còn bài viết nên không thể xoá'
                                : 'Xoá'
                            }
                            disabled={count > 0}
                            onClick={() => setPendingDeleteCategory(c)}
                            className="rounded-lg border border-slate-200 bg-white p-1.5 text-rose-600 transition-colors hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-35 cursor-pointer"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <TablePaginationBar
          currentPage={paginated.currentPage}
          totalPages={paginated.totalPages}
          totalItems={paginated.totalItems}
          startIndex={paginated.startIndex}
          endIndex={paginated.endIndex}
          pageSize={pageSize}
          itemLabel="chuyên mục"
          onPageChange={setPage}
          onPageSizeChange={(next) => {
            setPageSize(next);
            setPage(1);
          }}
        />
      </section>

      <ConfirmDialog
        isOpen={Boolean(pendingDeleteCategory)}
        onClose={() => setPendingDeleteCategory(null)}
        onConfirm={() => void confirmRemoveCategory()}
        title="Xoá chuyên mục"
        message={`Bạn có chắc muốn xoá chuyên mục "${pendingDeleteCategory?.name ?? ''}"? Hành động này không thể hoàn tác.`}
        confirmLabel="Xoá chuyên mục"
        tone="danger"
      />
    </div>
  );
}
