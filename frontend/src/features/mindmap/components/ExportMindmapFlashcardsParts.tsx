'use client';

import React from 'react';
import Link from 'next/link';
import { CheckCircle2, FolderPlus, Layers, Loader2, X } from 'lucide-react';
import { flashcardDeckRoute } from '@/constants/routes';
import { FlashcardSaveTargetMode } from '@/features/ai-sources/constants/ai-source.constants';
import { FlashcardCardFieldEditor } from '@/features/flashcards/components/FlashcardCardFieldEditor';
import type { FlashcardDeck } from '@/features/flashcards/services/flashcard.service';
import type { ExtractedMindmapFlashcard } from '../utils/mindmap-to-flashcards.strategy';

export interface ExportSaveResult {
  mode: FlashcardSaveTargetMode;
  deckId: string;
  deckTitle: string;
  addedCount: number;
  skippedCount: number;
}

const SAVE_TARGET_ACTIVE_CLS = 'border-[#7A1F24] bg-[#FFF9EC] text-[#7A1F24]';
const SAVE_TARGET_IDLE_CLS = 'border-[#E2D5B8] bg-white text-stone-700 hover:border-[#B8893F]';

export function ExportModalHeader({ subtitle, onClose }: { subtitle?: string; onClose: () => void }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-[#E2D5B8] bg-white px-5 py-3.5">
      <div className="min-w-0 space-y-0.5">
        <div className="flex items-center gap-2">
          <Layers size={17} className="shrink-0 text-[#7A1F24]" />
          <h2 className="font-[family-name:var(--font-heading)] text-base font-bold">
            Xuất Sơ đồ tư duy thành Bộ thẻ Flashcard SM-2
          </h2>
        </div>
        {subtitle && <p className="text-[11px] font-medium text-stone-600">{subtitle}</p>}
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label="Đóng hộp thoại"
        className="shrink-0 rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 hover:text-stone-800 cursor-pointer"
      >
        <X size={16} />
      </button>
    </div>
  );
}

export function ExportSuccessPanel({ result, onClose }: { result: ExportSaveResult; onClose: () => void }) {
  const isMerged = result.mode === FlashcardSaveTargetMode.EXISTING_DECK;
  const heading = isMerged
    ? `Đã gộp ${result.addedCount} thẻ vào “${result.deckTitle}”!`
    : `Đã tạo bộ thẻ “${result.deckTitle}” (${result.addedCount} thẻ)!`;

  return (
    <div className="space-y-4 p-8 text-center">
      <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-emerald-100 text-emerald-700">
        <CheckCircle2 size={26} />
      </div>
      <h3 className="font-[family-name:var(--font-heading)] text-lg font-bold">{heading}</h3>
      {isMerged && result.skippedCount > 0 && (
        <p className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[11px] font-semibold text-amber-800">
          Đã bỏ qua {result.skippedCount} thẻ trùng mặt trước trong bộ này.
        </p>
      )}
      <p className="text-stone-600">
        Bộ thẻ đã sẵn sàng trong không gian Thẻ ghi nhớ lặp lại ngắt quãng SM-2 của bạn.
      </p>
      <div className="flex flex-wrap justify-center gap-2.5 pt-2">
        <button
          type="button"
          onClick={onClose}
          className="rounded-xl border border-[#D8C8AA] bg-white px-4 py-2 font-semibold text-stone-700 hover:bg-stone-50 cursor-pointer"
        >
          Tiếp tục vẽ sơ đồ
        </button>
        <Link
          href={flashcardDeckRoute(result.deckId)}
          onClick={onClose}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#7A1F24] px-4 py-2 font-bold text-white hover:bg-[#5E161A]"
        >
          Mở không gian Ôn tập SM-2
        </Link>
      </div>
    </div>
  );
}

