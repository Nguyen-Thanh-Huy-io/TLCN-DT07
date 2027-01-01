'use client';

import React, { RefObject, useState } from 'react';
import { Icon } from '@/components/icons/Icon';
import { ConfirmDialog } from '@/components/common/CommonUi';
import { useSmartBack } from '@/hooks/useSmartBack';
import { DifficultyLevel, IconName, ContentStatus } from '@/constants/enums';
import { APP_ROUTES } from '@/constants/routes';
import { AutoSaveState, EditorViewMode, LessonEditorMainTab } from '../types/editor.types';
import { LessonHeaderActions } from './LessonHeaderActions';

interface LessonEditorHeaderProps {
  lessonId: string | null;
  lessonTitle?: string;
  status: ContentStatus;
  isReviewer: boolean;
  canPublish?: boolean;
  canEdit?: boolean;
  saving: boolean;
  autoSaveState: AutoSaveState;
  lastSavedAt: Date | null;
  hasLocalDraft: boolean;
  lastSavedTime: string | null;
  mainTab: LessonEditorMainTab;
  onChangeMainTab: (tab: LessonEditorMainTab) => void;
  blockCount: number;
  hasTopic: boolean;
  submitHint?: string;
  canSubmit?: boolean;
  assigneeName: string;
  assigneeRoleLabel: string;
  onSaveLesson: (nextStatus: ContentStatus) => void;
  onChangeArchiveStatus?: (nextStatus: ContentStatus, archiveReason?: string) => void;
  onOpenSidePanel: () => void;
  onOpenCurriculumPreview: () => void;
  onRestoreDraft: () => void;
  onDismissDraft: () => void;
  isMoreMenuOpen: boolean;
  onToggleMoreMenu: () => void;
  onCloseMoreMenu: () => void;
  moreMenuRef: RefObject<HTMLDivElement | null>;
  hasUnsavedChanges?: boolean;
}

const MAIN_TAB_ACTIVE_CLASS = 'bg-white text-slate-900 shadow-2xs';
const MAIN_TAB_INACTIVE_CLASS = 'text-slate-600 hover:text-slate-900';

/** Thanh header chính (Tầng 1) của LessonEditor: Thoát + tiêu đề + badge trạng thái,
 * trạng thái auto-save, nút Thuộc tính, nút Gửi duyệt/Cập nhật, và menu "•••" cho các
 * thao tác phụ (lưu nháp, toàn màn hình, trợ lý cây tri thức, khôi phục bản nháp). */
