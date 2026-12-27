'use client';

import React, { useState } from 'react';
import {
  BookOpen,
  ChevronsDownUp,
  ChevronsUpDown,
  Download,
  Globe,
  HelpCircle,
  LayoutGrid,
  Loader2,
  Maximize2,
  Minimize2,
  MoreHorizontal,
  Network,
  RotateCcw,
  Search,
  Tags,
} from 'lucide-react';
import { KeyboardKey } from '@/constants/enums';
import {
  dispatchOpenGuidedTour,
  GuidedTourButton,
  TourButtonVariant,
} from '@/features/guided-tour/components/GuidedTourTrigger';
import { TourId } from '@/features/guided-tour/utils/tour.registry';

export const SPATIAL_TOOLBAR_CONSTANTS = {
  SEARCH_PLACEHOLDER: 'Đổi chủ đề khám phá…',
  GOOGLE_ACTIVE_TITLE: 'Đang bật tra cứu Google Search (kết hợp tri thức mở với tư liệu HISGO)',
  GOOGLE_INACTIVE_TITLE: 'Đang tắt Google Search (chỉ dùng tri thức nội bộ HISGO)',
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
  FOCUS_ENTER_TEXT: 'Chế độ tập trung',
  FOCUS_ENTER_TITLE: 'Chế độ tập trung (phím F)',
  FOCUS_EXIT_TEXT: 'Thoát tập trung',
  FOCUS_EXIT_TITLE: 'Thoát chế độ tập trung (phím Esc)',
  MORE_MENU_LABEL: 'Tùy chọn sơ đồ',
  TOUR_MENU_TEXT: 'Hướng dẫn sử dụng',
} as const;

export interface SpatialCanvasToolbarProps {
  drawerOpen: boolean;
  focusMode?: boolean;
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
  onToggleFocusMode?: () => void;
  onAutoLayout?: () => void;
  onToggleDrawer: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetView: () => void;
  onExportPng: () => void;
  onSaveStudio: () => void;
  onResetCanvasClick: () => void;
}

export const ISLAND_SHELL_CLS =
  'pointer-events-auto flex items-center gap-1.5 rounded-2xl border border-[#D4AE67]/45 bg-[#FFFDF8]/95 px-2.5 py-1.5 shadow-[0_6px_24px_rgba(40,20,10,0.08)] backdrop-blur-md';
const NEUTRAL_BTN_CLS =
  'border-[#E2D5B8] bg-white/85 text-[#5C4632] hover:bg-[#F5EEDC] hover:border-[#C5A059]';
const BASE_PILL_CLS =
  'inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold shadow-2xs transition-all';
const MENU_ITEM_CLS =
  'flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-[#4F3B2C] transition hover:bg-[#F5EEDC] disabled:cursor-not-allowed disabled:opacity-45';

