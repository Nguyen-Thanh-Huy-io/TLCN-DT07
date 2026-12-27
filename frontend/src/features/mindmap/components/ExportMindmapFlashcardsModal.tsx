'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { appToast } from '@/components/common/AppToastHost';
import { flashcardDeckRoute } from '@/constants/routes';
import { FlashcardSaveTargetMode } from '@/features/ai-sources/constants/ai-source.constants';
import { FlashcardApiService, type FlashcardDeck } from '@/features/flashcards/services/flashcard.service';
import { extractErrorMessage } from '@/services/api';
import type { MindmapGraph } from '../services/mindmap.service';
import {
  extractFlashcardsFromMindmap,
  type ExtractedMindmapFlashcard,
} from '../utils/mindmap-to-flashcards.strategy';
import type { MindmapTreeModel } from '../utils/mindmap-tree.util';
import {
  ExportCardList,
  ExportModalFooter,
  ExportModalHeader,
  ExportSaveTargetSection,
  ExportSuccessPanel,
  type ExportSaveResult,
} from './ExportMindmapFlashcardsParts';

export interface ExportMindmapFlashcardsModalProps {
  isOpen: boolean;
  mindmapTitle: string;
  graph: MindmapGraph;
  tree: MindmapTreeModel;
  targetNodeIds?: ReadonlySet<string>;
  defaultDeckTitle?: string;
  subtitle?: string;
  onClose: () => void;
}

function buildMergeSuccessMessage(addedCount: number, skippedCount: number): string {
  return skippedCount > 0
    ? `Đã thêm ${addedCount} thẻ mới (bỏ qua ${skippedCount} thẻ trùng).`
    : `Đã thêm ${addedCount} thẻ mới vào bộ thẻ.`;
}

