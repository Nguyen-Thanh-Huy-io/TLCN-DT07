'use client';

import React from 'react';
import Link from 'next/link';
import { Trash2 } from 'lucide-react';
import { ContentStatus } from '@/constants/enums';
import { APP_ROUTES } from '@/constants/routes';
import { TopicCoverImagePicker } from './TopicCoverImagePicker';
import { ArchiveStatusButton } from '@/components/common/CommonUi';
import { LoadingButton, LoadingButtonVariant } from '@/components/common/LoadingButton';

// === TopicEditorHeader.tsx ===
export enum PublishActionType {
  DRAFT = 'DRAFT',
  PUBLISH = 'PUBLISH',
}

export interface PublishActionMeta {
  targetStatus: ContentStatus;
  labelCreate: string;
  labelEdit: string;
  loadingLabel: string;
}

export const PUBLISH_ACTION_CONFIG: Record<PublishActionType, PublishActionMeta> = {
  [PublishActionType.DRAFT]: {
    targetStatus: ContentStatus.DRAFT,
    labelCreate: 'Lưu bản nháp',
    labelEdit: 'Chuyển về bản nháp',
    loadingLabel: 'Đang lưu nháp...',
  },
  [PublishActionType.PUBLISH]: {
    targetStatus: ContentStatus.PUBLISHED,
    labelCreate: 'Xuất bản chủ đề',
    labelEdit: 'Lưu & Xuất bản',
    loadingLabel: 'Đang xuất bản...',
  },
};

export interface TopicEditorHeaderProps {
  isEditMode: boolean;
  topicId?: string;
  topicName?: string;
  status: ContentStatus;
  savingAction: PublishActionType | null;
  onCancel: () => void;
  onAction: (action: PublishActionType) => void;
  isReviewer: boolean;
  archiveBusy: boolean;
  onChangeArchiveStatus: (next: ContentStatus, archiveReason?: string) => void;
  deleteBusy?: boolean;
  onOpenDelete?: () => void;
}

export function TopicEditorHeader({
  isEditMode,
  topicName,
  status,
  savingAction,
  onCancel,
  onAction,
  isReviewer,
  archiveBusy,
  onChangeArchiveStatus,
  deleteBusy = false,
  onOpenDelete,
}: TopicEditorHeaderProps) {
  const isArchived = status === ContentStatus.ARCHIVED;
  const isDraftSaving = savingAction === PublishActionType.DRAFT;
  const isPublishSaving = savingAction === PublishActionType.PUBLISH;
  const canDelete = isEditMode && isReviewer && status !== ContentStatus.PUBLISHED && Boolean(onOpenDelete);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-6 border-b border-slate-200">
      <div className="min-w-0">
        <div className="flex items-center gap-1.5 text-xs text-slate-500 mb-1">
          <Link href={APP_ROUTES.CURRICULUM} className="hover:text-slate-900 transition">
            Chủ đề học tập
          </Link>
          <span>/</span>
          <span className="text-slate-800 font-medium">
            {isEditMode ? 'Chỉnh sửa' : 'Tạo mới'}
          </span>
        </div>

        <h1 className="text-xl font-bold text-slate-900 tracking-tight">
          {isEditMode ? 'Chỉnh sửa chủ đề' : 'Thêm chủ đề mới'}
        </h1>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          disabled={Boolean(savingAction)}
        >
          Hủy bỏ
        </button>

        {canDelete && (
          <button
            type="button"
            onClick={onOpenDelete}
            disabled={Boolean(savingAction) || deleteBusy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 transition hover:border-rose-300 hover:bg-rose-100 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Trash2 size={14} aria-hidden="true" />
            <span>Xóa</span>
          </button>
        )}

        {isEditMode && (
          <ArchiveStatusButton
            status={status}
            isReviewer={isReviewer}
            disabled={Boolean(savingAction) || archiveBusy}
            itemTitle={topicName}
            promptReason
            onChangeStatus={onChangeArchiveStatus}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 cursor-pointer disabled:opacity-50"
          />
        )}

        {!isArchived && status !== ContentStatus.PUBLISHED && (
          <LoadingButton
            variant={LoadingButtonVariant.CUSTOM}
            loading={isDraftSaving}
            loadingText={PUBLISH_ACTION_CONFIG[PublishActionType.DRAFT].loadingLabel}
            spinnerSize={13}
            disabled={Boolean(savingAction)}
            onClick={() => onAction(PublishActionType.DRAFT)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isEditMode
              ? PUBLISH_ACTION_CONFIG[PublishActionType.DRAFT].labelEdit
              : PUBLISH_ACTION_CONFIG[PublishActionType.DRAFT].labelCreate}
          </LoadingButton>
        )}

        {!isArchived && (
          <LoadingButton
            variant={LoadingButtonVariant.CUSTOM}
            loading={isPublishSaving}
            loadingText={PUBLISH_ACTION_CONFIG[PublishActionType.PUBLISH].loadingLabel}
            spinnerSize={14}
            disabled={Boolean(savingAction)}
            onClick={() => onAction(PublishActionType.PUBLISH)}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {isEditMode
              ? status === ContentStatus.PUBLISHED
                ? 'Lưu thay đổi'
                : PUBLISH_ACTION_CONFIG[PublishActionType.PUBLISH].labelEdit
              : PUBLISH_ACTION_CONFIG[PublishActionType.PUBLISH].labelCreate}
          </LoadingButton>
        )}
      </div>
    </div>
  );
}

// === TopicInspectorSidebar.tsx ===
export interface TimelinePreviewItem {
  id: string;
  name: string;
  displayOrder: number;
  isCurrent: boolean;
  isShifted?: boolean;
}