export function SemAndCollapseControls({
  showSemLayer,
  allCollapsed,
  onToggleSemLayer,
  onToggleCollapseAll,
  onAutoLayout,
}: Pick<
  SpatialCanvasToolbarProps,
  'showSemLayer' | 'allCollapsed' | 'onToggleSemLayer' | 'onToggleCollapseAll' | 'onAutoLayout'
>) {
  const semTone = showSemLayer
    ? 'border-[#7A1F24]/45 bg-[#FDF1F2] text-[#7A1F24]'
    : NEUTRAL_BTN_CLS;
  const collapseTone = allCollapsed
    ? 'border-[#8A6828]/50 bg-[#FEF3C7] text-[#6B4E16]'
    : NEUTRAL_BTN_CLS;
  const collapseLabel = allCollapsed
    ? SPATIAL_TOOLBAR_CONSTANTS.EXPAND_ALL_TEXT
    : SPATIAL_TOOLBAR_CONSTANTS.COLLAPSE_ALL_TEXT;

  return (
    <>
      <button
        type="button"
        role="switch"
        aria-checked={showSemLayer}
        aria-label={SPATIAL_TOOLBAR_CONSTANTS.SEM_BTN_TEXT}
        data-testid="sem-layer-toggle"
        onClick={onToggleSemLayer}
        title={
          showSemLayer
            ? SPATIAL_TOOLBAR_CONSTANTS.SEM_ACTIVE_TITLE
            : SPATIAL_TOOLBAR_CONSTANTS.SEM_INACTIVE_TITLE
        }
        className={`inline-flex cursor-pointer items-center justify-center rounded-xl border px-2 py-1.5 shadow-2xs transition-all ${semTone}`}
      >
        <Tags size={14} className={showSemLayer ? 'text-[#7A1F24]' : 'text-[#8C775E]'} />
      </button>

      <button
        type="button"
        aria-label={collapseLabel}
        data-testid="collapse-all-toggle"
        onClick={onToggleCollapseAll}
        title={
          allCollapsed
            ? SPATIAL_TOOLBAR_CONSTANTS.EXPAND_ALL_TITLE
            : SPATIAL_TOOLBAR_CONSTANTS.COLLAPSE_ALL_TITLE
        }
        className={`inline-flex cursor-pointer items-center justify-center rounded-xl border px-2 py-1.5 shadow-2xs transition-all ${collapseTone}`}
      >
        {allCollapsed ? (
          <ChevronsUpDown size={14} className="text-[#8A6828]" />
        ) : (
          <ChevronsDownUp size={14} className="text-[#7A6B57]" />
        )}
      </button>

      {onAutoLayout && (
        <button
          type="button"
          aria-label={SPATIAL_TOOLBAR_CONSTANTS.AUTO_LAYOUT_TEXT}
          data-testid="auto-layout-toggle"
          onClick={onAutoLayout}
          title={SPATIAL_TOOLBAR_CONSTANTS.AUTO_LAYOUT_TITLE}
          className={`inline-flex cursor-pointer items-center justify-center rounded-xl border px-2 py-1.5 shadow-2xs transition-all ${NEUTRAL_BTN_CLS}`}
        >
          <LayoutGrid size={14} className="text-[#7A1F24]" />
        </button>
      )}
    </>
  );
}

export function FocusExitPill({ onExit }: { onExit?: () => void }) {
  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      className="pointer-events-auto absolute top-3 right-3.5 z-30"
    >
      <button
        type="button"
        onClick={onExit}
        title={SPATIAL_TOOLBAR_CONSTANTS.FOCUS_EXIT_TITLE}
        className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#7A1F24]/40 bg-[#FFFDF8]/95 px-3 py-1.5 text-xs font-bold text-[#7A1F24] shadow-md backdrop-blur-md transition hover:bg-[#7A1F24] hover:text-[#FFF6E3]"
      >
        <Minimize2 size={13} aria-hidden="true" />
        <span>{SPATIAL_TOOLBAR_CONSTANTS.FOCUS_EXIT_TEXT}</span>
        <kbd className="hidden rounded border border-current/30 px-1 font-mono text-[9.5px] sm:inline">
          Esc
        </kbd>
      </button>
    </div>
  );
}

export function TopSearchCluster({
  drawerOpen,
  quickPrompt,
  useGoogleSearch,
  onQuickPromptChange,
  onSubmitNewRoot,
  onToggleGoogleSearch,
}: Pick<
  SpatialCanvasToolbarProps,
  | 'drawerOpen'
  | 'quickPrompt'
  | 'useGoogleSearch'
  | 'onQuickPromptChange'
  | 'onSubmitNewRoot'
  | 'onToggleGoogleSearch'
>) {
  const googleTone = useGoogleSearch
    ? 'border-[#B45309]/50 bg-[#FEF3C7] text-[#92400E]'
    : NEUTRAL_BTN_CLS;

  return (
    <aside data-tour="explore-search-cluster" className={ISLAND_SHELL_CLS}>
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
        title={
          useGoogleSearch
            ? SPATIAL_TOOLBAR_CONSTANTS.GOOGLE_ACTIVE_TITLE
            : SPATIAL_TOOLBAR_CONSTANTS.GOOGLE_INACTIVE_TITLE
        }
        className={`${BASE_PILL_CLS} ${googleTone}`}
      >
        <Globe size={13} className={useGoogleSearch ? 'text-[#D97706]' : 'text-[#8C775E]'} />
        <span className="hidden md:inline">Google</span>
        <span
          className={`rounded px-1 py-0.2 font-mono text-[9px] font-bold uppercase ${
            useGoogleSearch ? 'bg-[#B45309] text-white' : 'bg-[#E6D8BE] text-[#4A3520]'
          }`}
        >
          {useGoogleSearch ? 'ON' : 'OFF'}
        </span>
      </button>
    </aside>
  );
}

