'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, Layers, Loader2, Sparkles, X } from 'lucide-react';
import { FlashcardApiService } from '@/features/flashcards/services/flashcard.service';
import { appToast } from '@/components/common/AppToastHost';
import { AiGenerationLoadingOverlay } from '@/components/common/AiGenerationLoadingOverlay';
import { extractErrorMessage } from '@/services/api';
import { LEARNING_ROUTES } from '@/constants/routes';
import type { MindmapGraph } from '../services/mindmap.service';
import type { MindmapTreeModel } from '../utils/mindmap-tree.util';
import {
  extractFlashcardsFromMindmap,
  type ExtractedMindmapFlashcard,
} from '../utils/mindmap-to-flashcards.strategy';

interface ExportMindmapFlashcardsModalProps {
  isOpen: boolean;
  mindmapTitle: string;
  graph: MindmapGraph;
  tree: MindmapTreeModel;
  onClose: () => void;
}

const AI_ENRICH_FLASHCARDS_STEPS: readonly string[] = [
  'Đọc hệ thống nhánh kiến thức từ sơ đồ tư duy',
  'Bổ sung bối cảnh, diễn biến & ý nghĩa lịch sử',
  'Hoàn thiện mặt trước và mặt sau cho từng thẻ SM-2',
];

export function ExportMindmapFlashcardsModal({
  isOpen,
  mindmapTitle,
  graph,
  tree,
  onClose,
}: ExportMindmapFlashcardsModalProps) {
  const initialCards = useMemo(
    () => extractFlashcardsFromMindmap(mindmapTitle, graph, tree),
    [graph, mindmapTitle, tree],
  );
  const [deckTitle, setDeckTitle] = useState(
    `Ôn tập sơ đồ: ${mindmapTitle.trim() || 'Lịch sử'}`,
  );
  const [cards, setCards] = useState<ExtractedMindmapFlashcard[]>(initialCards);
  const [enriching, setEnriching] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdDeckId, setCreatedDeckId] = useState<string | null>(null);

  if (!isOpen) return null;

  const selectedCards = cards.filter((c) => c.selected && c.front.trim() && c.back.trim());

  const handleEnrichWithAi = async () => {
    if (enriching) return;
    setEnriching(true);
    setError(null);
    try {
      const branchSummary = graph.nodes
        .map((n) => n.title.trim())
        .filter(Boolean)
        .slice(0, 12)
        .join(', ');
      const preview = await appToast.promise(
        FlashcardApiService.generatePreview({
          topicHint: `${mindmapTitle} (${branchSummary})`.slice(0, 200),
          maxCards: Math.min(15, Math.max(5, cards.length)),
        }),
        {
          loading: 'AI đang bổ sung nội dung thẻ ghi nhớ...',
          success: (res) => `AI đã đề xuất ${res.cards.length} thẻ mới`,
          error: (err) => ({
            title: 'AI bổ sung thẻ thất bại',
            message: extractErrorMessage(err, 'Không thể gọi AI bổ sung nội dung thẻ lúc này.'),
          }),
        },
      );
      if (preview.cards.length > 0) {
        setCards(
          preview.cards.map((c, idx) => ({
            id: `ai-mm-fc-${idx}`,
            front: c.front,
            back: c.back,
            selected: true,
            needsEnrichment: false,
          })),
        );
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Không thể gọi AI bổ sung nội dung thẻ lúc này.'));
    } finally {
      setEnriching(false);
    }
  };

  const handleSaveDeck = async () => {
    if (selectedCards.length === 0 || saving) return;
    setSaving(true);
    setError(null);
    try {
      const created = await appToast.promise(
        FlashcardApiService.createDeckBatch({
          title: deckTitle.trim() || `Ôn tập: ${mindmapTitle}`,
          description: `Trích xuất từ sơ đồ tư duy "${mindmapTitle}" (${selectedCards.length} thẻ)`,
          cards: selectedCards.map((c) => ({ front: c.front.trim(), back: c.back.trim() })),
        }),
        {
          loading: 'Đang xuất bộ thẻ ghi nhớ...',
          success: (saved) => ({
            title: 'Xuất bộ thẻ ghi nhớ thành công',
            message: `Đã tạo bộ thẻ "${saved.title}" (${selectedCards.length} thẻ) từ sơ đồ tư duy.`,
            linkUrl: LEARNING_ROUTES.FLASHCARDS,
            linkLabel: 'Mở Thẻ ghi nhớ',
          }),
          error: (err) => ({
            title: 'Xuất bộ thẻ thất bại',
            message: extractErrorMessage(err, 'Không lưu được bộ thẻ ghi nhớ.'),
          }),
        },
      );
      setCreatedDeckId(created.id);
    } catch (err) {
      setError(extractErrorMessage(err, 'Không lưu được bộ thẻ ghi nhớ.'));
    } finally {
      setSaving(false);
    }
  };

  const updateCard = (id: string, patch: Partial<ExtractedMindmapFlashcard>) => {
    setCards((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Xuất sơ đồ tư duy thành bộ thẻ Flashcard"
    >
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#E2D5B8] bg-[#FAF6EA] text-xs text-[#2D1A10] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#E2D5B8] bg-white px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Layers size={17} className="text-[#7A1F24]" />
            <h2 className="font-[family-name:var(--font-heading)] text-base font-bold">
              Xuất Sơ đồ tư duy thành Bộ thẻ Flashcard SM-2
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại"
            className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 hover:text-stone-800 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {createdDeckId ? (
          <div className="space-y-4 p-8 text-center">
            <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-emerald-100 text-emerald-700">
              <CheckCircle2 size={26} />
            </div>
            <h3 className="font-[family-name:var(--font-heading)] text-lg font-bold">
              Đã tạo bộ thẻ “{deckTitle}” ({selectedCards.length} thẻ)!
            </h3>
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
                href={LEARNING_ROUTES.FLASHCARDS}
                onClick={onClose}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#7A1F24] px-4 py-2 font-bold text-white hover:bg-[#5E161A]"
              >
                Mở không gian Ôn tập SM-2
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-[#E2D5B8] bg-white p-3.5">
                <label className="min-w-[220px] flex-1 space-y-1">
                  <span className="font-bold text-stone-700">Tên bộ thẻ mới</span>
                  <input
                    type="text"
                    value={deckTitle}
                    onChange={(e) => setDeckTitle(e.target.value)}
                    maxLength={150}
                    className="w-full rounded-lg border border-[#E2D5B8] bg-[#FAF6EA]/50 px-3 py-1.5 font-semibold outline-none focus:border-[#B8893F]"
                  />
                </label>
                <button
                  type="button"
                  disabled={enriching}
                  onClick={() => void handleEnrichWithAi()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#B8893F] bg-[#FAF5E6] px-3.5 py-2 font-bold text-[#7A1F24] hover:bg-[#7A1F24] hover:text-white disabled:opacity-50 cursor-pointer transition"
                >
                  {enriching ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
                  <span>Nhờ AI làm giàu mặt sau</span>
                </button>
              </div>

              {error && (
                <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-rose-800">
                  {error}
                </p>
              )}

              <div className="space-y-2.5">
                {cards.map((card, idx) => (
                  <div
                    key={card.id}
                    className="rounded-xl border border-[#E2D5B8] bg-white p-3.5 space-y-2"
                  >
                    <label className="flex items-center justify-between gap-2 cursor-pointer">
                      <span className="inline-flex items-center gap-2 font-bold text-[#7A1F24]">
                        <input
                          type="checkbox"
                          checked={card.selected}
                          onChange={(e) => updateCard(card.id, { selected: e.target.checked })}
                          className="size-4 accent-[#7A1F24]"
                        />
                        Thẻ #{idx + 1}
                      </span>
                      {card.needsEnrichment && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10.5px] font-semibold text-amber-800">
                          Nhánh ngắn — nên nhập thêm hoặc bấm AI
                        </span>
                      )}
                    </label>
                    <textarea
                      rows={2}
                      value={card.front}
                      onChange={(e) => updateCard(card.id, { front: e.target.value })}
                      aria-label={`Mặt trước thẻ ${idx + 1}`}
                      className="w-full resize-y rounded-lg border border-stone-200 px-2.5 py-1.5 font-semibold leading-snug outline-none focus:border-[#B8893F]"
                    />
                    <textarea
                      rows={3}
                      value={card.back}
                      onChange={(e) =>
                        updateCard(card.id, { back: e.target.value, needsEnrichment: false })
                      }
                      aria-label={`Mặt sau thẻ ${idx + 1}`}
                      className="w-full resize-y rounded-lg border border-stone-200 px-2.5 py-1.5 leading-relaxed text-stone-700 outline-none focus:border-[#B8893F]"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-[#E2D5B8] bg-white px-5 py-3.5">
              <span className="font-semibold text-stone-600">
                Đã chọn <strong>{selectedCards.length}</strong> / {cards.length} thẻ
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
                  disabled={selectedCards.length === 0 || saving}
                  onClick={() => void handleSaveDeck()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#7A1F24] px-4 py-2 font-bold text-white hover:bg-[#5E161A] disabled:opacity-50 cursor-pointer"
                >
                  {saving && <Loader2 size={13} className="animate-spin" />}
                  <span>Lưu Bộ thẻ ({selectedCards.length})</span>
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      <AiGenerationLoadingOverlay
        open={enriching}
        badgeLabel="AI LÀM GIÀU THẺ GHI NHỚ"
        title="AI đang bổ sung nội dung thẻ ghi nhớ"
        subtitle="Hệ thống đang chuyển hóa các nhánh sơ đồ thành nội dung ôn tập đầy đủ, súc tích và dễ nhớ."
        steps={AI_ENRICH_FLASHCARDS_STEPS}
      />
    </div>
  );
}