export function ExportSaveTargetSection(props: {
  saveTargetMode: FlashcardSaveTargetMode;
  onSaveTargetModeChange: (mode: FlashcardSaveTargetMode) => void;
  deckTitle: string;
  onDeckTitleChange: (title: string) => void;
  existingDecks: FlashcardDeck[];
  loadingDecks: boolean;
  targetDeckId: string;
  onTargetDeckIdChange: (deckId: string) => void;
}) {
  const {
    saveTargetMode,
    onSaveTargetModeChange,
    deckTitle,
    onDeckTitleChange,
    existingDecks,
    loadingDecks,
    targetDeckId,
    onTargetDeckIdChange,
  } = props;
  const isNewDeck = saveTargetMode === FlashcardSaveTargetMode.NEW_DECK;
  return (
    <div className="space-y-2.5 rounded-xl border border-[#E2D5B8] bg-white p-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="font-bold text-stone-800">Lưu bộ thẻ vào đâu?</span>
        {loadingDecks && (
          <span className="inline-flex items-center gap-1 text-[11px] text-stone-500">
            <Loader2 size={11} className="animate-spin" />
            Đang tải bộ thẻ...
          </span>
        )}
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => onSaveTargetModeChange(FlashcardSaveTargetMode.NEW_DECK)}
          className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-bold transition cursor-pointer ${
            isNewDeck ? SAVE_TARGET_ACTIVE_CLS : SAVE_TARGET_IDLE_CLS
          }`}
        >
          <FolderPlus size={14} />
          <span>Tạo bộ thẻ mới</span>
        </button>
        <button
          type="button"
          disabled={existingDecks.length === 0}
          onClick={() => onSaveTargetModeChange(FlashcardSaveTargetMode.EXISTING_DECK)}
          className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-bold transition disabled:opacity-50 cursor-pointer ${
            !isNewDeck ? SAVE_TARGET_ACTIVE_CLS : SAVE_TARGET_IDLE_CLS
          }`}
        >
          <Layers size={14} />
          <span>Gộp vào bộ có sẵn ({existingDecks.length})</span>
        </button>
      </div>
      {isNewDeck ? (
        <label className="block space-y-1 pt-0.5">
          <span className="text-[11px] font-bold text-stone-700">Tên bộ thẻ mới</span>
          <input
            type="text"
            value={deckTitle}
            onChange={(e) => onDeckTitleChange(e.target.value)}
            maxLength={150}
            className="w-full rounded-lg border border-[#E2D5B8] bg-[#FAF6EA]/50 px-3 py-1.5 font-semibold outline-none focus:border-[#B8893F]"
          />
        </label>
      ) : (
        <label className="block space-y-1 pt-0.5">
          <span className="text-[11px] font-bold text-stone-700">
            Chọn bộ thẻ đích (tự động bỏ qua thẻ trùng mặt trước)
          </span>
          <select
            value={targetDeckId}
            onChange={(e) => onTargetDeckIdChange(e.target.value)}
            className="w-full rounded-lg border border-[#E2D5B8] bg-[#FAF6EA]/50 px-3 py-1.5 font-semibold outline-none focus:border-[#B8893F] cursor-pointer"
          >
            {existingDecks.map((deck) => (
              <option key={deck.id} value={deck.id}>
                {deck.title} ({deck.totalCards} thẻ)
              </option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}

export function ExportCardList({
  cards,
  onUpdateCard,
}: {
  cards: ExtractedMindmapFlashcard[];
  onUpdateCard: (id: string, patch: Partial<ExtractedMindmapFlashcard>) => void;
}) {
  if (cards.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-[#E2D5B8] bg-white p-6 text-center text-stone-500">
        Không tìm thấy nhánh hợp lệ để xuất thẻ ghi nhớ.
      </div>
    );
  }
  return (
    <div className="space-y-2.5">
      {cards.map((card, idx) => (
        <div key={card.id} className="space-y-3 rounded-xl border border-[#E2D5B8] bg-white p-3.5">
          <label className="flex items-center justify-between gap-2 cursor-pointer">
            <span className="inline-flex items-center gap-2 font-bold text-[#7A1F24]">
              <input
                type="checkbox"
                checked={card.selected}
                onChange={(e) => onUpdateCard(card.id, { selected: e.target.checked })}
                className="size-4 accent-[#7A1F24]"
              />
              Thẻ #{idx + 1}
            </span>
            {card.needsEnrichment && (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10.5px] font-semibold text-amber-800">
                Nhánh ngắn — nên bổ sung thêm chi tiết
              </span>
            )}
          </label>
          <div className="space-y-3">
            <FlashcardCardFieldEditor
              label="Mặt trước (Câu hỏi)"
              value={card.front}
              onChange={(next) => onUpdateCard(card.id, { front: next })}
              placeholder="Câu hỏi / thuật ngữ"
              rows={2}
            />
            <FlashcardCardFieldEditor
              label="Mặt sau (Đáp án)"
              value={card.back}
              onChange={(next) => onUpdateCard(card.id, { back: next, needsEnrichment: false })}
              placeholder="Đáp án / giải thích"
              rows={3}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ExportModalFooter({
  selectedCount,
  totalCount,
  saveTargetMode,
  saving,
  canSave,
  onClose,
  onSave,
}: {
  selectedCount: number;
  totalCount: number;
  saveTargetMode: FlashcardSaveTargetMode;
  saving: boolean;
  canSave: boolean;
  onClose: () => void;
  onSave: () => void;
}) {
  const isExisting = saveTargetMode === FlashcardSaveTargetMode.EXISTING_DECK;
  const saveLabel = isExisting ? `Gộp vào bộ (${selectedCount} thẻ)` : `Lưu Bộ thẻ (${selectedCount})`;
  return (
    <div className="flex items-center justify-between gap-3 border-t border-[#E2D5B8] bg-white px-5 py-3.5">
      <span className="font-semibold text-stone-600">
        Đã chọn <strong>{selectedCount}</strong> / {totalCount} thẻ
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onClose}
          className="rounded-xl border border-stone-200 px-3.5 py-2 font-semibold text-stone-600 hover:bg-stone-50 cursor-pointer"
        >
          Huỷ
        </button>
        <button
          type="button"
          disabled={!canSave}
          onClick={onSave}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#7A1F24] px-4 py-2 font-bold text-white hover:bg-[#5E161A] disabled:opacity-50 cursor-pointer"
        >
          {saving && <Loader2 size={13} className="animate-spin" />}
          <span>{saveLabel}</span>
        </button>
      </div>
    </div>
  );
}