export function MoreActionsMenu({
  hasReadyNodes,
  exportingPng,
  confirmReset,
  onExportPng,
  onResetCanvasClick,
  onToggleFocusMode,
}: Pick<
  SpatialCanvasToolbarProps,
  | 'hasReadyNodes'
  | 'exportingPng'
  | 'confirmReset'
  | 'onExportPng'
  | 'onResetCanvasClick'
  | 'onToggleFocusMode'
>) {
  const [menuOpen, setMenuOpen] = useState(false);

  const handleResetClick = () => {
    onResetCanvasClick();
    if (confirmReset) {
      setMenuOpen(false);
    }
  };

  return (
    <div
      className="relative"
      onKeyDown={(e) => {
        if (e.key === KeyboardKey.ESCAPE && menuOpen) {
          setMenuOpen(false);
        }
      }}
    >
      <button
        type="button"
        data-testid="spatial-more-menu-toggle"
        aria-label={SPATIAL_TOOLBAR_CONSTANTS.MORE_MENU_LABEL}
        aria-expanded={menuOpen}
        title={SPATIAL_TOOLBAR_CONSTANTS.MORE_MENU_LABEL}
        onClick={() => setMenuOpen((prev) => !prev)}
        className={`relative inline-flex cursor-pointer items-center justify-center rounded-xl border px-2 py-1.5 shadow-2xs transition-all ${
          menuOpen ? 'border-[#7A1F24]/50 bg-[#FDF1F2] text-[#7A1F24]' : NEUTRAL_BTN_CLS
        }`}
      >
        <MoreHorizontal size={15} aria-hidden="true" />
        {confirmReset && !menuOpen && (
          <span
            aria-hidden="true"
            className="absolute -top-0.5 -right-0.5 size-2 rounded-full bg-[#B45309] ring-2 ring-[#FFFDF8]"
          />
        )}
      </button>

      {menuOpen && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-auto fixed inset-0 z-20"
            onClick={() => setMenuOpen(false)}
          />
          <div
            role="menu"
            aria-label={SPATIAL_TOOLBAR_CONSTANTS.MORE_MENU_LABEL}
            className="absolute top-full right-0 z-30 mt-2 w-56 rounded-2xl border border-[#D4AE67]/55 bg-[#FFFDF8] p-1.5 shadow-[0_14px_36px_rgba(40,20,10,0.16)]"
          >
            <button
              type="button"
              role="menuitem"
              disabled={!hasReadyNodes || exportingPng}
              title={SPATIAL_TOOLBAR_CONSTANTS.EXPORT_PNG_TEXT}
              onClick={() => {
                onExportPng();
                setMenuOpen(false);
              }}
              className={MENU_ITEM_CLS}
            >
              <span className="inline-flex items-center gap-2">
                {exportingPng ? (
                  <Loader2 size={14} className="animate-spin text-[#7A1F24]" />
                ) : (
                  <Download size={14} className="text-[#7A1F24]" />
                )}
                <span>{SPATIAL_TOOLBAR_CONSTANTS.EXPORT_PNG_TEXT}</span>
              </span>
            </button>

            {onToggleFocusMode && (
              <button
                type="button"
                role="menuitem"
                data-testid="focus-mode-toggle"
                title={SPATIAL_TOOLBAR_CONSTANTS.FOCUS_ENTER_TITLE}
                onClick={() => {
                  onToggleFocusMode();
                  setMenuOpen(false);
                }}
                className={MENU_ITEM_CLS}
              >
                <span className="inline-flex items-center gap-2">
                  <Maximize2 size={14} className="text-[#7A1F24]" aria-hidden="true" />
                  <span>{SPATIAL_TOOLBAR_CONSTANTS.FOCUS_ENTER_TEXT}</span>
                </span>
                <kbd className="rounded border border-[#D4AE67]/45 px-1.5 py-0.5 font-mono text-[10px] text-[#7A6B57]">
                  F
                </kbd>
              </button>
            )}

            <button
              type="button"
              role="menuitem"
              title={SPATIAL_TOOLBAR_CONSTANTS.RESET_BTN_TITLE}
              onClick={handleResetClick}
              className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold transition ${
                confirmReset
                  ? 'bg-[#FEF08A] text-[#7A1F24]'
                  : 'text-[#4F3B2C] hover:bg-[#F5EEDC]'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <RotateCcw size={14} className={confirmReset ? 'animate-spin' : 'text-[#7A1F24]'} />
                <span>
                  {confirmReset
                    ? SPATIAL_TOOLBAR_CONSTANTS.RESET_CONFIRM_TEXT
                    : SPATIAL_TOOLBAR_CONSTANTS.RESET_BTN_TEXT}
                </span>
              </span>
            </button>

            <div className="my-1 h-px bg-[#E2D5B8]/70" />

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                dispatchOpenGuidedTour(TourId.EXPLORE);
              }}
              className={MENU_ITEM_CLS}
            >
              <span className="inline-flex items-center gap-2">
                <HelpCircle size={14} className="text-[#7A1F24]" />
                <span>{SPATIAL_TOOLBAR_CONSTANTS.TOUR_MENU_TEXT}</span>
              </span>
            </button>
          </div>
        </>
      )}
    </div>
  );
}

