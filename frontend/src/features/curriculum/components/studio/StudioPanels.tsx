'use client';

import React from 'react';
import { AlertTriangle, Users } from 'lucide-react';
import { ContentStatus, IconName } from '@/constants/enums';
import { Icon } from '@/components/icons/Icon';
import { LearningPathItem } from '@/services/entities/learner.service';
import { StudioTab } from '../HisgoStudioView';
import { STATUS_LABEL_MAP } from '@/constants/ui-theme';
import { StatusPill } from '@/features/articles/components/ArticleList';
import { ArchiveStatusButton } from '@/components/common/CommonUi';

export { LearningPathListPanel } from './LearningPathListPanel';

// --- LearningPathToolbar.tsx ---
interface LearningPathToolbarProps {
  currentPath: LearningPathItem;
  onBackToList: () => void;
  onOpenEditPath: () => void;
  onOpenCreateLesson: () => void;
  onChangePathStatus: (next: ContentStatus, archiveReason?: string) => void;
  onDeletePath?: () => void;
  /** Chỉ tác giả tạo lộ trình mới được sửa/xóa/thêm bài/gửi duyệt. */
  isOwner: boolean;
  /** Chỉ Admin được xuất bản trực tiếp lộ trình / chặng. */
  canPublish: boolean;
  /** Admin và SuperAdmin được lưu trữ / khôi phục lưu trữ. */
  canArchive?: boolean;
  actionLoading: boolean;
}

function DraftPathActionButton({
  inDraftTrack,
  canPublish,
  actionLoading,
  onChangePathStatus,
  onBackToList,
}: {
  inDraftTrack: boolean;
  canPublish: boolean;
  actionLoading: boolean;
  onChangePathStatus: (next: ContentStatus, archiveReason?: string) => void;
  onBackToList: () => void;
}) {
  if (inDraftTrack) {
    const hint = canPublish
      ? 'Mạch chứa chặng này chưa xuất bản — xuất bản đồng bộ từ thanh tiêu đề mạch'
      : 'Mạch chứa chặng này chưa xuất bản — gửi duyệt đồng bộ từ thanh tiêu đề mạch';
    return (
      <button
        type="button"
        onClick={onBackToList}
        title={hint}
        className="secondary-button !h-8 !text-xs !px-3"
      >
        <span>{canPublish ? 'Xuất bản ở Mạch' : 'Gửi duyệt ở Mạch'}</span>
      </button>
    );
  }
  const targetStatus = canPublish
    ? ContentStatus.PUBLISHED
    : ContentStatus.PENDING_REVIEW;
  return (
    <button
      type="button"
      onClick={() => onChangePathStatus(targetStatus)}
      disabled={actionLoading}
      className="!h-8 !text-xs !px-3 font-semibold rounded-lg flex items-center gap-1.5 bg-slate-900 text-white hover:bg-slate-800 transition-all cursor-pointer disabled:opacity-50"
    >
      <Icon name={IconName.CHECK} size={13} />
      <span>{canPublish ? 'Xuất bản' : 'Gửi duyệt'}</span>
    </button>
  );
}

function PathStatusActions({
  status,
  inDraftTrack,
  canPublish,
  actionLoading,
  onChangePathStatus,
  onBackToList,
}: {
  status: ContentStatus;
  inDraftTrack: boolean;
  canPublish: boolean;
  actionLoading: boolean;
  onChangePathStatus: (next: ContentStatus, archiveReason?: string) => void;
  onBackToList: () => void;
}) {
  if (status === ContentStatus.ARCHIVED) {
    if (canPublish) return null;
    return (
      <button
        type="button"
        onClick={() => onChangePathStatus(ContentStatus.PENDING_REVIEW)}
        disabled={actionLoading}
        className="!h-8 !text-xs !px-3 font-semibold rounded-lg flex items-center gap-1.5 bg-slate-900 text-white hover:bg-slate-800 transition-all cursor-pointer disabled:opacity-50"
      >
        <Icon name={IconName.CHECK} size={13} />
        <span>Gửi duyệt lại</span>
      </button>
    );
  }
  if (status === ContentStatus.DRAFT || status === ContentStatus.REJECTED) {
    return (
      <DraftPathActionButton
        inDraftTrack={inDraftTrack}
        canPublish={canPublish}
        actionLoading={actionLoading}
        onChangePathStatus={onChangePathStatus}
        onBackToList={onBackToList}
      />
    );
  }
  if (status === ContentStatus.PENDING_REVIEW) {
    return (
      <div className="flex items-center gap-2">
        {canPublish ? (
          <button
            type="button"
            onClick={() => onChangePathStatus(ContentStatus.PUBLISHED)}
            disabled={actionLoading}
            className="!h-8 !text-xs !px-3 font-semibold rounded-lg flex items-center gap-1.5 bg-slate-900 text-white hover:bg-slate-800 transition-all cursor-pointer disabled:opacity-50"
          >
            <Icon name={IconName.CHECK} size={13} />
            <span>Xuất bản</span>
          </button>
        ) : (
          <span className="text-xs font-semibold rounded-lg px-2.5 py-1.5 bg-amber-50 text-amber-800 border border-amber-200">
            Đang chờ duyệt
          </span>
        )}
        <button
          type="button"
          onClick={() => onChangePathStatus(ContentStatus.DRAFT)}
          disabled={actionLoading}
          className="secondary-button !h-8 !text-xs !px-3"
        >
          Rút về nháp
        </button>
      </div>
    );
  }
  if (status === ContentStatus.PUBLISHED) {
    return (
      <span className="text-xs font-semibold rounded-lg px-2.5 py-1.5 bg-emerald-50 text-emerald-800 border border-emerald-200">
        {STATUS_LABEL_MAP[ContentStatus.PUBLISHED]}
      </span>
    );
  }
  return (
    <span className="text-xs font-semibold rounded-lg px-2.5 py-1.5 bg-slate-100 text-slate-700">
      {STATUS_LABEL_MAP[status] ?? 'Bản nháp — người duyệt sẽ xuất bản'}
    </span>
  );
}

