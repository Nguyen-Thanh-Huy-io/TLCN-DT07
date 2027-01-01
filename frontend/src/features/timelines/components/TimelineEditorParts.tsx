'use client';

import React from 'react';
import {
  AlertCircle, AlertTriangle, ArrowDown, ArrowLeft, ArrowUp,
  CheckCircle2, ExternalLink, Eye, History, MapPin, Save, Trash2, Upload,
} from 'lucide-react';
import { ContentStatus } from '@/constants/enums';
import type { ContentStatusValue } from '@/services/entities/article.service';
import { PUBLIC_ROUTES } from '@/services/public/public-content.service';
import { StatusPill, YearInput } from '@/features/articles/components/ArticleList';
import { ArchiveStatusButton } from '@/components/common/CommonUi';
import { LoadingButton, LoadingButtonVariant } from '@/components/common/LoadingButton';
import type { validateTimelineEditor } from '../utils/timeline-editor-validation.util';
import {
  TimelineEditorTab,
  TimelineSaveAction,
  getSaveButtonLabel,
  type NodeDraft,
} from '../utils/timeline-editor.util';
import {
  TimelineNodeArticlesField,
  TimelineNodeImageField,
} from './TimelineNodeMediaFields';
import {
  NodeArticleSearchBox,
  TimelineCoverImageField,
} from './TimelineEditorInputs';

export { NodeArticleSearchBox, TimelineCoverImageField };

const NODE_INPUT_CLS =
  'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-slate-400';
const NODE_INPUT_ERROR_CLS =
  'w-full rounded-lg border border-red-400 bg-red-50/40 px-3 py-2 text-sm text-slate-800 outline-none focus:border-red-500';
const NODE_LABEL_CLS = 'mb-1 block text-xs font-bold uppercase tracking-wide text-slate-600';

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
  reviewerName,
  savedSlug,
  isArchived,
  canEdit,
  isReviewer,
  canPublish = false,
  canArchive,
  saving,
  savingAction,
  onBack,
  onSave,
  onArchiveStatus,
  onOpenHistory,
  onPreview,
}: {
  title: string;
  timelineId?: string;
  status: ContentStatusValue;
  reviewerName?: string | null;
  savedSlug: string | null;
  isArchived: boolean;
  canEdit: boolean;
  isReviewer: boolean;
  canPublish?: boolean;
  canArchive?: boolean;
  saving: boolean;
  savingAction: TimelineSaveAction | null;
  onBack: () => void;
  onSave: (nextStatus?: ContentStatusValue, actionKey?: TimelineSaveAction) => void;
  onArchiveStatus?: (nextStatus: ContentStatusValue, archiveReason?: string) => void;
  onOpenHistory: () => void;
  onPreview?: () => void;
}) {
  const isPublished = status === ContentStatus.PUBLISHED;
  const effectiveCanArchive = canArchive ?? isReviewer;
  const showPendingBanner = status === ContentStatus.PENDING_REVIEW && !canPublish;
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
        {timelineId && reviewerName?.trim() && (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50/70 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
            <CheckCircle2 size={12} className="shrink-0 text-emerald-600" />
            <span className="max-w-[180px] truncate">Duyệt bởi: {reviewerName.trim()}</span>
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {onPreview && (
          <button
            type="button"
            onClick={onPreview}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 cursor-pointer"
          >
            <Eye size={14} /> Xem trước
          </button>
        )}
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
            {showPendingBanner ? (
              <div className="flex items-center gap-2">
                <span className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800">
                  Đang chờ duyệt
                </span>
                <LoadingButton
                  variant={LoadingButtonVariant.SECONDARY}
                  loading={savingAction === TimelineSaveAction.DRAFT}
                  loadingText="Đang rút..."
                  disabled={saving}
                  onClick={() => onSave(ContentStatus.DRAFT, TimelineSaveAction.DRAFT)}
                  className="!h-9 !text-xs sm:!text-sm"
                >
                  Rút về nháp
                </LoadingButton>
              </div>
            ) : (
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
                    loading={
                      canPublish
                        ? savingAction === TimelineSaveAction.PUBLISHED
                        : savingAction === TimelineSaveAction.PENDING_REVIEW
                    }
                    loadingText={canPublish ? 'Đang xuất bản...' : 'Đang gửi duyệt...'}
                    disabled={saving}
                    icon={<Upload size={15} />}
                    onClick={() =>
                      onSave(
                        canPublish ? ContentStatus.PUBLISHED : ContentStatus.PENDING_REVIEW,
                        canPublish
                          ? TimelineSaveAction.PUBLISHED
                          : TimelineSaveAction.PENDING_REVIEW,
                      )
                    }
                    className="!h-9 !text-xs sm:!text-sm"
                  >
                    {canPublish ? 'Xuất bản' : 'Gửi duyệt'}
                  </LoadingButton>
                )}
              </>
            )}
          </>
        )}
        {isArchived && canEdit && (
          <>
            <LoadingButton
              variant={LoadingButtonVariant.SECONDARY}
              loading={savingAction === TimelineSaveAction.SAVE}
              loadingText="Đang lưu..."
              disabled={saving}
              icon={<Save size={15} />}
              onClick={() => onSave(undefined, TimelineSaveAction.SAVE)}
              className="!h-9 !text-xs sm:!text-sm"
            >
              Lưu thay đổi
            </LoadingButton>
            {!canPublish && (
              <LoadingButton
                variant={LoadingButtonVariant.PRIMARY}
                loading={savingAction === TimelineSaveAction.PENDING_REVIEW}
                loadingText="Đang gửi duyệt..."
                disabled={saving}
                icon={<Upload size={15} />}
                onClick={() =>
                  onSave(ContentStatus.PENDING_REVIEW, TimelineSaveAction.PENDING_REVIEW)
                }
                className="!h-9 !text-xs sm:!text-sm"
              >
                Gửi duyệt lại
              </LoadingButton>
            )}
          </>
        )}
        {timelineId && effectiveCanArchive && (
          <ArchiveStatusButton
            status={status}
            isReviewer={effectiveCanArchive}
            disabled={saving}
            loading={savingAction === TimelineSaveAction.ARCHIVE}
            itemTitle={title}
            promptReason
            onChangeStatus={(next, reason) =>
              onArchiveStatus
                ? onArchiveStatus(next, reason)
                : onSave(next, TimelineSaveAction.ARCHIVE)
            }
          />
        )}
      </div>
    </div>
  );
}

