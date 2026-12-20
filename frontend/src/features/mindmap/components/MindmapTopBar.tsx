'use client';

import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  Check,
  ChevronDown,
  ImageDown,
  Layers,
  Loader2,
  PanelRight,
  Printer,
  Redo2,
  Share2,
  Undo2,
} from 'lucide-react';
import {
  GuidedTourButton,
  TourButtonVariant,
} from '@/features/guided-tour/components/GuidedTourTrigger';
import { TourId } from '@/features/guided-tour/utils/tour.registry';

export enum MindmapSaveState {
  SAVED = 'SAVED',
  SAVING = 'SAVING',
  ERROR = 'ERROR',
}

const IDLE_BTN_CLS =
  'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:border-slate-300';

export interface MindmapTopBarProps {
  title: string;
  saveState: MindmapSaveState;
  canUndo: boolean;
  canRedo: boolean;
  recallTriggerSlot?: React.ReactNode;
  readerOpen: boolean;
  sidebarOpen: boolean;
  onBack: () => void;
  onTitleChange: (title: string) => void;
  onUndo: () => void;
  onRedo: () => void;
  onToggleReader: () => void;
  onToggleSidebar: () => void;
  onPrint: () => void;
  onExportPng?: () => void;
  isExportingPng?: boolean;
  onExportFlashcards?: () => void;
  onShareToCommunity?: () => void;
}