export function LessonEditorHeader({
  lessonId,
  lessonTitle,
  status,
  isReviewer,
  canPublish = false,
  canEdit = true,
  saving,
  autoSaveState,
  lastSavedAt,
  hasLocalDraft,
  lastSavedTime,
  mainTab,
  onChangeMainTab,
  blockCount,
  hasTopic,
  submitHint,
  canSubmit = true,
  assigneeName,
  assigneeRoleLabel,
  onSaveLesson,
  onChangeArchiveStatus,
  onOpenSidePanel,
  onOpenCurriculumPreview,
  onRestoreDraft,
  onDismissDraft,
  isMoreMenuOpen,
  onToggleMoreMenu,
  onCloseMoreMenu,
  moreMenuRef,
  hasUnsavedChanges = false,
}: LessonEditorHeaderProps) {
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false);
  const navigateBack = useSmartBack(APP_ROUTES.CURRICULUM);

  const handleBack = () => {
    if (hasUnsavedChanges) {
      setLeaveConfirmOpen(true);
      return;
    }
    navigateBack();
  };

  return (
    <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-2 bg-white border border-slate-200 rounded-xl px-3 py-2 sm:px-4 sm:py-2.5 shadow-2xs">
      {/* Khối bên trái: Thoát + Tiêu đề trang + Badge trạng thái */}
      <div className="flex items-center gap-2 min-w-0">
        <button
          type="button"
          onClick={handleBack}
          className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs md:text-sm font-semibold text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg border border-slate-200 transition cursor-pointer shrink-0"
          title="Quay lại"
        >
          <span className="text-base leading-none">←</span>
          <span>Quay lại</span>
        </button>

        <div className="flex items-center gap-2 min-w-0">
          <span className="w-2.5 h-2.5 rounded-full bg-blue-600 shrink-0 hidden sm:inline-block" />
          <h1 className="text-xs sm:text-sm font-bold text-slate-900 tracking-tight truncate">
            {lessonId ? 'Chỉnh sửa Bài học' : 'Soạn thảo Bài học'}
          </h1>
        </div>
      </div>

      {/* Khối giữa: Chuyển 2 tab gọn nhẹ [Thông tin | Nội dung] ngay trên header */}
      <div className="flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200/70 shrink-0">
        <button
          type="button"
          data-testid="tab-lesson-info"
          onClick={() => onChangeMainTab(LessonEditorMainTab.INFO)}
          className={`px-3.5 py-1.5 rounded-md text-xs sm:text-[13px] font-bold flex items-center gap-1.5 transition cursor-pointer ${
            mainTab === LessonEditorMainTab.INFO ? MAIN_TAB_ACTIVE_CLASS : MAIN_TAB_INACTIVE_CLASS
          }`}
        >
          <span>Thông tin</span>
          {!hasTopic && (
            <span
              className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0"
              title="Chưa chọn chủ đề"
            />
          )}
        </button>

        <button
          type="button"
          data-testid="tab-lesson-cms"
          onClick={() => onChangeMainTab(LessonEditorMainTab.CMS)}
          className={`px-3.5 py-1.5 rounded-md text-xs sm:text-[13px] font-bold flex items-center gap-1.5 transition cursor-pointer ${
            mainTab === LessonEditorMainTab.CMS ? MAIN_TAB_ACTIVE_CLASS : MAIN_TAB_INACTIVE_CLASS
          }`}
        >
          <span>Nội dung</span>
          <span className="text-[11px] font-semibold px-1.5 py-0.2 rounded-full bg-slate-200/80 text-slate-700">
            {blockCount}
          </span>
        </button>
      </div>

      {/* Khối bên phải: Cụm công cụ kiểu Sanity (Cảnh báo, Trợ giúp, Phân công, Pill Trạng thái, Lưu, Gửi duyệt, •••) */}
      <LessonHeaderActions
        lessonId={lessonId}
        lessonTitle={lessonTitle}
        status={status}
        isReviewer={isReviewer}
        canPublish={canPublish}
        canEdit={canEdit}
        saving={saving}
        autoSaveState={autoSaveState}
        lastSavedAt={lastSavedAt}
        hasLocalDraft={hasLocalDraft}
        lastSavedTime={lastSavedTime}
        canSubmit={canSubmit}
        submitHint={submitHint}
        assigneeName={assigneeName}
        assigneeRoleLabel={assigneeRoleLabel}
        onSaveLesson={onSaveLesson}
        onChangeArchiveStatus={onChangeArchiveStatus}
        onOpenSidePanel={onOpenSidePanel}
        onOpenCurriculumPreview={onOpenCurriculumPreview}
        onRestoreDraft={onRestoreDraft}
        onDismissDraft={onDismissDraft}
        isMoreMenuOpen={isMoreMenuOpen}
        onToggleMoreMenu={onToggleMoreMenu}
        onCloseMoreMenu={onCloseMoreMenu}
        moreMenuRef={moreMenuRef}
      />

      <ConfirmDialog
        isOpen={leaveConfirmOpen}
        onClose={() => setLeaveConfirmOpen(false)}
        onConfirm={navigateBack}
        title="Rời khỏi trang soạn thảo?"
        message="Bạn có thay đổi chưa được lưu. Nếu rời đi ngay bây giờ, các chỉnh sửa chưa lưu có thể bị mất."
        confirmLabel="Rời trang"
        cancelLabel="Ở lại tiếp tục soạn"
        tone="warning"
      />
    </header>
  );
}

// --- Merged from LessonDifficultySelector.tsx ---
export interface LessonDifficultySelectorProps {
  value: DifficultyLevel;
  onChange: (val: DifficultyLevel) => void;
  disabled?: boolean;
  hideLabel?: boolean;
}

const DIFFICULTY_CONFIG: Record<
  DifficultyLevel,
  { label: string; activeClass: string; dotClass: string }
> = {
  [DifficultyLevel.EASY]: {
    label: 'Dễ',
    activeClass: 'bg-emerald-50 text-emerald-800 border-emerald-300 ring-1 ring-emerald-400 font-bold',
    dotClass: 'bg-emerald-500',
  },
  [DifficultyLevel.MEDIUM]: {
    label: 'Trung bình',
    activeClass: 'bg-amber-50 text-amber-800 border-amber-300 ring-1 ring-amber-400 font-bold',
    dotClass: 'bg-amber-500',
  },
  [DifficultyLevel.HARD]: {
    label: 'Nâng cao',
    activeClass: 'bg-rose-50 text-rose-800 border-rose-300 ring-1 ring-rose-400 font-bold',
    dotClass: 'bg-rose-500',
  },
};