/** Thanh tiêu đề của màn CHI TIẾT 1 Lộ trình (sau khi đã chọn từ LearningPathListPanel)
 * — không còn dropdown chọn lộ trình ở đây nữa (List → Detail: việc chọn lộ trình đã
 * xảy ra ở màn danh sách trước đó), chỉ còn nút "Quay lại" + nhóm hành động. */
export function LearningPathToolbar({
  currentPath,
  onBackToList,
  onOpenEditPath,
  onOpenCreateLesson,
  onChangePathStatus,
  onDeletePath,
  isOwner,
  canPublish,
  canArchive,
  actionLoading,
}: LearningPathToolbarProps) {
  const effectiveCanArchive = canArchive ?? canPublish;
  const enrolledCount = currentPath._count?.enrollments ?? 0;
  const archiveConfirmMessage =
    enrolledCount > 0
      ? `Hiện có ${enrolledCount} học viên đang theo học lộ trình này — họ vẫn có thể tiếp tục học nhưng người mới sẽ không đăng ký được. Bạn có thể xuất bản lại bất cứ lúc nào.`
      : undefined;
  const canDeleteCurrent =
    isOwner &&
    (effectiveCanArchive || currentPath.status !== ContentStatus.PUBLISHED) &&
    enrolledCount === 0 &&
    Boolean(onDeletePath);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="space-y-1">
          <button
            type="button"
            onClick={onBackToList}
            className="flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900 transition cursor-pointer"
          >
            <span>←</span>
            <span>Danh sách lộ trình</span>
          </button>

          <div className="flex items-center gap-1.5">
            <h2 className="text-lg font-bold text-slate-900">{currentPath.title}</h2>
            {isOwner && (
              <button
                type="button"
                onClick={onOpenEditPath}
                title="Sửa thông tin lộ trình này"
                className="p-1 text-slate-500 hover:text-slate-900 rounded shrink-0 cursor-pointer"
              >
                <Icon name={IconName.EDIT} size={14} />
              </button>
            )}
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-600">
            <span className="font-semibold text-slate-800">{currentPath.chapters?.length || 0} chương</span>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium tabular-nums ${
                enrolledCount > 0
                  ? 'bg-slate-100 text-slate-700'
                  : 'bg-slate-50 text-slate-400'
              }`}
            >
              <Users size={11} aria-hidden="true" />
              {enrolledCount} học viên
            </span>
            {currentPath.description && (
              <>
                <span className="text-slate-400">&bull;</span>
                <span className="truncate max-w-md">{currentPath.description}</span>
              </>
            )}
          </div>
        </div>

        {/* Nhóm nút: 2 thao tác phụ (viền) tách biệt bằng 1 vạch khỏi 1 thao tác chính (nền đặc) */}
        <div className="flex items-center gap-2">
          {isOwner && (
            <div className="flex items-center gap-1.5 pr-2 border-r border-slate-200">
              <button
                type="button"
                id="btn-add-lesson-from-path"
                onClick={onOpenCreateLesson}
                className="secondary-button !h-8 !text-xs !px-3"
              >
                <Icon name={IconName.PLUS} size={13} />
                <span>Soạn bài học mới</span>
              </button>
            </div>
          )}

          <ArchiveStatusButton
            status={currentPath.status}
            isReviewer={effectiveCanArchive}
            disabled={actionLoading}
            confirmMessage={archiveConfirmMessage}
            itemTitle={currentPath.title}
            promptReason
            onChangeStatus={onChangePathStatus}
            className="secondary-button !h-8 !text-xs !px-3"
          />
          {canDeleteCurrent && onDeletePath && (
            <button
              type="button"
              onClick={onDeletePath}
              disabled={actionLoading}
              title="Xóa vĩnh viễn lộ trình này"
              className="!h-8 !text-xs !px-3 font-semibold rounded-lg border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
            >
              <Icon name={IconName.TRASH} size={13} />
              <span>Xóa lộ trình</span>
            </button>
          )}
          {isOwner ? (
            <PathStatusActions
              status={currentPath.status}
              inDraftTrack={
                Boolean(currentPath.trackId) &&
                currentPath.track?.status !== ContentStatus.PUBLISHED
              }
              canPublish={canPublish}
              actionLoading={actionLoading}
              onChangePathStatus={onChangePathStatus}
              onBackToList={onBackToList}
            />
          ) : (
            <StatusPill status={currentPath.status} />
          )}
        </div>
      </div>

      {currentPath.status === ContentStatus.REJECTED && currentPath.rejectionReason && (
        <div
          role="alert"
          className="mt-3 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
        >
          <AlertTriangle size={14} className="mt-0.5 shrink-0 text-rose-600" />
          <p className="whitespace-pre-line break-words">
            <strong className="font-semibold">Lý do từ chối:</strong>{' '}
            {currentPath.rejectionReason}
          </p>
        </div>
      )}
      {currentPath.status === ContentStatus.ARCHIVED && currentPath.rejectionReason && (
        <div
          role="status"
          className="mt-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900"
        >
          <AlertTriangle size={14} className="mt-0.5 shrink-0 text-amber-600" />
          <p className="whitespace-pre-line break-words">
            <strong className="font-semibold">Lý do lưu trữ:</strong>{' '}
            {currentPath.rejectionReason}
          </p>
        </div>
      )}
    </>
  );
}

// --- StudioHeader.tsx ---
interface StudioHeaderProps {
  activeTab: StudioTab;
  onTabChange: (tab: StudioTab) => void;
  currentPath: LearningPathItem | null;
}

const STUDIO_TAB_BASE_CLASS =
  'inline-flex items-center gap-2 border-b-2 pb-3 text-sm transition-colors cursor-pointer whitespace-nowrap';
const STUDIO_TAB_ACTIVE_CLASS = 'border-slate-900 font-semibold text-slate-900';
const STUDIO_TAB_INACTIVE_CLASS =
  'border-transparent font-medium text-slate-500 hover:text-slate-800';

/** Header chuẩn CMS + thanh 3 tab ngang duy nhất của HISGO Studio. */
export function StudioHeader({ activeTab, onTabChange, currentPath }: StudioHeaderProps) {
  return (
    <header className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Quản lý chương trình học
            </h1>
            {currentPath && <StatusPill status={currentPath.status} />}
          </div>
        </div>
      </div>

      <nav
        aria-label="Phân vùng chương trình học"
        className="flex items-center gap-6 overflow-x-auto border-b border-slate-200"
      >
        <button
          type="button"
          id="tab-curriculum-chapters"
          onClick={() => onTabChange(StudioTab.CURRICULUM)}
          className={`${STUDIO_TAB_BASE_CLASS} ${
            activeTab === StudioTab.CURRICULUM
              ? STUDIO_TAB_ACTIVE_CLASS
              : STUDIO_TAB_INACTIVE_CLASS
          }`}
        >
          <span>Lộ trình &amp; Mạch</span>
        </button>

        <button
          type="button"
          id="btn-switch-tree"
          onClick={() => onTabChange(StudioTab.TOPIC_TREE)}
          className={`${STUDIO_TAB_BASE_CLASS} ${
            activeTab === StudioTab.TOPIC_TREE
              ? STUDIO_TAB_ACTIVE_CLASS
              : STUDIO_TAB_INACTIVE_CLASS
          }`}
        >
          <span>Chủ đề</span>
        </button>

        <button
          type="button"
          id="tab-lesson-library"
          onClick={() => onTabChange(StudioTab.LESSON_LIBRARY)}
          className={`${STUDIO_TAB_BASE_CLASS} ${
            activeTab === StudioTab.LESSON_LIBRARY
              ? STUDIO_TAB_ACTIVE_CLASS
              : STUDIO_TAB_INACTIVE_CLASS
          }`}
        >
          <span>Thư viện bài học</span>
        </button>
      </nav>
    </header>
  );
}
