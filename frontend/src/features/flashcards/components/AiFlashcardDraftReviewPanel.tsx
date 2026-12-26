'use client';

import React from 'react';
import { BookOpen, FolderPlus, Globe, Layers, Sparkles } from 'lucide-react';
import { AiProvenanceTraceBar } from '@/components/common/AiProvenanceTraceBar';
import { FlashcardSaveTargetMode } from '@/features/ai-sources/constants/ai-source.constants';
import type {
  AiProvenanceSummary,
  AiWebSource,
} from '@/features/ai-sources/services/ai-source.service';
import { AiGeneratorEngine } from '../constants/flashcard.constants';
import type {
  FlashcardDeck,
  GeneratedCardDraft,
} from '../services/flashcard.service';

export interface EditableFlashcardDraft extends GeneratedCardDraft {
  selected: boolean;
}

export function AiFlashcardDraftReviewPanel({
  engine,
  provenance,
  usedGoogleSearch,
  pipelineSteps,
  webSources,
  webSearchQueries,
  saveTargetMode,
  onSaveTargetModeChange,
  deckTitle,
  onDeckTitleChange,
  existingDecks,
  targetDeckId,
  onTargetDeckIdChange,
  drafts,
  onUpdateDraft,
  onBackToSources,
}: {
  engine: AiGeneratorEngine | null;
  provenance?: AiProvenanceSummary | null;
  usedGoogleSearch?: boolean;
  pipelineSteps?: readonly string[];
  webSources?: readonly AiWebSource[];
  webSearchQueries?: readonly string[];
  saveTargetMode: FlashcardSaveTargetMode;
  onSaveTargetModeChange: (mode: FlashcardSaveTargetMode) => void;
  deckTitle: string;
  onDeckTitleChange: (title: string) => void;
  existingDecks: FlashcardDeck[];
  targetDeckId: string;
  onTargetDeckIdChange: (deckId: string) => void;
  drafts: EditableFlashcardDraft[];
  onUpdateDraft: (idx: number, patch: Partial<EditableFlashcardDraft>) => void;
  onBackToSources: () => void;
}) {
  const fallbackSourceHint =
    provenance?.sources[0]?.title ||
    (usedGoogleSearch ? 'Google Search' : 'Kho tri thức HISGO RAG');

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1 rounded-lg border border-[var(--border,#E2D5B8)] bg-white px-2.5 py-1 text-[11px] font-semibold text-[var(--primary,#7A1F24)]">
          <Sparkles size={12} className="text-[var(--gold,#B8893F)]" />
          {engine === AiGeneratorEngine.GEMINI_FLASH
            ? 'Sinh bởi Gemini AI'
            : 'Tổng hợp tự động từ tài liệu nguồn'}
        </span>
        <button
          type="button"
          onClick={onBackToSources}
          className="text-xs font-bold text-[#7A1F24] hover:underline cursor-pointer"
        >
          Chọn lại nguồn
        </button>
      </div>

      <AiProvenanceTraceBar
        usedGoogleSearch={usedGoogleSearch}
        usedRag={provenance?.usedRag ?? !usedGoogleSearch}
        pipelineSteps={pipelineSteps}
        provenance={provenance}
        webSources={webSources}
        webSearchQueries={webSearchQueries}
      />

      {/* Đích lưu thẻ: Tạo bộ mới vs Gộp vào bộ có sẵn */}
      <div className="space-y-2.5 rounded-xl border border-[var(--border,#E2D5B8)] bg-white p-3.5">
        <div className="font-bold text-stone-800">Lưu bộ thẻ vào đâu?</div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => onSaveTargetModeChange(FlashcardSaveTargetMode.NEW_DECK)}
            className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-bold transition cursor-pointer ${
              saveTargetMode === FlashcardSaveTargetMode.NEW_DECK
                ? 'border-[#7A1F24] bg-[#FFF9EC] text-[#7A1F24]'
                : 'border-[var(--border,#E2D5B8)] bg-white text-stone-700 hover:border-[var(--gold,#B8893F)]'
            }`}
          >
            <FolderPlus size={14} />
            <span>Tạo bộ thẻ mới</span>
          </button>

          <button
            type="button"
            disabled={existingDecks.length === 0}
            onClick={() =>
              onSaveTargetModeChange(FlashcardSaveTargetMode.EXISTING_DECK)
            }
            className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-bold transition disabled:opacity-50 cursor-pointer ${
              saveTargetMode === FlashcardSaveTargetMode.EXISTING_DECK
                ? 'border-[#7A1F24] bg-[#FFF9EC] text-[#7A1F24]'
                : 'border-[var(--border,#E2D5B8)] bg-white text-stone-700 hover:border-[var(--gold,#B8893F)]'
            }`}
          >
            <Layers size={14} />
            <span>
              Gộp vào bộ có sẵn ({existingDecks.length})
            </span>
          </button>
        </div>

        {saveTargetMode === FlashcardSaveTargetMode.NEW_DECK ? (
          <label className="block space-y-1 pt-1">
            <span className="text-[11px] font-bold text-stone-700">
              Tên bộ thẻ mới
            </span>
            <input
              type="text"
              value={deckTitle}
              onChange={(e) => onDeckTitleChange(e.target.value)}
              maxLength={150}
              className="w-full rounded-xl border border-[var(--border,#E2D5B8)] bg-[var(--bg-page,#F5EEDC)]/35 px-3 py-2 text-xs font-semibold outline-none focus:border-[var(--gold,#B8893F)]"
            />
          </label>
        ) : (
          <label className="block space-y-1 pt-1">
            <span className="text-[11px] font-bold text-stone-700">
              Chọn bộ thẻ đích (tự động bỏ qua thẻ trùng mặt trước)
            </span>
            <select
              value={targetDeckId}
              onChange={(e) => onTargetDeckIdChange(e.target.value)}
              className="w-full rounded-xl border border-[var(--border,#E2D5B8)] bg-[var(--bg-page,#F5EEDC)]/35 px-3 py-2 text-xs font-semibold outline-none focus:border-[var(--gold,#B8893F)] cursor-pointer"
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

      <ul className="space-y-2.5">
        {drafts.map((card, idx) => (
          <li
            key={idx}
            className={`rounded-xl border p-3 transition ${
              card.selected
                ? 'border-[var(--border,#E2D5B8)] bg-white'
                : 'border-stone-200 bg-stone-50 opacity-60'
            }`}
          >
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 font-bold text-stone-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={card.selected}
                  onChange={(e) =>
                    onUpdateDraft(idx, { selected: e.target.checked })
                  }
                  className="size-3.5 accent-[#7A1F24]"
                />
                Thẻ #{idx + 1}
              </label>
              <span
                title={`Nguồn trích xuất: ${card.sourceHint?.trim() || fallbackSourceHint}`}
                className={`inline-flex max-w-[300px] items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-semibold ${
                  usedGoogleSearch
                    ? 'border-sky-200 bg-sky-50 text-sky-800'
                    : 'border-amber-200 bg-amber-50/80 text-amber-900'
                }`}
              >
                {usedGoogleSearch ? (
                  <Globe size={10} className="shrink-0 text-sky-600" />
                ) : (
                  <BookOpen size={10} className="shrink-0 text-amber-700" />
                )}
                <span className="truncate">
                  {card.sourceHint?.trim() || fallbackSourceHint}
                </span>
              </span>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <textarea
                rows={3}
                value={card.front}
                onChange={(e) =>
                  onUpdateDraft(idx, { front: e.target.value })
                }
                placeholder="Mặt trước"
                className="rounded-lg border border-[var(--border,#E2D5B8)] bg-[var(--bg-page,#F5EEDC)]/40 p-2 text-xs leading-relaxed outline-none"
              />
              <textarea
                rows={4}
                value={card.back}
                onChange={(e) =>
                  onUpdateDraft(idx, { back: e.target.value })
                }
                placeholder="Mặt sau"
                className="rounded-lg border border-[var(--border,#E2D5B8)] bg-[var(--bg-page,#F5EEDC)]/40 p-2 text-xs leading-relaxed outline-none"
              />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
