'use client';

import React from 'react';
import {
  BookOpen,
  ChevronsDownUp,
  ChevronsUpDown,
  Download,
  Globe,
  LayoutGrid,
  Loader2,
  Minus,
  Network,
  Plus,
  RotateCcw,
  Search,
  Tags,
} from 'lucide-react';

export const SPATIAL_TOOLBAR_CONSTANTS = {
  SEARCH_PLACEHOLDER: 'Đổi chủ đề khám phá…',
  GOOGLE_ACTIVE_TITLE:
    'Đang bật tra cứu Google Search (kết hợp tri thức mở với tư liệu HISGO)',
  GOOGLE_INACTIVE_TITLE:
    'Đang tắt Google Search (chỉ dùng tri thức nội bộ HISGO)',
  SEM_ACTIVE_TITLE: 'Đang hiện nhãn phân loại thực thể & quan hệ trên cạnh nối (bấm để ẩn)',
  SEM_INACTIVE_TITLE: 'Đang ẩn lớp nhãn SEM (bấm để hiện lại)',
  SEM_BTN_TEXT: 'Nhãn SEM',
  COLLAPSE_ALL_TEXT: 'Thu gọn',
  EXPAND_ALL_TEXT: 'Mở rộng',
  COLLAPSE_ALL_TITLE: 'Thu gọn tất cả thẻ để xem tổng quan đồ thị',
  EXPAND_ALL_TITLE: 'Mở rộng chi tiết tất cả các thẻ trên Canvas',
  AUTO_LAYOUT_TEXT: 'Sắp xếp',
  AUTO_LAYOUT_TITLE: 'Tự động sắp xếp lại các thẻ gọn gàng theo chiều cao thực tế',
  DRAWER_BTN_TEXT: 'Tư liệu',
  DRAWER_BTN_TITLE: 'Đóng/mở ngăn đọc tư liệu bài viết',
  ZOOM_RESET_TITLE: 'Đưa tỷ lệ hiển thị về mặc định (100%)',
  EXPORT_PNG_TEXT: 'Xuất PNG',
  SAVE_STUDIO_LOGGED_IN: 'Mở Studio',
  SAVE_STUDIO_GUEST: 'Lưu sơ đồ',
  SAVE_STUDIO_TOOLTIP_LOGGED_IN: 'Mở và biên tập trong Mindmap Studio cá nhân',
  SAVE_STUDIO_TOOLTIP_GUEST: 'Đăng nhập để lưu sơ đồ vào tài khoản',
  RESET_CONFIRM_TEXT: 'Bấm nữa để xoá',
  RESET_BTN_TEXT: 'Tạo mới',
  RESET_BTN_TITLE: 'Xoá các nhánh hiện tại để bắt đầu khám phá chủ đề mới',
} as const;

export interface SpatialCanvasToolbarProps {
  drawerOpen: boolean;
  quickPrompt: string;
  useGoogleSearch: boolean;
  showSemLayer: boolean;
  allCollapsed: boolean;
  zoom: number;
  hasReadyNodes: boolean;
  exportingPng: boolean;
  savingMindmap: boolean;
  isLoggedIn: boolean;
  confirmReset: boolean;
  onQuickPromptChange: (val: string) => void;
  onSubmitNewRoot: () => void;
  onToggleGoogleSearch: (next: boolean) => void;
  onToggleSemLayer: () => void;
  onToggleCollapseAll: () => void;
  onAutoLayout?: () => void;
  onToggleDrawer: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetView: () => void;
  onExportPng: () => void;
  onSaveStudio: () => void;
  onResetCanvasClick: () => void;
}

const LABEL_HIDDEN_UNTIL_2XL = 'hidden 2xl:inline';
const LABEL_HIDDEN_UNTIL_LG = 'hidden lg:inline';
const NEUTRAL_TOOLBAR_BTN_CLS =
  'border-[#E2D5B8] bg-white/80 text-[#5C4632] hover:bg-[#F5EEDC]';

function toolbarLabelClass(drawerOpen: boolean, normalClass: string): string {
  return drawerOpen ? LABEL_HIDDEN_UNTIL_2XL : normalClass;
}

function resetButtonToneClass(confirmReset: boolean): string {
  return confirmReset
    ? 'border-[#B45309] bg-[#FEF08A] text-[#7A1F24] font-bold'
    : NEUTRAL_TOOLBAR_BTN_CLS;
}

