'use client';

import React from 'react';
import {
  BookMarked,
  BookOpen,
  Bookmark,
  Check,
  FileText,
  HelpCircle,
  Loader2,
  Search,
  StickyNote,
  X,
} from 'lucide-react';
import {
  AI_SOURCE_KIND_META,
  AiSourceKind,
} from '../constants/ai-source.constants';
import type { AiSourceCatalogItem } from '../services/ai-source.service';

const KIND_ICONS: Record<AiSourceKind, React.ReactNode> = {
  [AiSourceKind.ARTICLE]: <FileText size={13} />,
  [AiSourceKind.LESSON]: <BookOpen size={13} />,
  [AiSourceKind.NOTE]: <StickyNote size={13} />,
  [AiSourceKind.WRONG_QUIZ]: <HelpCircle size={13} />,
};

export interface AiSourcePickerPanelProps {
  allowedKinds: ReadonlyArray<AiSourceKind>;
  activeKind: AiSourceKind;
  onChangeKind: (kind: AiSourceKind) => void;
  searchQuery: string;
  onSearchQueryChange: (q: string) => void;
  onlySaved: boolean;
  onOnlySavedChange: (next: boolean) => void;
  items: AiSourceCatalogItem[];
  loading: boolean;
  loadError: string | null;
  selectedItems: AiSourceCatalogItem[];
  onToggleItem: (item: AiSourceCatalogItem) => void;
  onRemoveItem: (kind: AiSourceKind, id: string) => void;
  onClearAll: () => void;
  compact?: boolean;
}

