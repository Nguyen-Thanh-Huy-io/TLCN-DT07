'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle, AlertTriangle, ArrowDown, ArrowLeft, ArrowUp,
  ExternalLink, History, MapPin, Save, Search, Trash2, Upload, X,
} from 'lucide-react';
import { APP_ROUTES } from '@/constants/routes';
import { ContentStatus } from '@/constants/enums';
import { extractErrorMessage, UploadApiService } from '@/services/api';
import {
  ArticleApiService,
  type ArticleItem,
  type ContentStatusValue,
} from '@/services/entities/article.service';
import { PUBLIC_ROUTES } from '@/services/public/public-content.service';
import { StatusPill, YearInput } from '@/features/articles/components/ArticleList';
import { ArchiveStatusButton } from '@/components/common/CommonUi';
import { appToast } from '@/components/common/AppToastHost';
import { LoadingButton, LoadingButtonVariant } from '@/components/common/LoadingButton';
import type { validateTimelineEditor } from '../utils/timeline-editor-validation.util';
import {
  TimelineEditorTab,
  TimelineSaveAction,
  getSaveButtonLabel,
  type NodeDraft,
} from '../utils/timeline-editor.util';

const NODE_INPUT_CLS =
  'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-slate-400';
const NODE_INPUT_ERROR_CLS =
  'w-full rounded-lg border border-red-400 bg-red-50/40 px-3 py-2 text-sm text-slate-800 outline-none focus:border-red-500';
const NODE_LABEL_CLS = 'mb-1 block text-xs font-bold uppercase tracking-wide text-slate-600';

