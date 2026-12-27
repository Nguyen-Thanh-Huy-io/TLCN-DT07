'use client';

import React, { useState } from 'react';
import { Check, Globe, Loader2, Sparkles, X } from 'lucide-react';
import { extractErrorMessage } from '@/services/api';
import { appToast } from '@/components/common/AppToastHost';
import { AiGenerationLoadingOverlay } from '@/components/common/AiGenerationLoadingOverlay';
import { AiSourcePickerPanel } from '@/features/ai-sources/components/AiSourcePickerPanel';
import {
  AiSourceKind,
  FlashcardSaveTargetMode,
} from '@/features/ai-sources/constants/ai-source.constants';
import { useAiSourcePicker } from '@/features/ai-sources/hooks/useAiSourcePicker';
import type {
  AiProvenanceSummary,
  AiWebSource,
} from '@/features/ai-sources/services/ai-source.service';
import {
  AI_CARD_COUNT_OPTIONS,
  AiGeneratorEngine,
} from '../constants/flashcard.constants';
import {
  FlashcardApiService,
  type FlashcardDeck,
} from '../services/flashcard.service';
import {
  AiFlashcardDraftReviewPanel,
  type EditableFlashcardDraft,
} from './AiFlashcardDraftReviewPanel';

const FLASHCARD_ALLOWED_SOURCES: ReadonlyArray<AiSourceKind> = [
  AiSourceKind.ARTICLE,
  AiSourceKind.LESSON,
  AiSourceKind.NOTE,
  AiSourceKind.WRONG_QUIZ,
];

const AI_FLASHCARD_LOADING_STEPS: readonly string[] = [
  'Đọc & phân tích chủ đề và nguồn sử liệu đã chọn',
  'Trích xuất mốc thời gian, nhân vật & sự kiện trọng tâm',
  'Soạn cặp câu hỏi — đáp án chuẩn ghi nhớ SM-2',
  'Kiểm tra độ chính xác & hoàn thiện bản nháp thẻ',
];