export function TopActionCluster(
  props: Pick<
    SpatialCanvasToolbarProps,
    | 'drawerOpen'
    | 'hasReadyNodes'
    | 'exportingPng'
    | 'savingMindmap'
    | 'isLoggedIn'
    | 'confirmReset'
    | 'onToggleDrawer'
    | 'onExportPng'
    | 'onSaveStudio'
    | 'onResetCanvasClick'
    | 'onToggleFocusMode'
  >,
) {
  const drawerTone = props.drawerOpen
    ? 'border-[#7A1F24]/50 bg-[#FDF1F2] text-[#7A1F24]'
    : `${NEUTRAL_BTN_CLS} text-[#14233F]`;
  const saveLabel = props.isLoggedIn
    ? SPATIAL_TOOLBAR_CONSTANTS.SAVE_STUDIO_LOGGED_IN
    : SPATIAL_TOOLBAR_CONSTANTS.SAVE_STUDIO_GUEST;
  const saveTitle = props.isLoggedIn
    ? SPATIAL_TOOLBAR_CONSTANTS.SAVE_STUDIO_TOOLTIP_LOGGED_IN
    : SPATIAL_TOOLBAR_CONSTANTS.SAVE_STUDIO_TOOLTIP_GUEST;

  return (
    <div data-tour="explore-action-cluster" className={ISLAND_SHELL_CLS}>
      <button
        type="button"
        onClick={props.onToggleDrawer}
        title={SPATIAL_TOOLBAR_CONSTANTS.DRAWER_BTN_TITLE}
        className={`${BASE_PILL_CLS} ${drawerTone}`}
      >
        <BookOpen size={13} className="text-[#7A1F24]" />
        <span className="hidden sm:inline">{SPATIAL_TOOLBAR_CONSTANTS.DRAWER_BTN_TEXT}</span>
      </button>

      <button
        type="button"
        disabled={!props.hasReadyNodes || props.savingMindmap}
        onClick={props.onSaveStudio}
        title={saveTitle}
        className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#7A1F24] to-[#5E161A] px-3 py-1.5 text-xs font-bold whitespace-nowrap text-[#FAF5E6] shadow-xs transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
      >
        {props.savingMindmap ? (
          <Loader2 size={13} className="animate-spin text-[#E7C77E]" />
        ) : (
          <Network size={13} className="text-[#E7C77E]" />
        )}
        <span>{saveLabel}</span>
      </button>

      <MoreActionsMenu
        hasReadyNodes={props.hasReadyNodes}
        exportingPng={props.exportingPng}
        confirmReset={props.confirmReset}
        onExportPng={props.onExportPng}
        onResetCanvasClick={props.onResetCanvasClick}
        onToggleFocusMode={props.onToggleFocusMode}
      />

      <div className="pointer-events-none sr-only">
        <GuidedTourButton tourId={TourId.EXPLORE} variant={TourButtonVariant.LIGHT_TOOLBAR} />
      </div>
    </div>
  );
}