export function ExportMindmapFlashcardsModal({
  isOpen,
  mindmapTitle,
  graph,
  tree,
  targetNodeIds,
  defaultDeckTitle,
  subtitle,
  onClose,
}: ExportMindmapFlashcardsModalProps) {
  const initialCards = useMemo(
    () => extractFlashcardsFromMindmap(mindmapTitle, graph, tree, { targetNodeIds }),
    [graph, mindmapTitle, targetNodeIds, tree],
  );
  const resolvedTitle = (
    defaultDeckTitle?.trim() || `Ôn tập sơ đồ: ${mindmapTitle.trim() || 'Lịch sử'}`
  ).slice(0, 150);

  const [deckTitle, setDeckTitle] = useState(resolvedTitle);
  const [cards, setCards] = useState<ExtractedMindmapFlashcard[]>(initialCards);
  const [saveTargetMode, setSaveTargetMode] = useState(FlashcardSaveTargetMode.NEW_DECK);
  const [existingDecks, setExistingDecks] = useState<FlashcardDeck[]>([]);
  const [loadingDecks, setLoadingDecks] = useState(isOpen);
  const [targetDeckId, setTargetDeckId] = useState('');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedResult, setSavedResult] = useState<ExportSaveResult | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    void FlashcardApiService.listDecks()
      .then((decks) => {
        if (!active) return;
        setExistingDecks(decks);
        if (decks[0]) setTargetDeckId((prev) => prev || decks[0].id);
      })
      .catch(() => {
        if (active) setExistingDecks([]);
      })
      .finally(() => {
        if (active) setLoadingDecks(false);
      });
    return () => {
      active = false;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const selectedCards = cards.filter((c) => c.selected && c.front.trim() && c.back.trim());
  const isExistingMode = saveTargetMode === FlashcardSaveTargetMode.EXISTING_DECK;
  const canSave =
    !saving &&
    selectedCards.length > 0 &&
    (isExistingMode ? targetDeckId.length > 0 : deckTitle.trim().length > 0);

  const saveToExistingDeck = async (payload: Array<{ front: string; back: string }>) => {
    const targetDeck = existingDecks.find((d) => d.id === targetDeckId);
    const result = await appToast.promise(
      FlashcardApiService.addCardsBatch(targetDeckId, { cards: payload }),
      {
        loading: 'Đang gộp thẻ vào bộ đã chọn...',
        success: (res) => ({
          title: 'Gộp thẻ vào bộ thành công',
          message: buildMergeSuccessMessage(res.addedCount, res.skippedCount),
          linkUrl: flashcardDeckRoute(res.deckId),
          linkLabel: 'Mở Thẻ ghi nhớ',
        }),
        error: (err) => ({
          title: 'Gộp thẻ thất bại',
          message: extractErrorMessage(err, 'Không thể gộp thẻ vào bộ đã chọn.'),
        }),
      },
    );
    setSavedResult({
      mode: FlashcardSaveTargetMode.EXISTING_DECK,
      deckId: result.deckId,
      deckTitle: targetDeck?.title ?? 'Bộ thẻ đã chọn',
      addedCount: result.addedCount,
      skippedCount: result.skippedCount,
    });
  };

  const saveAsNewDeck = async (payload: Array<{ front: string; back: string }>) => {
    const cleanTitle = deckTitle.trim() || `Ôn tập: ${mindmapTitle}`;
    const created = await appToast.promise(
      FlashcardApiService.createDeckBatch({
        title: cleanTitle,
        description: `Trích xuất từ sơ đồ tư duy "${mindmapTitle}" (${payload.length} thẻ)`,
        cards: payload,
      }),
      {
        loading: 'Đang xuất bộ thẻ ghi nhớ...',
        success: (saved) => ({
          title: 'Xuất bộ thẻ ghi nhớ thành công',
          message: `Đã tạo bộ thẻ "${saved.title}" (${payload.length} thẻ) từ sơ đồ tư duy.`,
          linkUrl: flashcardDeckRoute(saved.id),
          linkLabel: 'Mở Thẻ ghi nhớ',
        }),
        error: (err) => ({
          title: 'Xuất bộ thẻ thất bại',
          message: extractErrorMessage(err, 'Không lưu được bộ thẻ ghi nhớ.'),
        }),
      },
    );
    setSavedResult({
      mode: FlashcardSaveTargetMode.NEW_DECK,
      deckId: created.id,
      deckTitle: created.title,
      addedCount: payload.length,
      skippedCount: 0,
    });
  };

  const handleSaveDeck = async () => {
    if (!canSave) return;
    setSaving(true);
    setError(null);
    const payload = selectedCards.map((c) => ({ front: c.front.trim(), back: c.back.trim() }));
    try {
      await (isExistingMode ? saveToExistingDeck(payload) : saveAsNewDeck(payload));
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
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#E2D5B8] bg-[#FAF6EA] text-xs text-[#2D1A10] shadow-2xl">
        <ExportModalHeader subtitle={subtitle} onClose={onClose} />
        {savedResult ? (
          <ExportSuccessPanel result={savedResult} onClose={onClose} />
        ) : (
          <>
            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              <ExportSaveTargetSection
                saveTargetMode={saveTargetMode}
                onSaveTargetModeChange={setSaveTargetMode}
                deckTitle={deckTitle}
                onDeckTitleChange={setDeckTitle}
                existingDecks={existingDecks}
                loadingDecks={loadingDecks}
                targetDeckId={targetDeckId}
                onTargetDeckIdChange={setTargetDeckId}
              />
              {error && (
                <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-rose-800">
                  {error}
                </p>
              )}
              <ExportCardList cards={cards} onUpdateCard={updateCard} />
            </div>
            <ExportModalFooter
              selectedCount={selectedCards.length}
              totalCount={cards.length}
              saveTargetMode={saveTargetMode}
              saving={saving}
              canSave={canSave}
              onClose={onClose}
              onSave={() => void handleSaveDeck()}
            />
          </>
        )}
      </div>
    </div>
  );
}