export function TimelineReadOnlyBanner({
  isSuperAdmin = false,
}: {
  isReviewer: boolean;
  isSuperAdmin?: boolean;
}) {
  return (
    <div
      role="status"
      className="mb-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
    >
      <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-600" />
      <span>
        {isSuperAdmin
          ? 'Tài khoản Quản trị hệ thống không trực tiếp tạo hoặc chỉnh sửa dòng thời gian — chỉ xem và thực hiện thao tác quản trị (lưu trữ / xóa khẩn cấp).'
          : 'Dòng thời gian này thuộc người tạo khác — bạn đang xem ở chế độ chỉ đọc. Chỉ tác giả gốc mới được chỉnh sửa.'}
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
  publishAttempted = false,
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
  publishAttempted?: boolean;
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
  const showPublishDateError = publishAttempted
    ? nodeValidation.publishDateError
    : null;
  const logicErrors = [
    nodeValidation.errors.year,
    nodeValidation.errors.endYear,
    nodeValidation.errors.month,
    nodeValidation.errors.day,
    nodeValidation.errors.imageUrl,
    showPublishDateError,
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
          invalid={Boolean(nodeValidation.errors.year || showPublishDateError)}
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
            className={showPublishDateError ? NODE_INPUT_ERROR_CLS : NODE_INPUT_CLS}
            aria-invalid={Boolean(showPublishDateError) || undefined}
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
        <TimelineNodeArticlesField
          linkedArticles={n.linkedArticles}
          onDetach={(articleId) => {
            const next = n.linkedArticles.filter((x) => x.id !== articleId);
            onUpdate(n.key, { linkedArticles: next, articleId: next[0]?.id ?? null });
          }}
          searchBox={
            <NodeArticleSearchBox
              onPick={(a) => {
                if (n.linkedArticles.some((x) => x.id === a.id)) return;
                const next = [
                  ...n.linkedArticles,
                  { id: a.id, title: a.title, status: a.status },
                ];
                onUpdate(n.key, {
                  linkedArticles: next,
                  articleId: next[0]?.id ?? null,
                  ...(!n.title.trim() ? { title: a.title } : {}),
                });
              }}
            />
          }
        />
        <TimelineNodeImageField
          value={n.imageUrl}
          alt={n.title || 'Ảnh minh họa mốc'}
          error={nodeValidation.errors.imageUrl}
          onChange={(url) => onUpdate(n.key, { imageUrl: url })}
          onError={onError}
        />
      </div>
    </li>
  );
}
