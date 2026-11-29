'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { BookOpen, Check, FolderPlus, Layers, Loader2, Play, Plus, Sparkles, Trash2 } from 'lucide-react';
import { extractErrorMessage } from '@/services/api';
import { AccountCard } from '@/features/account/components/AccountSections';
import {
  BridgeAccountTabValue,
  BridgeQueryParam,
} from '@/services/navigation/ecosystem-bridge.facade';
import { DEFAULT_NOTE_DECK_TITLE } from '../constants/flashcard.constants';
import {
  FlashcardApiService,
  type FlashcardDeck,
  type FlashcardItem,
} from '../services/flashcard.service';
import { AiFlashcardGeneratorModal } from './AiFlashcardGeneratorModal';
import { FlashcardDeckDetail } from './FlashcardDeckDetail';
import { FlashcardStudySession } from './FlashcardStudySession';

/** Hộp tạo nhanh 1 thẻ ghi nhớ (dùng chung ở Thanh đọc bài, Sổ ghi chú và Tủ sách cá nhân). */
export function QuickCreateFlashcardBox({
  initialFront,
  initialBack,
  sourceNoteId,
  onSaved,
  onCancel,
}: {
  initialFront: string;
  initialBack: string;
  sourceNoteId?: string;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const [front, setFront] = useState(initialFront);
  const [back, setBack] = useState(initialBack);
  const [decks, setDecks] = useState<FlashcardDeck[]>([]);
  const [selectedDeckId, setSelectedDeckId] = useState('');
  const [creatingNewDeck, setCreatingNewDeck] = useState(false);
  const [newDeckTitle, setNewDeckTitle] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    FlashcardApiService.listDecks()
      .then((list) => {
        if (!alive) return;
        setDecks(list);
        if (list[0]) setSelectedDeckId(list[0].id);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const handleSave = async () => {
    if (!front.trim() || !back.trim() || saving) return;
    setSaving(true);
    setError(null);
    try {
      let deckId = selectedDeckId;
      if (creatingNewDeck && newDeckTitle.trim()) {
        const createdDeck = await FlashcardApiService.createDeck({ title: newDeckTitle.trim() });
        deckId = createdDeck.id;
      } else if (!deckId) {
        const createdDeck = await FlashcardApiService.createDeck({ title: DEFAULT_NOTE_DECK_TITLE });
        deckId = createdDeck.id;
      }
      await FlashcardApiService.createCard(deckId, {
        front: front.trim(),
        back: back.trim(),
        ...(sourceNoteId ? { sourceNoteId } : {}),
      });
      onSaved();
    } catch (err) {
      setError(extractErrorMessage(err, 'Đăng nhập để tạo thẻ ghi nhớ vào tài khoản.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-3 pt-1 text-xs">
      <label className="block space-y-1">
        <span className="font-bold text-stone-700">Mặt trước · Câu hỏi / Thuật ngữ</span>
        <textarea
          rows={2}
          value={front}
          onChange={(e) => setFront(e.target.value)}
          placeholder="Nhập câu hỏi, sự kiện hoặc thuật ngữ cần nhớ…"
          className="w-full resize-none rounded-lg border border-[var(--border,#E2D5B8)] bg-white p-2 text-xs leading-relaxed text-stone-900 outline-none focus:border-[var(--gold,#B8893F)]"
        />
      </label>

      <label className="block space-y-1">
        <span className="font-bold text-stone-700">Mặt sau · Đáp án / Giải thích</span>
        <textarea
          rows={2}
          value={back}
          onChange={(e) => setBack(e.target.value)}
          placeholder="Nhập đáp án, năm diễn ra hoặc ý nghĩa lịch sử…"
          className="w-full resize-none rounded-lg border border-[var(--border,#E2D5B8)] bg-white p-2 text-xs leading-relaxed text-stone-900 outline-none focus:border-[var(--gold,#B8893F)]"
        />
      </label>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="font-bold text-stone-700">Lưu vào bộ thẻ</span>
          <button type="button" onClick={() => setCreatingNewDeck((v) => !v)} className="inline-flex items-center gap-1 text-[11px] font-bold text-[#7A1F24] hover:underline cursor-pointer">
            <FolderPlus size={12} /> {creatingNewDeck ? 'Chọn bộ có sẵn' : 'Tạo bộ mới'}
          </button>
        </div>

        {creatingNewDeck ? (
          <input type="text" value={newDeckTitle} onChange={(e) => setNewDeckTitle(e.target.value)} placeholder="Tên bộ thẻ mới…" maxLength={150} className="w-full rounded-lg border border-[var(--gold,#B8893F)] bg-white px-2.5 py-1.5 text-xs text-stone-900 outline-none" />
        ) : decks.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {decks.map((d) => {
              const active = selectedDeckId === d.id;
              return (
                <button key={d.id} type="button" onClick={() => setSelectedDeckId(d.id)} className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${active ? 'border-[#7A1F24] bg-[#7A1F24] text-white' : 'border-[var(--border,#E2D5B8)] bg-white text-stone-700 hover:border-[var(--gold,#B8893F)]'}`}>
                  {active && <Check size={11} />}
                  <span className="max-w-[160px] truncate">{d.title}</span>
                </button>
              );
            })}
          </div>
        ) : (
          <p className="text-[11px] text-stone-500">Sẽ tự tạo bộ <strong>“{DEFAULT_NOTE_DECK_TITLE}”</strong></p>
        )}
      </div>

      {error && <p className="text-[11px] font-semibold text-rose-700">{error}</p>}

      <div className="flex items-center justify-end gap-2 border-t border-[var(--border,#E2D5B8)]/60 pt-2.5">
        <button type="button" onClick={onCancel} className="rounded-lg px-3 py-1.5 text-xs font-semibold text-stone-600 hover:bg-stone-100 cursor-pointer">Huỷ</button>
        <button type="button" disabled={saving || !front.trim() || !back.trim() || (creatingNewDeck && !newDeckTitle.trim())} onClick={() => void handleSave()} className="inline-flex items-center gap-1.5 rounded-lg bg-[#7A1F24] px-3.5 py-1.5 text-xs font-bold text-white hover:brightness-110 disabled:opacity-50 cursor-pointer">
          {saving && <Loader2 size={12} className="animate-spin" />} Lưu thẻ
        </button>
      </div>
    </div>
  );
}

function FlashcardDeckListPanel({
  decks,
  loading,
  newDeckTitle,
  creatingDeck,
  onNewDeckTitleChange,
  onCreateDeck,
  onDeleteDeck,
  onStudyDue,
  onOpenDeck,
}: {
  decks: FlashcardDeck[];
  loading: boolean;
  newDeckTitle: string;
  creatingDeck: boolean;
  onNewDeckTitleChange: (val: string) => void;
  onCreateDeck: (event: React.FormEvent) => void;
  onDeleteDeck: (deckId: string) => void;
  onStudyDue: (deck: FlashcardDeck) => void;
  onOpenDeck: (deck: FlashcardDeck) => void;
}) {
  return (
    <div className="space-y-5">
      <form onSubmit={onCreateDeck} className="flex flex-wrap gap-2">
        <input
          type="text"
          required
          value={newDeckTitle}
          onChange={(e) => onNewDeckTitleChange(e.target.value)}
          placeholder="Tên bộ thẻ mới (VD: Các triều đại phong kiến, Sự kiện 1945–1975…)"
          maxLength={150}
          className="min-w-[220px] flex-1 rounded-xl border border-[var(--border,#E2D5B8)] bg-white px-3.5 py-2 text-xs outline-none focus:border-[var(--gold,#B8893F)]"
        />
        <button
          type="submit"
          disabled={creatingDeck}
          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#7A1F24] to-[#91252B] px-4 py-2 text-xs font-bold text-white shadow-xs hover:brightness-110 disabled:opacity-50 cursor-pointer"
        >
          {creatingDeck ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />}
          Tạo bộ thẻ
        </button>
      </form>

      {loading ? (
        <div className="h-32 animate-pulse rounded-2xl bg-[#EAE0CB]" />
      ) : decks.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border,#E2D5B8)] bg-white/40 p-10 text-center">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[var(--bg-page,#F5EEDC)] text-[var(--gold,#B8893F)]">
            <BookOpen size={26} />
          </div>
          <h3 className="mt-4 font-[family-name:var(--font-heading)] text-lg font-bold text-[var(--text-body,#2D1A10)]">
            Chưa có bộ thẻ ghi nhớ nào
          </h3>
          <p className="mt-1 mx-auto max-w-md text-xs text-[var(--text-muted,#7A6B57)]">
            Tạo bộ thẻ mới ở trên, hoặc bấm <strong>Tạo thẻ</strong> ngay trên ghi chú khi đang đọc bài viết / bài học.
          </p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {decks.map((deck) => (
            <article
              key={deck.id}
              className="flex flex-col justify-between rounded-2xl border border-[var(--border,#E2D5B8)] bg-white p-4 transition hover:border-[var(--gold,#B8893F)]"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-[family-name:var(--font-heading)] text-base font-bold text-[var(--text-body,#2D1A10)]">
                    {deck.title}
                  </h3>
                  <button
                    type="button"
                    onClick={() => onDeleteDeck(deck.id)}
                    aria-label="Xoá bộ thẻ"
                    className="rounded p-1 text-[var(--text-muted,#7A6B57)] hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
                <p className="mt-1 text-xs text-[var(--text-muted,#7A6B57)]">
                  {deck.totalCards} thẻ ·{' '}
                  <span className={deck.dueCards > 0 ? 'font-bold text-[var(--primary,#7A1F24)]' : ''}>
                    {deck.dueCards} cần ôn
                  </span>
                </p>
              </div>

              <div className="mt-4 flex items-center gap-2 border-t border-[var(--border,#E2D5B8)]/50 pt-3">
                <button
                  type="button"
                  onClick={() => onStudyDue(deck)}
                  disabled={deck.dueCards === 0}
                  className="inline-flex items-center gap-1 rounded-xl bg-gradient-to-r from-[#7A1F24] to-[#91252B] px-3.5 py-1.5 text-xs font-bold text-white shadow-xs hover:brightness-110 disabled:opacity-45 cursor-pointer"
                >
                  <Play size={12} /> Ôn ngay ({deck.dueCards})
                </button>
                <button
                  type="button"
                  onClick={() => onOpenDeck(deck)}
                  className="rounded-xl border border-[var(--border,#E2D5B8)] bg-[var(--bg-page,#F5EEDC)]/60 px-3 py-1.5 text-xs font-bold text-[var(--text-body,#2D1A10)] hover:border-[var(--gold,#B8893F)] cursor-pointer"
                >
                  Quản lý thẻ
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

/** Tab "Thẻ ghi nhớ" trên trang /tai-khoan: quản lý bộ thẻ, tạo thẻ và ôn tập SM-2. */
export function FlashcardsSection({ onDueCountChange }: { onDueCountChange?: (due: number) => void }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlAiTopic = searchParams.get(BridgeQueryParam.AI_TOPIC)?.trim() ?? '';
  const urlFromWrongQuiz = searchParams.get(BridgeQueryParam.FROM_WRONG_QUIZ) === '1';

  const [decks, setDecks] = useState<FlashcardDeck[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [newDeckTitle, setNewDeckTitle] = useState('');
  const [creatingDeck, setCreatingDeck] = useState(false);

  const [selectedDeck, setSelectedDeck] = useState<FlashcardDeck | null>(null);
  const [deckCards, setDeckCards] = useState<FlashcardItem[]>([]);
  const [loadingCards, setLoadingCards] = useState(false);

  const [studying, setStudying] = useState<{ deck: FlashcardDeck; all: boolean } | null>(null);
  const [showAiGenerator, setShowAiGenerator] = useState(
    Boolean(urlAiTopic) || urlFromWrongQuiz,
  );
  const aiPreset = {
    ...(urlAiTopic ? { topicHint: urlAiTopic } : {}),
    ...(urlFromWrongQuiz ? { includeWrongQuizzes: true } : {}),
  };

  const closeAiGenerator = () => {
    setShowAiGenerator(false);
    if (urlAiTopic || urlFromWrongQuiz) {
      router.replace(
        `/tai-khoan?${BridgeQueryParam.TAB}=${BridgeAccountTabValue.FLASHCARDS}`,
        { scroll: false },
      );
    }
  };

  const reloadDecks = useCallback(async () => {
    try {
      const list = await FlashcardApiService.listDecks();
      setDecks(list);
      onDueCountChange?.(list.reduce((sum, d) => sum + d.dueCards, 0));
    } catch (err) {
      setError(extractErrorMessage(err, 'Không tải được danh sách bộ thẻ.'));
    }
  }, [onDueCountChange]);

  useEffect(() => {
    let alive = true;
    FlashcardApiService.listDecks()
      .then((list) => {
        if (!alive) return;
        setDecks(list);
        onDueCountChange?.(list.reduce((sum, d) => sum + d.dueCards, 0));
      })
      .catch((err) => {
        if (alive) setError(extractErrorMessage(err, 'Không tải được danh sách bộ thẻ.'));
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [onDueCountChange]);

  const openDeck = async (deck: FlashcardDeck) => {
    setSelectedDeck(deck);
    setLoadingCards(true);
    setError(null);
    try {
      setDeckCards(await FlashcardApiService.listCards(deck.id));
    } catch (err) {
      setError(extractErrorMessage(err, 'Không tải được thẻ trong bộ này.'));
    } finally {
      setLoadingCards(false);
    }
  };

  const handleCreateDeck = async (event: React.FormEvent) => {
    event.preventDefault();
    const title = newDeckTitle.trim();
    if (!title || creatingDeck) return;
    setCreatingDeck(true);
    setError(null);
    try {
      await FlashcardApiService.createDeck({ title });
      setNewDeckTitle('');
      await reloadDecks();
    } catch (err) {
      setError(extractErrorMessage(err, 'Không tạo được bộ thẻ mới.'));
    } finally {
      setCreatingDeck(false);
    }
  };

  const handleDeleteDeck = async (deckId: string) => {
    if (!window.confirm('Xoá bộ thẻ này và toàn bộ thẻ bên trong?')) return;
    try {
      await FlashcardApiService.deleteDeck(deckId);
      if (selectedDeck?.id === deckId) setSelectedDeck(null);
      await reloadDecks();
    } catch (err) {
      setError(extractErrorMessage(err, 'Không xoá được bộ thẻ.'));
    }
  };

  const totalDue = decks.reduce((sum, d) => sum + d.dueCards, 0);

  return (
    <AccountCard
      id="the-ghi-nho"
      icon={Layers}
      eyebrow="Ghi nhớ chủ động (SM-2)"
      title="Thẻ ghi nhớ ôn tập"
      action={
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAiGenerator(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--gold,#B8893F)] bg-[#FFFCF5] px-3 py-1.5 text-xs font-bold text-[var(--primary,#7A1F24)] shadow-2xs hover:bg-[var(--bg-page,#F5EEDC)] cursor-pointer"
          >
            <Sparkles size={13} className="text-[var(--gold,#B8893F)]" />
            Tạo bộ thẻ bằng AI
          </button>
          <span className="rounded-xl border border-[var(--border,#E2D5B8)] bg-[var(--bg-page,#F5EEDC)] px-3 py-1.5 text-xs font-bold text-[var(--primary,#7A1F24)]">
            {totalDue} thẻ cần ôn hôm nay
          </span>
        </div>
      }
    >
      {showAiGenerator && (
        <AiFlashcardGeneratorModal
          initialTopicHint={aiPreset.topicHint}
          initialIncludeWrongQuizzes={aiPreset.includeWrongQuizzes}
          onCreated={reloadDecks}
          onClose={closeAiGenerator}
        />
      )}
      {error && (
        <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
          {error}
        </p>
      )}

      {studying ? (
        <FlashcardStudySession
          deck={studying.deck}
          studyAll={studying.all}
          onExit={() => {
            const current = studying.deck;
            setStudying(null);
            void reloadDecks();
            if (selectedDeck?.id === current.id) void openDeck(current);
          }}
        />
      ) : selectedDeck ? (
        <FlashcardDeckDetail
          deck={selectedDeck}
          cards={deckCards}
          loading={loadingCards}
          onBack={() => setSelectedDeck(null)}
          onStudyDue={() => setStudying({ deck: selectedDeck, all: false })}
          onStudyAll={() => setStudying({ deck: selectedDeck, all: true })}
          onCardsChange={async (next) => {
            setDeckCards(next);
            await reloadDecks();
          }}
          onError={setError}
        />
      ) : (
        <FlashcardDeckListPanel
          decks={decks}
          loading={loading}
          newDeckTitle={newDeckTitle}
          creatingDeck={creatingDeck}
          onNewDeckTitleChange={setNewDeckTitle}
          onCreateDeck={(e) => void handleCreateDeck(e)}
          onDeleteDeck={(id) => void handleDeleteDeck(id)}
          onStudyDue={(deck) => setStudying({ deck, all: false })}
          onOpenDeck={(deck) => void openDeck(deck)}
        />
      )}
    </AccountCard>
  );
}