/** Bộ chọn đích danh tài liệu (Bài viết, Bài học, Ghi chú, Câu Quiz sai) dùng chung cho Flashcard & Mindmap AI. */
export function AiSourcePickerPanel({
  allowedKinds,
  activeKind,
  onChangeKind,
  searchQuery,
  onSearchQueryChange,
  onlySaved,
  onOnlySavedChange,
  items,
  loading,
  loadError,
  selectedItems,
  onToggleItem,
  onRemoveItem,
  onClearAll,
  compact = false,
}: AiSourcePickerPanelProps) {
  const kindMeta = AI_SOURCE_KIND_META[activeKind];
  const selectedKeySet = new Set(
    selectedItems.map((item) => `${item.kind}:${item.id}`),
  );

  return (
    <div className="space-y-3 rounded-xl border border-[var(--border,#E2D5B8)] bg-white p-3.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-bold text-stone-800">
          <BookMarked size={14} className="text-[#7A1F24]" />
          <span>Chọn đích danh tài liệu nguồn (tuỳ chọn)</span>
        </span>
        {selectedItems.length > 0 && (
          <button
            type="button"
            onClick={onClearAll}
            className="text-[11px] font-bold text-[#7A1F24] hover:underline cursor-pointer"
          >
            Bỏ chọn hết ({selectedItems.length})
          </button>
        )}
      </div>

      {/* Chip các tài liệu đang được tick chọn */}
      {selectedItems.length > 0 ? (
        <div className="flex flex-wrap gap-1.5 rounded-lg border border-[#D4AE67]/60 bg-[#FFF9EC] p-2">
          {selectedItems.map((item) => (
            <span
              key={`${item.kind}:${item.id}`}
              className="inline-flex max-w-full items-center gap-1.5 rounded-md border border-[#D4AE67] bg-white px-2 py-1 text-[11px] font-semibold text-stone-800 shadow-2xs"
            >
              <span className="shrink-0 text-[#7A1F24]">
                {KIND_ICONS[item.kind]}
              </span>
              <span className="max-w-[180px] truncate">{item.title}</span>
              <button
                type="button"
                aria-label={`Bỏ chọn ${item.title}`}
                onClick={() => onRemoveItem(item.kind, item.id)}
                className="rounded p-0.5 text-stone-400 hover:bg-stone-100 hover:text-rose-700 cursor-pointer"
              >
                <X size={11} />
              </button>
            </span>
          ))}
        </div>
      ) : (
        <p className="text-[11px] text-stone-500">
          Chưa chọn tài liệu cá nhân nào. Bạn có thể gõ chủ đề ở trên, hoặc chọn
          đích danh Bài viết / Bài học / Ghi chú bên dưới mà không cần gõ chủ đề.
        </p>
      )}

      {/* Thanh chọn loại nguồn */}
      <div className="flex flex-wrap gap-1.5 border-b border-[var(--border,#E2D5B8)] pb-2">
        {allowedKinds.map((kind) => {
          const isActive = activeKind === kind;
          const countForKind = selectedItems.filter((i) => i.kind === kind).length;
          return (
            <button
              key={kind}
              type="button"
              onClick={() => onChangeKind(kind)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition cursor-pointer ${
                isActive
                  ? 'border-[#7A1F24] bg-[#7A1F24] text-white'
                  : 'border-[var(--border,#E2D5B8)] bg-[var(--bg-page,#F5EEDC)]/40 text-stone-700 hover:border-[var(--gold,#B8893F)]'
              }`}
            >
              {KIND_ICONS[kind]}
              <span>{AI_SOURCE_KIND_META[kind].shortLabel}</span>
              {countForKind > 0 && (
                <span
                  className={`rounded-full px-1.5 py-0.2 text-[10px] font-extrabold ${
                    isActive
                      ? 'bg-white text-[#7A1F24]'
                      : 'bg-[#7A1F24] text-white'
                  }`}
                >
                  {countForKind}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Thanh tìm kiếm + lọc Đã ghim */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[160px] flex-1">
          <Search
            size={13}
            className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-400"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchQueryChange(e.target.value)}
            placeholder={`Tìm ${kindMeta.label.toLowerCase()}…`}
            className="w-full rounded-lg border border-[var(--border,#E2D5B8)] bg-[var(--bg-page,#F5EEDC)]/35 py-1.5 pl-8 pr-2.5 text-xs outline-none focus:border-[var(--gold,#B8893F)]"
          />
        </div>

        {kindMeta.supportsSavedFilter && (
          <button
            type="button"
            onClick={() => onOnlySavedChange(!onlySaved)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition cursor-pointer ${
              onlySaved
                ? 'border-[#B8893F] bg-[#FFF9EC] text-[#7A1F24]'
                : 'border-[var(--border,#E2D5B8)] bg-white text-stone-600 hover:border-[var(--gold,#B8893F)]'
            }`}
          >
            <Bookmark size={12} />
            <span>Chỉ mục đã ghim</span>
          </button>
        )}
      </div>

      {/* Danh sách chọn mục đích danh */}
      <div
        className={`space-y-1.5 overflow-y-auto pr-1 ${
          compact ? 'max-h-40' : 'max-h-52'
        }`}
      >
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-6 text-stone-500">
            <Loader2 size={14} className="animate-spin" />
            <span>Đang tải {kindMeta.label.toLowerCase()}…</span>
          </div>
        ) : loadError ? (
          <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] text-rose-700">
            {loadError}
          </p>
        ) : items.length === 0 ? (
          <p className="py-5 text-center text-[11px] text-stone-500">
            {kindMeta.emptyText}
          </p>
        ) : (
          items.map((item) => {
            const checked = selectedKeySet.has(`${item.kind}:${item.id}`);
            return (
              <button
                key={`${item.kind}:${item.id}`}
                type="button"
                role="checkbox"
                aria-checked={checked}
                onClick={() => onToggleItem(item)}
                className={`flex w-full items-start gap-2.5 rounded-lg border p-2 text-left transition cursor-pointer ${
                  checked
                    ? 'border-[#7A1F24] bg-[#FFF9EC]'
                    : 'border-[var(--border,#E2D5B8)]/80 bg-white hover:border-[var(--gold,#B8893F)]'
                }`}
              >
                <span
                  className={`mt-0.5 grid size-4 shrink-0 place-items-center rounded border ${
                    checked
                      ? 'border-[#7A1F24] bg-[#7A1F24] text-white'
                      : 'border-stone-300 bg-white'
                  }`}
                >
                  {checked && <Check size={11} strokeWidth={3} />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-bold text-stone-800 line-clamp-1">
                      {item.title}
                    </span>
                    {item.badge && (
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                          item.isSaved
                            ? 'bg-amber-100 text-amber-900'
                            : 'bg-stone-100 text-stone-600'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </div>
                  {item.subtitle && (
                    <p className="mt-0.5 text-[11px] text-stone-500 line-clamp-1">
                      {item.subtitle}
                    </p>
                  )}
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