export function MindmapTopBar({
  title,
  saveState,
  canUndo,
  canRedo,
  recallTriggerSlot,
  readerOpen,
  sidebarOpen,
  onBack,
  onTitleChange,
  onUndo,
  onRedo,
  onToggleReader,
  onToggleSidebar,
  onPrint,
  onExportPng,
  isExportingPng = false,
  onExportFlashcards,
  onShareToCommunity,
}: MindmapTopBarProps) {
  const [exportMenuOpen, setExportMenuOpen] = useState(false);

  return (
    <header className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 border-b border-slate-200/90 bg-white px-2.5 py-2 shadow-2xs sm:px-4 sm:py-2.5 lg:flex-nowrap lg:gap-2.5 lg:px-5 print:hidden">
      {/* =========================================================================
          CỤM 1: QUẢN LÝ TỆP & TIÊU ĐỀ (HÀNG 1 TRÊN MOBILE)
      ========================================================================= */}
      <div className="flex min-w-0 w-full items-center gap-1.5 sm:gap-2 lg:w-auto lg:flex-1">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs font-bold whitespace-nowrap text-slate-700 transition hover:bg-slate-100 hover:border-slate-300 cursor-pointer sm:px-3"
          title="Quay lại danh sách sơ đồ tư duy"
        >
          <ArrowLeft size={14} />
          <span className="hidden sm:inline">Danh sách</span>
        </button>

        {/* Ô sửa tên sơ đồ */}
        <div className="relative flex min-w-0 flex-1 items-center lg:max-w-[520px] xl:max-w-[680px]">
          <input
            aria-label="Tên sơ đồ tư duy"
            value={title}
            onChange={(e) => onTitleChange(e.target.value)}
            maxLength={150}
            className="w-full min-w-0 rounded-lg px-2 py-1 font-[family-name:var(--font-heading)] text-xs font-bold text-slate-900 outline-none transition hover:bg-slate-50 focus:bg-slate-50 focus:ring-1 focus:ring-blue-400 sm:px-2.5 sm:text-sm"
          />
        </div>

        {/* Chỉ báo trạng thái tự động lưu tinh gọn */}
        <div className="inline-flex shrink-0 items-center gap-1 rounded-full border border-slate-200/80 bg-slate-50/80 px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap text-slate-600 sm:px-2.5">
          {saveState === MindmapSaveState.SAVING ? (
            <>
              <Loader2 size={11} className="animate-spin text-blue-600" />
              <span className="hidden md:inline">Đang lưu…</span>
            </>
          ) : saveState === MindmapSaveState.ERROR ? (
            <>
              <AlertCircle size={11} className="text-rose-600" />
              <span className="text-rose-600">Lỗi lưu</span>
            </>
          ) : (
            <>
              <Check size={11} className="text-emerald-600" />
              <span className="hidden md:inline text-slate-600">Đã lưu</span>
            </>
          )}
        </div>
      </div>

      {/* =========================================================================
          CỤM 2 & 3: LỊCH SỬ, ÔN TẬP & TIỆN ÍCH (HÀNG 2 GỌN TRÊN MOBILE)
      ========================================================================= */}
      <div className="flex w-full items-center justify-between gap-1.5 border-t border-slate-100 pt-1.5 text-xs lg:w-auto lg:justify-end lg:gap-2 lg:border-t-0 lg:pt-0">
        <div className="flex items-center gap-1.5">
          {/* Cụm Undo / Redo */}
          <div className="inline-flex shrink-0 items-center rounded-xl border border-slate-200 bg-white p-0.5">
            <button
              type="button"
              disabled={!canUndo}
              onClick={onUndo}
              title="Hoàn tác (Ctrl+Z)"
              className="rounded-lg p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-30 cursor-pointer transition sm:p-1.5"
            >
              <Undo2 size={14} />
            </button>
            <button
              type="button"
              disabled={!canRedo}
              onClick={onRedo}
              title="Làm lại (Ctrl+Y)"
              className="rounded-lg p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-30 cursor-pointer transition sm:p-1.5"
            >
              <Redo2 size={14} />
            </button>
          </div>

          {recallTriggerSlot && (
            <div
              data-tour="mindmap-recall-trigger"
              className="flex items-center gap-1.5 text-xs"
            >
              {recallTriggerSlot}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5">
        {/* Nút Mở bảng tài liệu tham khảo bài viết */}
        <button
          type="button"
          data-tour="mindmap-reader-btn"
          onClick={onToggleReader}
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-2 py-1.5 font-semibold whitespace-nowrap cursor-pointer transition sm:px-2.5 ${
            readerOpen ? 'border-[#7A1F24]/50 bg-[#F6E9EA] text-[#7A1F24]' : IDLE_BTN_CLS
          }`}
          title="Mở Tư liệu / Bài viết để vừa đọc vừa vẽ sơ đồ"
        >
          <BookOpen size={13} />
          <span className="hidden md:inline">Tài liệu học</span>
        </button>

        <div
          data-tour="mindmap-export-cluster"
          className="flex items-center gap-1 sm:gap-1.5"
        >
          {/* Menu Xuất file (In / PDF) */}
          <div className="relative">
          <button
            type="button"
            onClick={() => setExportMenuOpen((prev) => !prev)}
            className={`inline-flex shrink-0 items-center gap-1 rounded-xl border px-2 py-1.5 font-semibold whitespace-nowrap cursor-pointer transition sm:px-2.5 ${IDLE_BTN_CLS}`}
            title="Tuỳ chọn xuất sơ đồ"
          >
            <Printer size={13} />
            <span className="hidden sm:inline">Xuất</span>
            <ChevronDown size={11} className="text-slate-400" />
          </button>

          {exportMenuOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setExportMenuOpen(false)}
              />
              <div className="absolute right-0 top-full z-50 mt-1.5 w-56 rounded-xl border border-slate-200 bg-white p-1 text-xs shadow-lg">
                {onExportPng && (
                  <button
                    type="button"
                    disabled={isExportingPng}
                    onClick={() => {
                      setExportMenuOpen(false);
                      onExportPng();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-50 cursor-pointer transition"
                  >
                    {isExportingPng ? (
                      <Loader2 size={14} className="shrink-0 animate-spin text-[#7A1F24]" />
                    ) : (
                      <ImageDown size={14} className="shrink-0 text-[#7A1F24]" />
                    )}
                    <span>{isExportingPng ? 'Đang xuất ảnh PNG…' : 'Tải ảnh PNG (toàn bộ)'}</span>
                  </button>
                )}
                {onExportFlashcards && (
                  <button
                    type="button"
                    onClick={() => {
                      setExportMenuOpen(false);
                      onExportFlashcards();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-semibold text-[#7A1F24] hover:bg-[#F6E9EA] cursor-pointer transition"
                  >
                    <Layers size={14} className="shrink-0 text-[#7A1F24]" />
                    <span>Bộ thẻ Flashcard SM-2</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setExportMenuOpen(false);
                    onPrint();
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-slate-700 hover:bg-slate-100 cursor-pointer transition"
                >
                  <Printer size={14} className="text-slate-500" />
                  <span>In / Lưu PDF</span>
                </button>
              </div>
            </>
          )}
        </div>

          {/* Nút Chia sẻ lên Cộng đồng HISGO */}
          {onShareToCommunity && (
            <button
              type="button"
              onClick={onShareToCommunity}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#B8893F]/70 bg-[#FAF5E6] px-2 py-1.5 font-bold whitespace-nowrap text-[#7A1F24] transition hover:bg-[#7A1F24] hover:text-[#FAF5E6] cursor-pointer shadow-2xs sm:px-2.5"
              title="Chia sẻ sơ đồ tư duy này lên Cộng đồng HISGO"
            >
              <Share2 size={13} />
              <span className="hidden sm:inline">Chia sẻ</span>
            </button>
          )}
        </div>

        <div className="hidden sm:block">
          <GuidedTourButton
            tourId={TourId.MINDMAP_STUDIO}
            variant={TourButtonVariant.LIGHT_TOOLBAR}
            className="!rounded-xl !px-2.5 !py-1.5"
          />
        </div>

        {/* Nút Đóng / Mở Bảng thuộc tính bên phải */}
        <button
          type="button"
          onClick={onToggleSidebar}
          className={`inline-flex shrink-0 items-center gap-1 rounded-xl border p-1.5 font-semibold cursor-pointer transition sm:px-2 ${
            sidebarOpen ? 'border-[#7A1F24]/40 bg-[#F6E9EA] text-[#7A1F24]' : IDLE_BTN_CLS
          }`}
          title="Ẩn / Hiện bảng tuỳ chỉnh phong cách và thuộc tính"
        >
          <PanelRight size={14} />
        </button>
        </div>
      </div>
    </header>
  );
}