export interface TopicInspectorSidebarProps {
  isEditMode: boolean;
  status: ContentStatus;
  createdAt: string;
  updatedAt: string;
  displayOrder: number;
  onSelectDisplayOrder: (order: number) => void;
  parentBreadcrumbPath: string;
  previewTimeline: TimelinePreviewItem[];
  coverImageUrl: string;
  onCoverImageChange: (url: string) => void;
  actionLoading: boolean;
  onOpenCurriculumPreview: () => void;
}

function TopicLiveTimelinePreview({
  displayOrder,
  parentBreadcrumbPath,
  previewTimeline,
  onSelectDisplayOrder,
  onOpenCurriculumPreview,
}: {
  displayOrder: number;
  parentBreadcrumbPath: string;
  previewTimeline: TimelinePreviewItem[];
  onSelectDisplayOrder: (order: number) => void;
  onOpenCurriculumPreview: () => void;
}) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5">
      <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100">
        <h3 className="text-sm font-semibold text-slate-900">
          Vị trí trong nhánh
        </h3>
        <span className="text-[11px] font-mono font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded tabular-nums">
          #{String(displayOrder).padStart(2, '0')}
        </span>
      </div>

      <div className="text-xs text-slate-500 mb-3 bg-slate-50 px-3 py-2 rounded-lg border border-slate-200/70">
        <div className="text-[11px] text-slate-400 mb-0.5">Đường dẫn</div>
        <div className="font-medium text-slate-800">{parentBreadcrumbPath}</div>
      </div>

      <div className="space-y-1.5 max-h-[340px] overflow-y-auto pr-1">
        <div className="text-[11px] text-slate-500 mb-1.5 flex items-center justify-between">
          <span>Thứ tự hiển thị</span>
          <span className="tabular-nums text-slate-400">{previewTimeline.length} mục</span>
        </div>

        {previewTimeline.map((item, index) => {
          const isTarget = item.isCurrent;

          return (
            <div
              key={item.id}
              onClick={() => {
                if (!isTarget) onSelectDisplayOrder(index + 1);
              }}
              className={`group flex items-center justify-between px-3 py-2 rounded-lg border transition cursor-pointer text-xs ${
                isTarget
                  ? 'bg-slate-900 text-white font-semibold border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 hover:border-slate-300'
              }`}
              title={isTarget ? 'Vị trí của chủ đề đang sửa' : `Chèn vào vị trí #${index + 1}`}
            >
              <div className="flex items-center gap-2 min-w-0 pr-2">
                <span
                  className={`font-mono text-[11px] tabular-nums shrink-0 ${
                    isTarget ? 'text-slate-300' : 'text-slate-400'
                  }`}
                >
                  #{String(item.displayOrder).padStart(2, '0')}
                </span>
                <span className="truncate" title={item.name}>
                  {item.name}
                </span>
              </div>

              <div className="shrink-0">
                {isTarget ? (
                  <span className="text-[10px] bg-white/15 text-white font-medium px-1.5 py-0.5 rounded">
                    Đang sửa
                  </span>
                ) : (
                  <span className="text-[10px] text-slate-400 opacity-0 transition group-hover:opacity-100">
                    Đặt đây
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-3 pt-3 border-t border-slate-100 flex justify-end text-xs">
        <button
          type="button"
          onClick={onOpenCurriculumPreview}
          className="text-slate-600 hover:text-slate-900 font-medium cursor-pointer underline underline-offset-2"
        >
          Xem toàn cây ↗
        </button>
      </div>
    </div>
  );
}

export function TopicInspectorSidebar({
  isEditMode,
  status,
  createdAt,
  updatedAt,
  displayOrder,
  onSelectDisplayOrder,
  parentBreadcrumbPath,
  previewTimeline,
  coverImageUrl,
  onCoverImageChange,
  actionLoading,
  onOpenCurriculumPreview,
}: TopicInspectorSidebarProps) {
  return (
    <div className="space-y-5">
      <TopicLiveTimelinePreview
        displayOrder={displayOrder}
        parentBreadcrumbPath={parentBreadcrumbPath}
        previewTimeline={previewTimeline}
        onSelectDisplayOrder={onSelectDisplayOrder}
        onOpenCurriculumPreview={onOpenCurriculumPreview}
      />

      {isEditMode && (
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-2.5">
            Trạng thái
          </h3>

          <div className="flex items-center gap-2 mb-2">
            <span
              className={`w-2 h-2 rounded-full ${
                status === ContentStatus.PUBLISHED
                  ? 'bg-emerald-500'
                  : status === ContentStatus.DRAFT
                    ? 'bg-amber-500'
                    : 'bg-slate-400'
              }`}
            />
            <span className="text-xs font-semibold text-slate-800">
              {status === ContentStatus.PUBLISHED
                ? 'Đang xuất bản'
                : status === ContentStatus.DRAFT
                  ? 'Bản nháp'
                  : status === ContentStatus.PENDING_REVIEW
                    ? 'Đang chờ duyệt'
                    : 'Đã lưu trữ'}
            </span>
          </div>

          {createdAt && (
            <div className="pt-2.5 border-t border-slate-100 text-[11px] text-slate-500 space-y-0.5 tabular-nums">
              <div>Tạo ngày: {new Date(createdAt).toLocaleDateString('vi-VN')}</div>
              {updatedAt && <div>Cập nhật: {new Date(updatedAt).toLocaleDateString('vi-VN')}</div>}
            </div>
          )}
        </div>
      )}

      <TopicCoverImagePicker
        value={coverImageUrl}
        onChange={onCoverImageChange}
        disabled={actionLoading}
      />
    </div>
  );
}
