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
import {
  GuidedTourButton,
  TourButtonVariant,
} from '@/features/guided-tour/components/GuidedTourTrigger';
import { TourId } from '@/features/guided-tour/utils/tour.registry';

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

const ISLAND_SHELL_CLS =
  'pointer-events-auto flex items-center gap-1.5 rounded-2xl border border-[#D4AE67]/45 bg-[#FFFDF8]/95 px-2.5 py-1.5 shadow-[0_6px_24px_rgba(40,20,10,0.08)] backdrop-blur-md';

const NEUTRAL_TOOLBAR_BTN_CLS =
  'border-[#E2D5B8] bg-white/85 text-[#5C4632] hover:bg-[#F5EEDC] hover:border-[#C5A059]';

const BASE_PILL_BTN_CLS =
  'inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold shadow-2xs transition-all';

function resetButtonToneClass(confirmReset: boolean): string {
  return confirmReset
    ? 'border-[#B45309] bg-[#FEF08A] text-[#7A1F24] font-bold'
    : NEUTRAL_TOOLBAR_BTN_CLS;
}

function SemAndCollapseControls({
  showSemLayer,
  allCollapsed,
  onToggleSemLayer,
  onToggleCollapseAll,
  onAutoLayout,
}: {
  showSemLayer: boolean;
  allCollapsed: boolean;
  onToggleSemLayer: () => void;
  onToggleCollapseAll: () => void;
  onAutoLayout?: () => void;
}) {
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
        className={`${BASE_PILL_BTN_CLS} ${semTone}`}
      >
        <Tags size={13} className={showSemLayer ? 'text-[#7A1F24]' : 'text-[#8C775E]'} />
        <span className="hidden sm:inline">{SPATIAL_TOOLBAR_CONSTANTS.SEM_BTN_TEXT}</span>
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
        className={`${BASE_PILL_BTN_CLS} ${collapseTone}`}
      >
        {allCollapsed ? (
          <ChevronsUpDown size={13} className="text-[#8A6828]" />
        ) : (
          <ChevronsDownUp size={13} className="text-[#7A6B57]" />
        )}
        <span className="hidden sm:inline">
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
          className={`${BASE_PILL_BTN_CLS} ${NEUTRAL_TOOLBAR_BTN_CLS}`}
        >
          <LayoutGrid size={13} className="text-[#7A1F24]" />
          <span className="hidden sm:inline">{SPATIAL_TOOLBAR_CONSTANTS.AUTO_LAYOUT_TEXT}</span>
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
    <>
      <div
        aria-label="Thanh công cụ Bản đồ Khái niệm"
        onPointerDown={(e) => e.stopPropagation()}
        className="pointer-events-none absolute top-3 right-3.5 left-3.5 z-30 flex flex-wrap items-start justify-between gap-2.5"
      >
        {/* 1. Cụm Tìm kiếm chủ đề & Google Search (Góc trên trái) */}
        <aside
          data-tour="explore-search-cluster"
          className={ISLAND_SHELL_CLS}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onSubmitNewRoot();
            }}
            className={`flex items-center gap-2 rounded-xl border border-[#E2D5B8] bg-white/95 px-3 py-1.5 shadow-2xs transition-all focus-within:border-[#7A1F24] focus-within:ring-1 focus-within:ring-[#7A1F24]/30 ${
              drawerOpen ? 'w-[180px] sm:w-[220px]' : 'w-[190px] sm:w-[250px] lg:w-[290px]'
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

          <button
            type="button"
            role="switch"
            aria-checked={useGoogleSearch}
            data-testid="google-search-toggle"
            onClick={() => onToggleGoogleSearch(!useGoogleSearch)}
            title={googleTitle}
            className={`${BASE_PILL_BTN_CLS} ${
              useGoogleSearch
                ? 'border-[#B45309]/50 bg-[#FEF3C7] text-[#92400E]'
                : NEUTRAL_TOOLBAR_BTN_CLS
            }`}
          >
            <Globe
              size={13}
              className={useGoogleSearch ? 'text-[#D97706]' : 'text-[#8C775E]'}
            />
            <span className="hidden md:inline">Google</span>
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
        </aside>

        {/* 2. Cụm Tư liệu, Xuất PNG, Mở Studio & Hướng dẫn (Góc trên phải) */}
        <div
          data-tour="explore-action-cluster"
          className={`${ISLAND_SHELL_CLS} flex-wrap`}
        >
          <button
            type="button"
            onClick={onToggleDrawer}
            title={SPATIAL_TOOLBAR_CONSTANTS.DRAWER_BTN_TITLE}
            className={`${BASE_PILL_BTN_CLS} ${
              drawerOpen
                ? 'border-[#7A1F24]/50 bg-[#FDF1F2] text-[#7A1F24]'
                : `${NEUTRAL_TOOLBAR_BTN_CLS} text-[#14233F]`
            }`}
          >
            <BookOpen size={13} className="text-[#7A1F24]" />
            <span className="hidden sm:inline">{SPATIAL_TOOLBAR_CONSTANTS.DRAWER_BTN_TEXT}</span>
          </button>

          <button
            type="button"
            disabled={!hasReadyNodes || exportingPng}
            onClick={onExportPng}
            title={SPATIAL_TOOLBAR_CONSTANTS.EXPORT_PNG_TEXT}
            className={`${BASE_PILL_BTN_CLS} ${NEUTRAL_TOOLBAR_BTN_CLS} text-[#14233F] disabled:cursor-not-allowed disabled:opacity-40`}
          >
            {exportingPng ? (
              <Loader2 size={13} className="animate-spin text-[#7A1F24]" />
            ) : (
              <Download size={13} className="text-[#7A1F24]" />
            )}
            <span className="hidden lg:inline">{SPATIAL_TOOLBAR_CONSTANTS.EXPORT_PNG_TEXT}</span>
          </button>

          <button
            type="button"
            disabled={!hasReadyNodes || savingMindmap}
            onClick={onSaveStudio}
            title={saveStudioTitle}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#7A1F24] to-[#5E161A] px-3 py-1.5 text-xs font-bold whitespace-nowrap text-[#FAF5E6] shadow-xs transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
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
            className={`${BASE_PILL_BTN_CLS} whitespace-nowrap ${resetButtonToneClass(confirmReset)}`}
          >
            <RotateCcw size={12} className={confirmReset ? 'animate-spin' : ''} />
            <span className={confirmReset ? 'inline' : 'sr-only xl:not-sr-only'}>
              {resetBtnLabel}
            </span>
          </button>

          <span className="hidden h-4 w-px bg-[#E2D5B8] sm:inline-block" />

          <GuidedTourButton
            tourId={TourId.EXPLORE}
            variant={TourButtonVariant.LIGHT_TOOLBAR}
            className="!rounded-xl !px-2.5 !py-1.5"
          />
        </div>
      </div>

      {/* 3. Cụm Điều khiển không gian vẽ & Zoom (Giữa cạnh dưới) */}
      <div
        data-tour="explore-view-dock"
        onPointerDown={(e) => e.stopPropagation()}
        className={`${ISLAND_SHELL_CLS} absolute bottom-3.5 left-1/2 z-30 max-w-[calc(100%-24px)] -translate-x-1/2 flex-wrap justify-center shadow-[0_8px_28px_rgba(40,20,10,0.12)]`}
      >
        <SemAndCollapseControls
          showSemLayer={showSemLayer}
          allCollapsed={allCollapsed}
          onToggleSemLayer={onToggleSemLayer}
          onToggleCollapseAll={onToggleCollapseAll}
          onAutoLayout={onAutoLayout}
        />

        <span className="h-5 w-px bg-[#E2D5B8]" />

        <div className="flex items-center rounded-xl border border-[#E2D5B8] bg-white/90 px-1 py-0.5 shadow-2xs">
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
            className="min-w-[38px] cursor-pointer rounded-sm px-1 text-center font-mono text-[11px] font-bold text-[#14233F] hover:bg-[#F5EEDC]"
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
    </>
  );
}