function AiFlashcardSourceStepPanel({
  topicHint,
  onTopicHintChange,
  sourcePicker,
  useGoogleSearch,
  onToggleGoogleSearch,
  maxCards,
  onMaxCardsChange,
}: {
  topicHint: string;
  onTopicHintChange: (val: string) => void;
  sourcePicker: ReturnType<typeof useAiSourcePicker>;
  useGoogleSearch: boolean;
  onToggleGoogleSearch: () => void;
  maxCards: number;
  onMaxCardsChange: (count: number) => void;
}) {
  return (
    <div className="space-y-4">
      <div className="space-y-2 rounded-xl border border-[var(--border,#E2D5B8)] bg-white p-3.5">
        <label className="block space-y-1.5">
          <span className="font-bold text-stone-800">
            Chủ đề hoặc góc nhìn trọng tâm (tuỳ chọn — có thể bỏ trống nếu đã chọn tài liệu)
          </span>
          <input
            type="text"
            value={topicHint}
            onChange={(e) => onTopicHintChange(e.target.value)}
            maxLength={200}
            placeholder="VD: Khởi nghĩa Lam Sơn, Chỉ hỏi về diễn biến 3 đợt tấn công…"
            className="w-full rounded-xl border border-[var(--border,#E2D5B8)] bg-[var(--bg-page,#F5EEDC)]/40 px-3 py-2 text-xs font-semibold outline-none focus:border-[var(--gold,#B8893F)]"
          />
        </label>
      </div>

      <AiSourcePickerPanel
        allowedKinds={FLASHCARD_ALLOWED_SOURCES}
        activeKind={sourcePicker.activeKind}
        onChangeKind={sourcePicker.setActiveKind}
        searchQuery={sourcePicker.searchQuery}
        onSearchQueryChange={sourcePicker.setSearchQuery}
        onlySaved={sourcePicker.onlySaved}
        onOnlySavedChange={sourcePicker.setOnlySaved}
        items={sourcePicker.items}
        loading={sourcePicker.loading}
        loadError={sourcePicker.loadError}
        selectedItems={sourcePicker.selectedItems}
        onToggleItem={sourcePicker.toggleItem}
        onRemoveItem={sourcePicker.removeItem}
        onClearAll={sourcePicker.clearAll}
      />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border,#E2D5B8)] bg-white p-3.5">
        <button
          type="button"
          role="switch"
          aria-checked={useGoogleSearch}
          onClick={onToggleGoogleSearch}
          className="flex flex-1 items-center justify-between gap-3 text-left cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <Globe
              size={15}
              className={`shrink-0 ${
                useGoogleSearch ? 'text-sky-600' : 'text-stone-400'
              }`}
            />
            <span>
              <span className="block font-bold text-stone-800">
                Tra cứu thêm từ Google Search (Google ON)
              </span>
              <span className="block text-[11px] text-stone-500">
                {useGoogleSearch
                  ? 'Đang bật Google Search để tìm thêm nguồn web ngoài kho HISGO và trích dẫn link.'
                  : 'Mặc định sử dụng kho tri thức HISGO RAG và tài liệu đã chọn.'}
              </span>
            </span>
          </span>
          <span
            className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
              useGoogleSearch ? 'bg-[#7A1F24]' : 'bg-stone-300'
            }`}
          >
            <span
              className={`inline-block size-3.5 transform rounded-full bg-white transition-transform ${
                useGoogleSearch ? 'translate-x-4.5' : 'translate-x-0.5'
              }`}
            />
          </span>
        </button>
      </div>

      <div className="space-y-2">
        <div className="font-bold text-stone-800">Số lượng thẻ tối đa</div>
        <div className="flex gap-2">
          {AI_CARD_COUNT_OPTIONS.map((count) => (
            <button
              key={count}
              type="button"
              onClick={() => onMaxCardsChange(count)}
              className={`rounded-xl border px-3.5 py-1.5 font-bold cursor-pointer ${
                maxCards === count
                  ? 'border-[#7A1F24] bg-[#7A1F24] text-white'
                  : 'border-[var(--border,#E2D5B8)] bg-white text-stone-700 hover:border-[var(--gold,#B8893F)]'
              }`}
            >
              {count} thẻ
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Hộp thoại AI chọn đích danh tài liệu/chủ đề để tạo hoặc gộp bộ thẻ ghi nhớ SM-2. */
export function AiFlashcardGeneratorModal({
  initialTopicHint,
  initialIncludeWrongQuizzes,
  onCreated,
  onClose,
}: {
  initialTopicHint?: string;
  initialIncludeWrongQuizzes?: boolean;
  onCreated: () => Promise<void>;
  onClose: () => void;
}) {
  const [topicHint, setTopicHint] = useState(initialTopicHint ?? '');
  const [maxCards, setMaxCards] = useState<number>(10);
  const [useGoogleSearch, setUseGoogleSearch] = useState(false);

  const sourcePicker = useAiSourcePicker({
    allowedKinds: FLASHCARD_ALLOWED_SOURCES,
    initialKind: initialIncludeWrongQuizzes
      ? AiSourceKind.WRONG_QUIZ
      : AiSourceKind.ARTICLE,
    hasTextInput: topicHint.trim().length > 0,
    preselectFirstKind: initialIncludeWrongQuizzes
      ? AiSourceKind.WRONG_QUIZ
      : null,
  });

  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [deckTitle, setDeckTitle] = useState('');
  const [engine, setEngine] = useState<AiGeneratorEngine | null>(null);
  const [provenance, setProvenance] = useState<AiProvenanceSummary | null>(
    null,
  );
  const [usedGoogleResult, setUsedGoogleResult] = useState(false);
  const [pipelineSteps, setPipelineSteps] = useState<string[]>([]);
  const [webSources, setWebSources] = useState<AiWebSource[]>([]);
  const [webSearchQueries, setWebSearchQueries] = useState<string[]>([]);
  const [drafts, setDrafts] = useState<EditableFlashcardDraft[] | null>(null);

  const [saveTargetMode, setSaveTargetMode] = useState<FlashcardSaveTargetMode>(
    FlashcardSaveTargetMode.NEW_DECK,
  );
  const [existingDecks, setExistingDecks] = useState<FlashcardDeck[]>([]);
  const [targetDeckId, setTargetDeckId] = useState('');

  const hasAnySource =
    topicHint.trim().length > 0 || sourcePicker.selectedItems.length > 0;

  const handleGenerate = async () => {
    if (generating || !hasAnySource) return;
    setGenerating(true);
    setError(null);
    try {
      const { articleIds, lessonIds, noteIds, wrongQuestionIds } =
        sourcePicker.selectedIds;
      const [res, decks] = await Promise.all([
        appToast.promise(
          FlashcardApiService.generatePreview({
            ...(topicHint.trim() ? { topicHint: topicHint.trim() } : {}),
            includeNotes: false,
            includeWrongQuizzes: false,
            articleIds,
            lessonIds,
            noteIds,
            wrongQuestionIds,
            useGoogleSearch,
            maxCards,
          }),
          {
            loading: {
              title: 'AI đang phân tích tài liệu & soạn thẻ ghi nhớ...',
              message: 'Quá trình này có thể mất vài giây.',
            },
            success: (data) => ({
              title: `AI đã tạo ${data.cards.length} thẻ nháp`,
              message: 'Bạn có thể chỉnh sửa và chọn đích lưu trước khi hoàn tất.',
            }),
            error: (err) => ({
              title: 'AI tạo thẻ thất bại',
              message: extractErrorMessage(
                err,
                'Không phân tích được dữ liệu để tạo thẻ.',
              ),
            }),
          },
        ),
        FlashcardApiService.listDecks().catch(() => [] as FlashcardDeck[]),
      ]);

      setDeckTitle(res.deckTitle);
      setEngine(res.engine);
      setProvenance(res.provenance ?? null);
      setUsedGoogleResult(
        Boolean(res.usedGoogleSearch ?? res.provenance?.usedGoogleSearch),
      );
      setPipelineSteps(res.pipelineSteps ?? []);
      setWebSources(res.webSources ?? []);
      setWebSearchQueries(res.webSearchQueries ?? []);
      setDrafts(res.cards.map((c) => ({ ...c, selected: true })));
      setExistingDecks(decks);
      if (decks[0]) {
        setTargetDeckId((prev) => prev || decks[0].id);
      }
    } catch (err) {
      setError(
        extractErrorMessage(err, 'Không phân tích được dữ liệu để tạo thẻ.'),
      );
    } finally {
      setGenerating(false);
    }
  };

  const selectedCount = drafts
    ? drafts.filter((d) => d.selected && d.front.trim() && d.back.trim()).length
    : 0;

  const canSave =
    !saving &&
    selectedCount > 0 &&
    (saveTargetMode === FlashcardSaveTargetMode.NEW_DECK
      ? deckTitle.trim().length > 0
      : targetDeckId.length > 0);

  const handleSaveDeck = async () => {
    if (!drafts || !canSave) return;
    setSaving(true);
    setError(null);
    try {
      const cards = drafts
        .filter((d) => d.selected && d.front.trim() && d.back.trim())
        .map(({ front, back, sourceNoteId }) => ({
          front: front.trim(),
          back: back.trim(),
          ...(sourceNoteId ? { sourceNoteId } : {}),
        }));

      if (saveTargetMode === FlashcardSaveTargetMode.EXISTING_DECK) {
        await appToast.promise(
          FlashcardApiService.addCardsBatch(targetDeckId, { cards }),
          {
            loading: 'Đang gộp thẻ vào bộ đã chọn...',
            success: (result) => ({
              title: 'Gộp thẻ vào bộ thành công',
              message:
                result.skippedCount > 0
                  ? `Đã thêm ${result.addedCount} thẻ mới (bỏ qua ${result.skippedCount} thẻ trùng).`
                  : `Đã thêm ${result.addedCount} thẻ mới vào bộ thẻ.`,
            }),
            error: (err) => ({
              title: 'Gộp thẻ thất bại',
              message: extractErrorMessage(err, 'Không thêm được thẻ vào bộ.'),
            }),
          },
        );
      } else {
        await appToast.promise(
          FlashcardApiService.createDeckBatch({
            title: deckTitle.trim(),
            cards,
          }),
          {
            loading: 'Đang lưu bộ thẻ ghi nhớ...',
            success: {
              title: 'Tạo bộ thẻ AI thành công',
              message: `Đã lưu "${deckTitle.trim()}" với ${cards.length} thẻ ghi nhớ SM-2.`,
            },
            error: (err) => ({
              title: 'Lưu bộ thẻ thất bại',
              message: extractErrorMessage(err, 'Không lưu được bộ thẻ mới.'),
            }),
          },
        );
      }
      await onCreated();
      onClose();
    } catch (err) {
      setError(extractErrorMessage(err, 'Không lưu được bộ thẻ mới.'));
    } finally {
      setSaving(false);
    }
  };

  const updateDraft = (idx: number, patch: Partial<EditableFlashcardDraft>) => {
    setDrafts(
      (prev) => prev?.map((d, i) => (i === idx ? { ...d, ...patch } : d)) ?? null,
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Tạo bộ thẻ ghi nhớ bằng AI"
      className="fixed inset-0 z-50 grid place-items-center bg-black/45 p-4 backdrop-blur-xs"
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[var(--border,#E2D5B8)] bg-[#FFFCF5] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[var(--border,#E2D5B8)] px-5 py-3.5">
          <h3 className="flex items-center gap-2 font-[family-name:var(--font-heading)] text-base font-bold text-[var(--primary,#7A1F24)]">
            <Sparkles size={17} className="text-[var(--gold,#B8893F)]" />
            Tạo bộ Flashcards bằng AI
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-800 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
          {error && (
            <p
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
            >
              {error}
            </p>
          )}

          {!drafts ? (
            <AiFlashcardSourceStepPanel
              topicHint={topicHint}
              onTopicHintChange={setTopicHint}
              sourcePicker={sourcePicker}
              useGoogleSearch={useGoogleSearch}
              onToggleGoogleSearch={() => setUseGoogleSearch((v) => !v)}
              maxCards={maxCards}
              onMaxCardsChange={setMaxCards}
            />
          ) : (
            <AiFlashcardDraftReviewPanel
              engine={engine}
              provenance={provenance}
              usedGoogleSearch={usedGoogleResult}
              pipelineSteps={pipelineSteps}
              webSources={webSources}
              webSearchQueries={webSearchQueries}
              saveTargetMode={saveTargetMode}
              onSaveTargetModeChange={setSaveTargetMode}
              deckTitle={deckTitle}
              onDeckTitleChange={setDeckTitle}
              existingDecks={existingDecks}
              targetDeckId={targetDeckId}
              onTargetDeckIdChange={setTargetDeckId}
              drafts={drafts}
              onUpdateDraft={updateDraft}
              onBackToSources={() => setDrafts(null)}
            />
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[var(--border,#E2D5B8)] bg-white px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-4 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-100 cursor-pointer"
          >
            Đóng
          </button>
          {!drafts ? (
            <button
              type="button"
              disabled={generating || !hasAnySource}
              onClick={() => void handleGenerate()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#7A1F24] to-[#91252B] px-5 py-2 text-xs font-bold text-white shadow-xs hover:brightness-110 disabled:opacity-50 cursor-pointer"
            >
              {generating ? (
                <Loader2 size={13} className="animate-spin" />
              ) : (
                <Sparkles size={13} />
              )}
              Phân tích & Tạo thẻ
            </button>
          ) : (
            <button
              type="button"
              disabled={!canSave}
              onClick={() => void handleSaveDeck()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#7A1F24] to-[#91252B] px-5 py-2 text-xs font-bold text-white shadow-xs hover:brightness-110 disabled:opacity-50 cursor-pointer"
            >
              {saving ? (
                <Loader2 size={13} className="animate-spin" />
              ) : (
                <Check size={13} />
              )}
              {saveTargetMode === FlashcardSaveTargetMode.EXISTING_DECK
                ? `Gộp vào bộ (${selectedCount} thẻ)`
                : `Lưu bộ thẻ (${selectedCount} thẻ)`}
            </button>
          )}
        </div>
      </div>

      <AiGenerationLoadingOverlay
        open={generating}
        badgeLabel="AI FLASHCARDS SM-2"
        title="AI đang soạn bộ thẻ ghi nhớ cho bạn"
        subtitle="Nội dung thẻ đang được AI tổng hợp từ tài liệu lịch sử và tối ưu cho phương pháp lặp lại ngắt quãng SM-2."
        steps={AI_FLASHCARD_LOADING_STEPS}
      />
    </div>
  );
}