export function NodeArticleSearchBox({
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
        setResults(
          (
            await ArticleApiService.list({
              search: query.trim() || undefined,
              limit: 10,
              sort: 'title',
            })
          ).items,
        );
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
          {!loading && results.length === 0 && (
            <li className="px-3 py-2 text-sm text-slate-500">Không có bài viết phù hợp.</li>
          )}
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
                  {[
                    a.category?.name,
                    a.dateText || a.startYear,
                    a.status !== ContentStatus.PUBLISHED ? 'chưa xuất bản' : null,
                  ]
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

export function TimelineEditorTabBar({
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

export function TimelineEditorToolbar({
  title,
  timelineId,
  status,
  savedSlug,
  isArchived,
  canEdit,
  isReviewer,
  saving,
  savingAction,
  onBack,
  onSave,
  onOpenHistory,
}: {
  title: string;
  timelineId?: string;
  status: ContentStatusValue;
  savedSlug: string | null;
  isArchived: boolean;
  canEdit: boolean;
  isReviewer: boolean;
  saving: boolean;
  savingAction: TimelineSaveAction | null;
  onBack: () => void;
  onSave: (nextStatus?: ContentStatusValue, actionKey?: TimelineSaveAction) => void;
  onOpenHistory: () => void;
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
        {timelineId && isPublished && (
          <button
            type="button"
            onClick={onOpenHistory}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 cursor-pointer"
          >
            <History size={14} /> Lịch sử
          </button>
        )}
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
        {!isArchived && canEdit && (
          <>
            <LoadingButton
              variant={isPublished ? LoadingButtonVariant.PRIMARY : LoadingButtonVariant.SECONDARY}
              loading={
                savingAction === TimelineSaveAction.SAVE ||
                savingAction === TimelineSaveAction.DRAFT
              }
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
              {getSaveButtonLabel(isPublished)}
            </LoadingButton>
            {!isPublished && (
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
            {isPublished && (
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
        {timelineId && canEdit && (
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

export function TimelineReadOnlyBanner({ isReviewer }: { isReviewer: boolean }) {
  return (
    <div
      role="status"
      className="mb-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
    >
      <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-600" />
      <span>
        {isReviewer
          ? 'Dòng thời gian này thuộc người tạo khác — bạn đang xem ở chế độ chỉ đọc.'
          : 'Dòng thời gian & Bản đồ lịch sử do Người duyệt (Admin) quản lý. Bạn đang ở chế độ chỉ xem để tham khảo.'}
      </span>
    </div>
  );
}

export function TimelineNodeDraftCard({
  node: n,
  index: i,
  totalNodes,
  nodeValidation,
  submitted,
  titleTouched,
  onMarkTouched,
  onUpdate,
  onMove,
  onRemove,
  onSortByYear,
  onError,
}: {
  node: NodeDraft;
  index: number;
  totalNodes: number;
  nodeValidation: ReturnType<typeof validateTimelineEditor>['nodesByKey'][string];
  submitted: boolean;
  titleTouched: boolean;
  onMarkTouched: (key: string) => void;
  onUpdate: (key: string, patch: Partial<NodeDraft>) => void;
  onMove: (index: number, delta: number) => void;
  onRemove: (key: string) => void;
  onSortByYear: () => void;
  onError: (message: string) => void;
}) {
  const showNodeTitleError =
    submitted || titleTouched ? nodeValidation.errors.title : undefined;
  const logicErrors = [
    nodeValidation.errors.year,
    nodeValidation.errors.endYear,
    nodeValidation.errors.month,
    nodeValidation.errors.day,
    nodeValidation.errors.imageUrl,
  ].filter((msg): msg is string => Boolean(msg));
  const hasVisibleNodeError = Boolean(showNodeTitleError || logicErrors.length > 0);
  const cardBorderClass = hasVisibleNodeError
    ? 'border-red-300 bg-red-50/20'
    : nodeValidation.warnings.length > 0
      ? 'border-amber-300 bg-amber-50/20'
      : 'border-slate-200';
  const monthInvalid = Boolean(nodeValidation.errors.month);
  const dayInvalid = Boolean(nodeValidation.errors.day);

  return (
    <li className={`rounded-lg border p-4 transition-colors ${cardBorderClass}`}>
      <div className="mb-3 flex items-start gap-2">
        <span className="mt-1.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white">
          {i + 1}
        </span>
        <div className="min-w-0 flex-1">
          <input
            className={`${showNodeTitleError ? NODE_INPUT_ERROR_CLS : NODE_INPUT_CLS} font-semibold`}
            aria-invalid={Boolean(showNodeTitleError) || undefined}
            value={n.title}
            onBlur={() => onMarkTouched(`nodeTitle:${n.key}`)}
            onChange={(e) => {
              onUpdate(n.key, { title: e.target.value });
              onMarkTouched(`nodeTitle:${n.key}`);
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
        <button
          type="button"
          onClick={() => onMove(i, -1)}
          disabled={i === 0}
          className="mt-0.5 rounded border border-slate-200 bg-white p-1.5 disabled:opacity-30"
          title="Lên"
        >
          <ArrowUp size={14} />
        </button>
        <button
          type="button"
          onClick={() => onMove(i, 1)}
          disabled={i === totalNodes - 1}
          className="mt-0.5 rounded border border-slate-200 bg-white p-1.5 disabled:opacity-30"
          title="Xuống"
        >
          <ArrowDown size={14} />
        </button>
        <button
          type="button"
          onClick={() => onRemove(n.key)}
          className="mt-0.5 rounded border border-slate-200 bg-white p-1.5 text-red-600 hover:bg-red-50"
          title="Xoá mốc"
        >
          <Trash2 size={14} />
        </button>
      </div>

      {logicErrors.length > 0 && (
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
      )}

      {nodeValidation.warnings.length > 0 && (
        <div className="mb-3 space-y-1 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          {nodeValidation.warnings.map((warning) => (
            <p key={warning} className="flex items-start gap-1.5">
              <AlertTriangle size={14} className="mt-0.5 shrink-0 text-amber-600" />
              <span>{warning}</span>
            </p>
          ))}
          {nodeValidation.hasOrderWarning && totalNodes > 1 && (
            <button
              type="button"
              onClick={onSortByYear}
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
          onChange={(v) => onUpdate(n.key, { year: v })}
        />
        <div>
          <label className={NODE_LABEL_CLS}>Tháng / ngày</label>
          <div className="flex gap-2">
            <input
              className={monthInvalid ? NODE_INPUT_ERROR_CLS : NODE_INPUT_CLS}
              aria-invalid={monthInvalid || undefined}
              type="number"
              min={1}
              max={12}
              placeholder="Th"
              value={n.month ?? ''}
              onChange={(e) =>
                onUpdate(n.key, { month: e.target.value ? Number(e.target.value) : null })
              }
            />
            <input
              className={dayInvalid ? NODE_INPUT_ERROR_CLS : NODE_INPUT_CLS}
              aria-invalid={dayInvalid || undefined}
              type="number"
              min={1}
              max={31}
              placeholder="Ng"
              value={n.day ?? ''}
              onChange={(e) =>
                onUpdate(n.key, { day: e.target.value ? Number(e.target.value) : null })
              }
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
          onChange={(v) => onUpdate(n.key, { endYear: v })}
        />
        <div>
          <label className={NODE_LABEL_CLS}>Nhãn niên đại</label>
          <input
            className={NODE_INPUT_CLS}
            value={n.dateText ?? ''}
            onChange={(e) => onUpdate(n.key, { dateText: e.target.value })}
            placeholder="trống = ghép từ số"
          />
        </div>
        <div className="sm:col-span-4">
          <label className={NODE_LABEL_CLS}>Mô tả ngắn</label>
          <textarea
            className={`${NODE_INPUT_CLS} min-h-[60px]`}
            value={n.description ?? ''}
            onChange={(e) => onUpdate(n.key, { description: e.target.value })}
          />
        </div>
        <div className="sm:col-span-2">
          <label className={NODE_LABEL_CLS}>
            Bài viết gắn với mốc ({n.linkedArticles.length})
          </label>
          {n.linkedArticles.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-1.5">
              {n.linkedArticles.map((art) => (
                <span key={art.id} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700">
                  <Link href={APP_ROUTES.ARTICLES.DETAIL(art.id)} className="hover:underline">{art.title}</Link>
                  <button
                    type="button"
                    aria-label={`Bỏ bài ${art.title}`}
                    onClick={() => {
                      const next = n.linkedArticles.filter((x) => x.id !== art.id);
                      onUpdate(n.key, { linkedArticles: next, articleId: next[0]?.id ?? null });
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
              onUpdate(n.key, { linkedArticles: next, articleId: next[0]?.id ?? null, ...(!n.title.trim() ? { title: a.title } : {}) });
            }}
          />
        </div>
        <div className="sm:col-span-2">
          <label className={NODE_LABEL_CLS}>Ảnh minh họa mốc</label>
          <div className="flex items-center gap-2">
            <input
              className={`${nodeValidation.errors.imageUrl ? NODE_INPUT_ERROR_CLS : NODE_INPUT_CLS} flex-1`}
              aria-invalid={Boolean(nodeValidation.errors.imageUrl) || undefined}
              value={n.imageUrl ?? ''}
              onChange={(e) => onUpdate(n.key, { imageUrl: e.target.value })}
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
                    const uploaded = await appToast.promise(UploadApiService.uploadImage(file), {
                      loading: { title: 'Đang tải ảnh mốc lên...', message: file.name },
                      success: { title: 'Đã tải ảnh mốc thành công' },
                      error: (err) => ({ title: 'Tải ảnh thất bại', message: extractErrorMessage(err, 'Không tải được ảnh mốc lên máy chủ.') }),
                    });
                    if (uploaded?.url) onUpdate(n.key, { imageUrl: uploaded.url });
                  } catch (err) {
                    onError(extractErrorMessage(err, 'Không tải được ảnh mốc lên máy chủ.'));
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
}
