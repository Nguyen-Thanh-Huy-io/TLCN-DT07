'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Check,
  FolderPlus,
  Loader2,
  Sparkles,
} from 'lucide-react';
import {
  LEARNING_SIDEBAR_ALL_ID,
  LearningSplitWorkspace,
  type LearningSidebarItem,
} from '@/components/hisgo/LearningSplitWorkspace';
import { extractErrorMessage } from '@/services/api';
import { appToast } from '@/components/common/AppToastHost';
import {
  FLASHCARD_DECK_ID_PARAM,
  LEARNING_ROUTES,
  flashcardDeckRoute,
} from '@/constants/routes';
import { BridgeQueryParam } from '@/services/navigation/ecosystem-bridge.facade';
import {
  DEFAULT_NOTE_DECK_TITLE,
  MIXED_STUDY_DECK_ID,
  MIXED_STUDY_DECK_TITLE,
} from '../constants/flashcard.constants';
import {
  FlashcardApiService,
  type FlashcardDeck,
  type FlashcardItem,
} from '../services/flashcard.service';
import { AiFlashcardGeneratorModal } from './AiFlashcardGeneratorModal';
import { FlashcardDeckDetail } from './FlashcardDeckDetail';
import { FlashcardDeckListPanel } from './FlashcardDeckListPanel';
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

function buildFlashcardSidebarItems(
  decks: FlashcardDeck[],
  totalCards: number,
): LearningSidebarItem[] {
  return [
    {
      id: LEARNING_SIDEBAR_ALL_ID,
      indexLabel: '00',
      title: 'Tổng quan tất cả bộ thẻ',
      subtitle: `${decks.length} bộ · ${totalCards} thẻ`,
    },
    ...decks.map((d, idx) => {
      const mastered = d.masteredCards ?? 0;
      const dueReview = d.dueReviewCards ?? 0;
      const pct = d.totalCards > 0 ? Math.round((mastered / d.totalCards) * 100) : 0;
      return {
        id: d.id,
        indexLabel: String(idx + 1).padStart(2, '0'),
        title: d.title,
        subtitle: `${mastered}/${d.totalCards} đã thuộc · ${pct}%`,
        badge: dueReview > 0 ? `${dueReview} ôn` : undefined,
      };
    }),
  ];
}

function buildFlashcardHeroBanner(
  totalDueReview: number,
  totalNewCards: number,
  onStart: () => void,
) {
  if (totalDueReview + totalNewCards <= 0) return null;
  const hasDue = totalDueReview > 0;
  return {
    title: hasDue
      ? `Ôn tập hôm nay (${totalDueReview} thẻ đến hạn)`
      : `Học thẻ mới hôm nay (${Math.min(10, totalNewCards)} thẻ)`,
    description:
      'Hệ thống tự động gom thẻ đến hạn ôn SM-2 và thẻ mới trong ngày, lặp lại thẻ hay quên ngay trong phiên.',
    ctaLabel: hasDue ? 'Bắt đầu ôn ngay' : 'Học thẻ mới',
    onCtaClick: onStart,
  };
}