function SemAndCollapseControls({
  drawerOpen,
  showSemLayer,
  allCollapsed,
  onToggleSemLayer,
  onToggleCollapseAll,
  onAutoLayout,
}: {
  drawerOpen: boolean;
  showSemLayer: boolean;
  allCollapsed: boolean;
  onToggleSemLayer: () => void;
  onToggleCollapseAll: () => void;
  onAutoLayout?: () => void;
}) {
  const labelCls = toolbarLabelClass(drawerOpen, LABEL_HIDDEN_UNTIL_LG);
  const semTone = showSemLayer
    ? 'border-[#7A1F24]/45 bg-[#FDF1F2] text-[#7A1F24]'
    : NEUTRAL_TOOLBAR_BTN_CLS;
  const collapseTone = allCollapsed
    ? 'border-[#8A6828]/50 bg-[#FEF3C7] text-[#6B4E16]'
    : NEUTRAL_TOOLBAR_BTN_CLS;

  return (
    <>
      <button
        type="button"
        role="switch"
        aria-checked={showSemLayer}
        data-testid="sem-layer-toggle"
        onClick={onToggleSemLayer}
        title={
          showSemLayer
            ? SPATIAL_TOOLBAR_CONSTANTS.SEM_ACTIVE_TITLE
            : SPATIAL_TOOLBAR_CONSTANTS.SEM_INACTIVE_TITLE
        }
        className={`inline-flex cursor-pointer items-center gap-1 rounded-xl border px-2 py-1 text-xs font-semibold shadow-2xs transition-all sm:gap-1.5 sm:px-2.5 sm:py-1.5 ${semTone}`}
      >
        <Tags size={13} className={showSemLayer ? 'text-[#7A1F24]' : 'text-[#8C775E]'} />
        <span className={labelCls}>{SPATIAL_TOOLBAR_CONSTANTS.SEM_BTN_TEXT}</span>
      </button>

      <button
        type="button"
        data-testid="collapse-all-toggle"
        onClick={onToggleCollapseAll}
        title={
          allCollapsed
            ? SPATIAL_TOOLBAR_CONSTANTS.EXPAND_ALL_TITLE
            : SPATIAL_TOOLBAR_CONSTANTS.COLLAPSE_ALL_TITLE
        }
        className={`inline-flex cursor-pointer items-center gap-1 rounded-xl border px-2 py-1 text-xs font-semibold shadow-2xs transition-all sm:gap-1.5 sm:px-2.5 sm:py-1.5 ${collapseTone}`}
      >
        {allCollapsed ? (
          <ChevronsUpDown size={13} className="text-[#8A6828]" />
        ) : (
          <ChevronsDownUp size={13} className="text-[#7A6B57]" />
        )}
        <span className={labelCls}>
          {allCollapsed
            ? SPATIAL_TOOLBAR_CONSTANTS.EXPAND_ALL_TEXT
            : SPATIAL_TOOLBAR_CONSTANTS.COLLAPSE_ALL_TEXT}
        </span>
      </button>

      {onAutoLayout && (
        <button
          type="button"
          data-testid="auto-layout-toggle"
          onClick={onAutoLayout}
          title={SPATIAL_TOOLBAR_CONSTANTS.AUTO_LAYOUT_TITLE}
          className={`inline-flex cursor-pointer items-center gap-1 rounded-xl border px-2 py-1 text-xs font-semibold shadow-2xs transition-all sm:gap-1.5 sm:px-2.5 sm:py-1.5 ${NEUTRAL_TOOLBAR_BTN_CLS}`}
        >
          <LayoutGrid size={13} className="text-[#7A1F24]" />
          <span className={labelCls}>{SPATIAL_TOOLBAR_CONSTANTS.AUTO_LAYOUT_TEXT}</span>
        </button>
      )}
    </>
  );
}

