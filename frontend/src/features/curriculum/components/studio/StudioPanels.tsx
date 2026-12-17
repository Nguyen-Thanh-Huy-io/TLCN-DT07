'use client';

import React from 'react';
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
  onChangePathStatus: (next: ContentStatus) => void;
  onDeletePath?: () => void;
  /** Chỉ người duyệt được xuất bản / chuyển về nháp. */
  canPublish: boolean;
  actionLoading: boolean;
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
  canPublish,
  actionLoading,
}: LearningPathToolbarProps) {
  return (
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
          <button
            type="button"
            onClick={onOpenEditPath}
            title="Sửa thông tin lộ trình này"
            className="p-1 text-slate-500 hover:text-slate-900 rounded shrink-0 cursor-pointer"
          >
            <Icon name={IconName.EDIT} size={14} />
          </button>
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-600">
          <span className="font-semibold text-slate-800">{currentPath.chapters?.length || 0} chương</span>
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

        <ArchiveStatusButton
          status={currentPath.status}
          isReviewer={canPublish}
          disabled={actionLoading}
          onChangeStatus={onChangePathStatus}
          className="secondary-button !h-8 !text-xs !px-3"
        />
        {canPublish && onDeletePath && (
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
        {currentPath.status === ContentStatus.ARCHIVED ? null : canPublish ? (
        <button
          type="button"
          onClick={() =>
            onChangePathStatus(
              currentPath.status === ContentStatus.PUBLISHED ? ContentStatus.DRAFT : ContentStatus.PUBLISHED,
            )
          }
          disabled={actionLoading}
          className={`!h-8 !text-xs !px-3 font-semibold rounded-lg flex items-center gap-1.5 transition-all cursor-pointer ${
            currentPath.status === ContentStatus.PUBLISHED
              ? 'border border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
              : 'bg-slate-900 text-white hover:bg-slate-800'
          }`}
        >
          <Icon name={IconName.CHECK} size={13} />
          <span>{currentPath.status === ContentStatus.PUBLISHED ? 'Chuyển về Nháp' : 'Xuất bản Lộ trình'}</span>
        </button>
        ) : (
          <span className="text-xs font-semibold rounded-lg px-2.5 py-1.5 bg-slate-100 text-slate-700">
            {currentPath.status === ContentStatus.PUBLISHED ? STATUS_LABEL_MAP[ContentStatus.PUBLISHED] : 'Bản nháp — người duyệt sẽ xuất bản'}
          </span>
        )}
      </div>
    </div>
  );
}

// --- StudioHeader.tsx ---
interface StudioHeaderProps {
  activeTab: StudioTab;
  onTabChange: (tab: StudioTab) => void;
  currentPath: LearningPathItem | null;
  libraryCount: number;
}

const STUDIO_TAB_BASE_CLASS =
  'inline-flex items-center gap-2 border-b-2 pb-3 text-sm transition-colors cursor-pointer whitespace-nowrap';
const STUDIO_TAB_ACTIVE_CLASS = 'border-slate-900 font-semibold text-slate-900';
const STUDIO_TAB_INACTIVE_CLASS =
  'border-transparent font-medium text-slate-500 hover:text-slate-800';

/** Header chuẩn CMS + thanh 3 tab ngang duy nhất của HISGO Studio. */
export function StudioHeader({ activeTab, onTabChange, currentPath, libraryCount }: StudioHeaderProps) {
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
          <p className="mt-1 text-sm text-slate-500">
            Tổ chức mạch tiến trình, cây chủ đề và kho bài học trên HISGO.
          </p>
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
          <span>Cây Chủ đề</span>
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
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold tabular-nums text-slate-700">
            {libraryCount}
          </span>
        </button>
      </nav>
    </header>
  );
}