/** Không gian "Thẻ ghi nhớ SM-2": quản lý bộ thẻ, tạo thẻ và ôn tập lặp lại ngắt quãng. */
export function FlashcardsSection({ onDueCountChange }: { onDueCountChange?: (due: number) => void }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlAiTopic = searchParams.get(BridgeQueryParam.AI_TOPIC)?.trim() ?? '';
  const urlFromWrongQuiz = searchParams.get(BridgeQueryParam.FROM_WRONG_QUIZ) === '1';
  const urlDeckId = searchParams.get(FLASHCARD_DECK_ID_PARAM)?.trim() ?? '';

  const [decks, setDecks] = useState<FlashcardDeck[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [newDeckTitle, setNewDeckTitle] = useState('');
  const [creatingDeck, setCreatingDeck] = useState(false);

  const [selectedDeck, setSelectedDeck] = useState<FlashcardDeck | null>(null);
  const [deckCards, setDeckCards] = useState<FlashcardItem[]>([]);
  const [loadingCards, setLoadingCards] = useState(false);
  const loadedDeckIdRef = useRef<string | null>(null);

  const [startingMixedStudy, setStartingMixedStudy] = useState(false);
  const [studying, setStudying] = useState<{
    deck: FlashcardDeck;
    deckTitle?: string;
    cards?: FlashcardItem[];
    studyDecks?: FlashcardDeck[];
    maxNewCards?: number;
    hasMoreMixedDue?: boolean;
    remainingMixedCount?: number;
    sessionKey?: number;
    all: boolean;
  } | null>(null);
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
      router.replace(flashcardDeckRoute(selectedDeck?.id), { scroll: false });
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

  const loadDeckCards = useCallback(async (deck: FlashcardDeck) => {
    loadedDeckIdRef.current = deck.id;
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
  }, []);

  const openDeck = useCallback(
    (deck: FlashcardDeck) => {
      void loadDeckCards(deck);
      if (urlDeckId !== deck.id) {
        router.replace(flashcardDeckRoute(deck.id), { scroll: false });
      }
    },
    [loadDeckCards, router, urlDeckId],
  );

  const closeDeck = useCallback(() => {
    loadedDeckIdRef.current = null;
    setSelectedDeck(null);
    if (urlDeckId) {
      router.replace(LEARNING_ROUTES.FLASHCARDS, { scroll: false });
    }
  }, [router, urlDeckId]);

  useEffect(() => {
    if (!urlDeckId) {
      if (loadedDeckIdRef.current !== null) {
        loadedDeckIdRef.current = null;
        queueMicrotask(() => setSelectedDeck(null));
      }
      return;
    }
    if (loading) return;
    const matched = decks.find((d) => d.id === urlDeckId);
    if (!matched) {
      loadedDeckIdRef.current = null;
      queueMicrotask(() => setSelectedDeck(null));
      router.replace(LEARNING_ROUTES.FLASHCARDS, { scroll: false });
      return;
    }
    if (loadedDeckIdRef.current !== matched.id) {
      queueMicrotask(() => void loadDeckCards(matched));
    }
  }, [decks, loadDeckCards, loading, router, urlDeckId]);

  const handleCreateDeck = async (event: React.FormEvent) => {
    event.preventDefault();
    const title = newDeckTitle.trim();
    if (!title || creatingDeck) return;
    setCreatingDeck(true);
    setError(null);
    try {
      await FlashcardApiService.createDeck({ title });
      setNewDeckTitle('');
      appToast.success('Tạo bộ thẻ thành công', `Bộ thẻ "${title}" đã sẵn sàng để thêm thẻ ghi nhớ.`);
      await reloadDecks();
    } catch (err) {
      setError(extractErrorMessage(err, 'Không tạo được bộ thẻ mới.'));
    } finally {
      setCreatingDeck(false);
    }
  };

  const handleDeleteDeck = async (deckId: string) => {
    try {
      await FlashcardApiService.deleteDeck(deckId);
      if (selectedDeck?.id === deckId) closeDeck();
      await reloadDecks();
    } catch (err) {
      setError(extractErrorMessage(err, 'Không xoá được bộ thẻ.'));
    }
  };

  const handleStartMixedStudy = useCallback(async () => {
    if (startingMixedStudy) return;
    setStartingMixedStudy(true);
    setError(null);
    try {
      const res = await FlashcardApiService.getAllDueCards();
      if (res.cards.length === 0) {
        appToast.info('Không có thẻ đến hạn', 'Hôm nay bạn không có thẻ nào cần ôn tổng hợp.');
        setStudying(null);
        await reloadDecks();
        return;
      }
      const nowIso = new Date().toISOString();
      setStudying((prev) => ({
        deck: {
          id: MIXED_STUDY_DECK_ID,
          title: MIXED_STUDY_DECK_TITLE,
          description: null,
          totalCards: res.totalDueCount,
          dueCards: res.totalDueCount,
          createdAt: nowIso,
          updatedAt: nowIso,
        },
        deckTitle: MIXED_STUDY_DECK_TITLE,
        cards: res.cards,
        hasMoreMixedDue: res.hasMore,
        remainingMixedCount: Math.max(0, res.totalDueCount - res.cards.length),
        sessionKey: (prev?.sessionKey ?? 0) + 1,
        all: false,
      }));
    } catch (err) {
      setError(extractErrorMessage(err, 'Không tải được danh sách thẻ ôn tổng hợp.'));
    } finally {
      setStartingMixedStudy(false);
    }
  }, [reloadDecks, startingMixedStudy]);

  const handleStudyAllDue = (maxNewCards: number) => {
    const dueDecks = decks.filter((d) => d.dueCards > 0);
    if (dueDecks.length === 0) return;
    if (dueDecks.length === 1) {
      setStudying({ deck: dueDecks[0], maxNewCards, all: false });
      return;
    }
    const totalDue = dueDecks.reduce((sum, d) => sum + d.dueCards, 0);
    const totalCards = dueDecks.reduce((sum, d) => sum + d.totalCards, 0);
    setStudying({
      deck: {
        ...dueDecks[0],
        id: 'all-due-today',
        title: `Ôn tập hôm nay (${dueDecks.length} bộ thẻ)`,
        totalCards,
        dueCards: totalDue,
      },
      studyDecks: dueDecks,
      maxNewCards,
      all: false,
    });
  };

  const totalCards = decks.reduce((s, d) => s + d.totalCards, 0);
  const totalMastered = decks.reduce((s, d) => s + (d.masteredCards ?? 0), 0);
  const totalDueReview = decks.reduce((s, d) => s + (d.dueReviewCards ?? 0), 0);
  const totalNewCards = decks.reduce((s, d) => s + (d.newCards ?? 0), 0);

  const flashcardSidebarItems = buildFlashcardSidebarItems(decks, totalCards);

  const handleSelectSidebarDeck = (id: string) => {
    if (id === LEARNING_SIDEBAR_ALL_ID) return;
    const picked = decks.find((d) => d.id === id);
    if (picked) void openDeck(picked);
  };

  return (
    <div id="the-ghi-nho" className="space-y-5">
      {showAiGenerator && (
        <AiFlashcardGeneratorModal
          initialTopicHint={aiPreset.topicHint}
          initialIncludeWrongQuizzes={aiPreset.includeWrongQuizzes}
          onCreated={reloadDecks}
          onClose={closeAiGenerator}
        />
      )}
      {error && (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
          {error}
        </p>
      )}

      {studying ? (
        <div className="rounded-2xl border border-[var(--border,#E2D5B8)] bg-[var(--bg-surface,#FAF6EA)] p-5 sm:p-6 shadow-xs">
          <FlashcardStudySession
            key={studying.sessionKey ?? `${studying.deck.id}-${studying.all ? 'all' : 'due'}`}
            deck={studying.deck}
            deckTitle={studying.deckTitle}
            cards={studying.cards}
            studyDecks={studying.studyDecks}
            maxNewCards={studying.maxNewCards}
            studyAll={studying.all}
            hasMoreMixedDue={studying.hasMoreMixedDue}
            remainingMixedCount={studying.remainingMixedCount}
            continuingMixedStudy={startingMixedStudy}
            onContinueMixedStudy={
              studying.cards ? () => void handleStartMixedStudy() : undefined
            }
            onSessionComplete={() => {
              void reloadDecks();
            }}
            onExit={() => {
              const current = studying.deck;
              setStudying(null);
              void reloadDecks();
              if (selectedDeck?.id === current.id) void openDeck(current);
            }}
          />
        </div>
      ) : selectedDeck ? (
        <div className="rounded-2xl border border-[var(--border,#E2D5B8)] bg-[var(--bg-surface,#FAF6EA)] p-5 sm:p-6 shadow-xs">
          <FlashcardDeckDetail
            deck={selectedDeck}
            cards={deckCards}
            loading={loadingCards}
            onBack={closeDeck}
            onStudyDue={() => setStudying({ deck: selectedDeck, all: false })}
            onStudyAll={() => setStudying({ deck: selectedDeck, all: true })}
            onCardsChange={async (next) => {
              setDeckCards(next);
              await reloadDecks();
            }}
            onError={setError}
          />
        </div>
      ) : (
        <LearningSplitWorkspace
          sidebarEyebrow="Thẻ ghi nhớ SM-2"
          sidebarTitle="Chọn bộ thẻ"
          sidebarSubtitle={`${decks.length} bộ thẻ · ${totalCards} thẻ`}
          sidebarItems={flashcardSidebarItems}
          activeSidebarId="all"
          onSelectSidebar={handleSelectSidebarDeck}
          sidebarFooter={
            <button
              type="button"
              onClick={() => setShowAiGenerator(true)}
              className="inline-flex min-h-[40px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#7A1F24] px-3 py-2 text-xs font-bold text-[#FFF8EC] transition hover:bg-[#61171B]"
            >
              <Sparkles size={13} />
              <span>Sinh bộ thẻ bằng AI</span>
            </button>
          }
          stageEyebrow="LỊCH ÔN TẬP NGẮT QUÃNG SM-2"
          kpiStats={[
            { value: `${totalMastered}/${totalCards}`, label: 'thẻ thuộc' },
            { value: `${totalDueReview}`, label: 'cần ôn' },
            { value: `${totalNewCards}`, label: 'thẻ mới' },
          ]}
          heroBanner={buildFlashcardHeroBanner(totalDueReview, totalNewCards, () =>
            handleStudyAllDue(10),
          )}
        >
          <FlashcardDeckListPanel
            decks={decks}
            loading={loading}
            newDeckTitle={newDeckTitle}
            creatingDeck={creatingDeck}
            onNewDeckTitleChange={setNewDeckTitle}
            onCreateDeck={(e) => void handleCreateDeck(e)}
            onOpenAiGenerator={() => setShowAiGenerator(true)}
            onDeleteDeck={(id) => void handleDeleteDeck(id)}
            onStudyAllDue={handleStudyAllDue}
            onStartMixedStudy={() => void handleStartMixedStudy()}
            startingMixedStudy={startingMixedStudy}
            onStudyDue={(deck) => setStudying({ deck, all: false })}
            onStudyAll={(deck) => setStudying({ deck, all: true })}
            onOpenDeck={(deck) => void openDeck(deck)}
          />
        </LearningSplitWorkspace>
      )}
    </div>
  );
}