export function LessonDifficultySelector({
  value,
  onChange,
  disabled = false,
  hideLabel = false,
}: LessonDifficultySelectorProps) {
  return (
    <div className="space-y-1.5">
      {!hideLabel && (
        <label className="text-xs font-bold text-slate-700 uppercase tracking-wide block">
          Độ khó bài học
        </label>
      )}
      <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100/80 border border-slate-200/80 rounded-lg">
        {(Object.keys(DIFFICULTY_CONFIG) as DifficultyLevel[]).map((level) => {
          const config = DIFFICULTY_CONFIG[level];
          const isSelected = value === level;

          return (
            <button
              key={level}
              type="button"
              disabled={disabled}
              onClick={() => onChange(level)}
              className={`py-1.5 px-0.5 rounded-md text-[11px] font-semibold transition flex items-center justify-center gap-1 cursor-pointer border select-none ${
                isSelected
                  ? config.activeClass
                  : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-white/60'
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${config.dotClass}`} />
              <span className="shrink-0 tracking-tight">{config.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// --- Merged from LessonEditorSubHeader.tsx ---
const ACTIVE_TAB_CLASS = 'bg-white text-slate-900 font-bold shadow-2xs';
const INACTIVE_TAB_CLASS = 'text-slate-600 hover:text-slate-900';
const SUBHEADER_TOGGLE_BTN_BASE =
  'h-8 px-2.5 rounded-lg flex items-center gap-1.5 text-xs text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 transition cursor-pointer font-medium';
const SUBHEADER_TOGGLE_BTN_ACTIVE = 'bg-blue-100 text-blue-700 font-bold';

interface LessonEditorSubHeaderProps {
  activeTab: EditorViewMode;
  onChangeTab: (tab: EditorViewMode) => void;
  showLeftToc: boolean;
  onToggleLeftToc: () => void;
  showSidebar?: boolean;
  onToggleSidebar?: () => void;
  inline?: boolean;
}

/** Sub-header: chuyển chế độ xem Soạn thảo/Xem trước + nút ẩn/hiện cột "Khối" bên trái và "Thuộc tính" bên phải. */
export function LessonEditorSubHeader({
  activeTab,
  onChangeTab,
  showLeftToc,
  onToggleLeftToc,
  showSidebar = false,
  onToggleSidebar,
  inline = false,
}: LessonEditorSubHeaderProps) {
  return (
    <div
      className={
        inline
          ? 'flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100'
          : 'flex flex-wrap items-center justify-between gap-2 bg-slate-50/90 border border-slate-200/80 rounded-xl px-3 py-1.5 shadow-2xs'
      }
    >
      <div className="flex items-center bg-slate-200/70 p-0.5 rounded-lg text-xs font-medium shrink-0">
        <button
          type="button"
          className={`px-2.5 py-1.5 rounded-md transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
            activeTab === EditorViewMode.EDIT ? ACTIVE_TAB_CLASS : INACTIVE_TAB_CLASS
          }`}
          onClick={() => onChangeTab(EditorViewMode.EDIT)}
          title="Chế độ soạn thảo tập trung"
        >
          <Icon name={IconName.EDIT} size={14} />
          <span>Soạn thảo</span>
        </button>
        <button
          type="button"
          className={`px-2.5 py-1.5 rounded-md transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
            activeTab === EditorViewMode.PREVIEW ? ACTIVE_TAB_CLASS : INACTIVE_TAB_CLASS
          }`}
          onClick={() => onChangeTab(EditorViewMode.PREVIEW)}
          title="Xem trước toàn bộ giao diện bài học"
        >
          <Icon name={IconName.EYE} size={14} />
          <span>Xem trước</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {activeTab !== EditorViewMode.PREVIEW && (
          <button
            type="button"
            onClick={onToggleLeftToc}
            className={`${SUBHEADER_TOGGLE_BTN_BASE} whitespace-nowrap ${
              showLeftToc ? SUBHEADER_TOGGLE_BTN_ACTIVE : ''
            }`}
            title={showLeftToc ? 'Ẩn thanh công cụ khối bên trái' : 'Hiện thanh công cụ khối bên trái'}
          >
            <Icon name={IconName.GRID} size={14} />
            <span>Khối</span>
          </button>
        )}

        {activeTab === EditorViewMode.EDIT && onToggleSidebar && (
          <button
            type="button"
            onClick={onToggleSidebar}
            data-testid="btn-toggle-properties-sidebar"
            className={`${SUBHEADER_TOGGLE_BTN_BASE} whitespace-nowrap ${
              showSidebar ? SUBHEADER_TOGGLE_BTN_ACTIVE : ''
            }`}
            title={showSidebar ? 'Ẩn bảng thuộc tính khối bên phải' : 'Hiện bảng thuộc tính khối bên phải'}
          >
            <Icon name={IconName.SETTINGS} size={14} />
            <span>Thuộc tính</span>
          </button>
        )}
      </div>
    </div>
  );
}