export function SpatialCanvasToolbar({
  drawerOpen,
  quickPrompt,
  useGoogleSearch,
  showSemLayer,
  allCollapsed,
  zoom,
  hasReadyNodes,
  exportingPng,
  savingMindmap,
  isLoggedIn,
  confirmReset,
  onQuickPromptChange,
  onSubmitNewRoot,
  onToggleGoogleSearch,
  onToggleSemLayer,
  onToggleCollapseAll,
  onAutoLayout,
  onToggleDrawer,
  onZoomIn,
  onZoomOut,
  onResetView,
  onExportPng,
  onSaveStudio,
  onResetCanvasClick,
}: SpatialCanvasToolbarProps) {
  const googleTitle = useGoogleSearch
    ? SPATIAL_TOOLBAR_CONSTANTS.GOOGLE_ACTIVE_TITLE
    : SPATIAL_TOOLBAR_CONSTANTS.GOOGLE_INACTIVE_TITLE;
  const saveStudioTitle = isLoggedIn
    ? SPATIAL_TOOLBAR_CONSTANTS.SAVE_STUDIO_TOOLTIP_LOGGED_IN
    : SPATIAL_TOOLBAR_CONSTANTS.SAVE_STUDIO_TOOLTIP_GUEST;
  const saveStudioLabel = isLoggedIn
    ? SPATIAL_TOOLBAR_CONSTANTS.SAVE_STUDIO_LOGGED_IN
    : SPATIAL_TOOLBAR_CONSTANTS.SAVE_STUDIO_GUEST;
  const resetBtnLabel = confirmReset
    ? SPATIAL_TOOLBAR_CONSTANTS.RESET_CONFIRM_TEXT
    : SPATIAL_TOOLBAR_CONSTANTS.RESET_BTN_TEXT;

  return (
    <aside
      aria-label="Thanh công cụ Bản đồ Khái niệm"
      onPointerDown={(e) => e.stopPropagation()}
      className="absolute top-2.5 right-2.5 left-2.5 z-30 mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-1.5 rounded-2xl border border-[#D4AE67]/40 bg-[#FFFDF8]/95 px-2.5 py-1.5 shadow-[0_4px_20px_rgba(40,20,10,0.08)] backdrop-blur-md transition-all sm:top-3 sm:right-3.5 sm:left-3.5 sm:gap-2 sm:px-3 sm:py-2"
    >
      {/* 1. Cụm Tìm kiếm chủ đề mới (Trái) */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmitNewRoot();
        }}
        className={`flex min-w-[140px] flex-1 items-center gap-1.5 rounded-xl border border-[#E2D5B8] bg-white/90 px-2.5 py-1 shadow-2xs transition-all focus-within:border-[#7A1F24] focus-within:ring-1 focus-within:ring-[#7A1F24]/30 sm:gap-2 sm:px-3 sm:py-1.5 ${
          drawerOpen ? 'max-w-[230px] xl:max-w-xs' : 'max-w-xs sm:max-w-sm'
        }`}
      >
        <Search size={14} className="shrink-0 text-[#7A6B57]" />
        <input
          type="text"
          value={quickPrompt}
          onChange={(e) => onQuickPromptChange(e.target.value)}
          placeholder={SPATIAL_TOOLBAR_CONSTANTS.SEARCH_PLACEHOLDER}
          className="w-full bg-transparent text-xs font-medium text-[#1A120B] placeholder-[#8C775E] focus:outline-hidden"
        />
      </form>

      {/* 2. Cụm Tiện ích tra cứu & Điều khiển hiển thị (Giữa) */}
      <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
        <button
          type="button"
          role="switch"
          aria-checked={useGoogleSearch}
          data-testid="google-search-toggle"
          onClick={() => onToggleGoogleSearch(!useGoogleSearch)}
          title={googleTitle}
          className={`inline-flex cursor-pointer items-center gap-1 rounded-xl border px-2 py-1 text-xs font-semibold shadow-2xs transition-all sm:gap-1.5 sm:px-2.5 sm:py-1.5 ${
            useGoogleSearch
              ? 'border-[#B45309]/50 bg-[#FEF3C7] text-[#92400E]'
              : NEUTRAL_TOOLBAR_BTN_CLS
          }`}
        >
          <Globe
            size={13}
            className={useGoogleSearch ? 'text-[#D97706]' : 'text-[#8C775E]'}
          />
          <span className={toolbarLabelClass(drawerOpen, LABEL_HIDDEN_UNTIL_LG)}>Google</span>
          <span
            className={`rounded px-1 py-0.2 font-mono text-[9px] font-bold uppercase ${
              useGoogleSearch
                ? 'bg-[#B45309] text-white'
                : 'bg-[#E6D8BE] text-[#4A3520]'
            }`}
          >
            {useGoogleSearch ? 'ON' : 'OFF'}
          </span>
        </button>

        <SemAndCollapseControls
          drawerOpen={drawerOpen}
          showSemLayer={showSemLayer}
          allCollapsed={allCollapsed}
          onToggleSemLayer={onToggleSemLayer}
          onToggleCollapseAll={onToggleCollapseAll}
          onAutoLayout={onAutoLayout}
        />

        <button
          type="button"
          onClick={onToggleDrawer}
          title={SPATIAL_TOOLBAR_CONSTANTS.DRAWER_BTN_TITLE}
          className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#E2D5B8] bg-white/80 px-2 py-1 text-xs font-semibold text-[#14233F] shadow-2xs transition-all hover:bg-[#F5EEDC] sm:gap-1.5 sm:px-2.5 sm:py-1.5"
        >
          <BookOpen size={13} className="text-[#7A1F24]" />
          <span className={toolbarLabelClass(drawerOpen, 'hidden md:inline')}>
            {SPATIAL_TOOLBAR_CONSTANTS.DRAWER_BTN_TEXT}
          </span>
        </button>

        <div className="flex items-center rounded-xl border border-[#E2D5B8] bg-white/80 px-1 py-0.5 shadow-2xs">
          <button
            type="button"
            aria-label="Thu nhỏ Canvas"
            onClick={onZoomOut}
            className="cursor-pointer rounded-lg p-1 text-[#5C4632] hover:bg-[#F5EEDC] transition-colors"
          >
            <Minus size={12} />
          </button>
          <button
            type="button"
            title={SPATIAL_TOOLBAR_CONSTANTS.ZOOM_RESET_TITLE}
            onClick={onResetView}
            className="min-w-[34px] cursor-pointer rounded-sm px-0.5 text-center font-mono text-[11px] font-bold text-[#14233F] hover:bg-[#F5EEDC] sm:min-w-[38px]"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            aria-label="Phóng to Canvas"
            onClick={onZoomIn}
            className="cursor-pointer rounded-lg p-1 text-[#5C4632] hover:bg-[#F5EEDC] transition-colors"
          >
            <Plus size={12} />
          </button>
        </div>
      </div>

      {/* 3. Cụm Hành động: Xuất PNG, Mở Studio, Tạo mới (Phải) */}
      <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
        <button
          type="button"
          disabled={!hasReadyNodes || exportingPng}
          onClick={onExportPng}
          title={SPATIAL_TOOLBAR_CONSTANTS.EXPORT_PNG_TEXT}
          className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#E2D5B8] bg-white/80 px-2 py-1 text-xs font-semibold text-[#14233F] shadow-2xs transition-all hover:bg-[#F5EEDC] disabled:cursor-not-allowed disabled:opacity-40 sm:gap-1.5 sm:px-2.5 sm:py-1.5"
        >
          {exportingPng ? (
            <Loader2 size={13} className="animate-spin text-[#7A1F24]" />
          ) : (
            <Download size={13} className="text-[#7A1F24]" />
          )}
          <span className={toolbarLabelClass(drawerOpen, LABEL_HIDDEN_UNTIL_LG)}>
            {SPATIAL_TOOLBAR_CONSTANTS.EXPORT_PNG_TEXT}
          </span>
        </button>

        <button
          type="button"
          disabled={!hasReadyNodes || savingMindmap}
          onClick={onSaveStudio}
          title={saveStudioTitle}
          className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-gradient-to-r from-[#7A1F24] to-[#5E161A] px-2.5 py-1 text-xs font-bold whitespace-nowrap text-[#FAF5E6] shadow-xs transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40 sm:gap-1.5 sm:px-3 sm:py-1.5"
        >
          {savingMindmap ? (
            <Loader2 size={13} className="animate-spin text-[#E7C77E]" />
          ) : (
            <Network size={13} className="text-[#E7C77E]" />
          )}
          <span>{saveStudioLabel}</span>
        </button>

        <button
          type="button"
          title={SPATIAL_TOOLBAR_CONSTANTS.RESET_BTN_TITLE}
          onClick={onResetCanvasClick}
          className={`inline-flex cursor-pointer items-center gap-1 rounded-xl border px-2 py-1 text-xs font-semibold whitespace-nowrap shadow-2xs transition-all sm:px-2.5 sm:py-1.5 ${resetButtonToneClass(confirmReset)}`}
        >
          <RotateCcw size={12} className={confirmReset ? 'animate-spin' : ''} />
          <span className={drawerOpen && !confirmReset ? 'hidden xl:inline' : 'hidden sm:inline'}>
            {resetBtnLabel}
          </span>
        </button>
      </div>
    </aside>
  );
}
