'use client';

import React, { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, CheckCircle2, HelpCircle, RotateCcw, X, XCircle } from 'lucide-react';
import { MoveDirection } from '@/features/lessons/components/quiz/QuizQuestionEditors';
import type { QuizBlockData } from '@/features/lessons/types/block-builder.types';
import {
  LessonBlockType,
  QuizQuestionType,
  type QuizQuestion,
} from '@/features/lessons/types/editor.types';
import type { InteractiveBlockItem } from '@/features/lessons/utils/interactive-media.strategy';
import {
  LESSON_QUIZ_DEFAULT_TITLE,
  isLessonAnswerCorrect,
  quizBlockQuestions,
} from '@/features/lessons/utils/lesson-quiz.util';
import {
  prepareQuizSessionForLearner,
  type UserQuizAnswer,
} from '../../strategies/public-curriculum.strategies';
import { QuestionBody } from './HubLessonQuiz';

const ESCAPE_KEY = 'Escape';
const EMPTY_SUBSCRIBE = () => () => {};

export const QUICK_QUIZ_PREVIEW_SCOPE_TOKEN = 'preview';
export const LESSON_QUICK_QUIZ_ACTION_KEY = 'lesson-quick-quiz';
export const LESSON_QUICK_QUIZ_OPEN_EVENT = 'hisgo:lesson-quick-quiz:open';
export const LESSON_QUICK_QUIZ_COUNT_EVENT = 'hisgo:lesson-quick-quiz:count';

export interface LessonQuickQuizStatusDetail {
  scopeKey: string;
  totalQuestions: number;
  checkedBlocksCount: number;
  totalBlocksCount: number;
}

export const QUICK_QUIZ_LABELS = {
  START_CTA: 'Làm ngay',
  RETRY_CTA: 'Làm lại',
  CHECK_CTA: 'Kiểm tra',
  CLOSE_CTA: 'Đóng',
  CLOSE_ARIA: 'Đóng kiểm tra nhanh',
  CORRECT: 'Chính xác',
  INCORRECT: 'Chưa đúng',
  MODAL_SUBTITLE_SUFFIX: 'câu hỏi tự luyện · Không tính điểm',
} as const;

export interface QuizSession {
  questions: QuizQuestion[];
  answers: Record<string, UserQuizAnswer>;
  checked: boolean;
}

export interface QuizAttemptSummary {
  checked: boolean;
  correctCount: number;
  totalCount: number;
}

export interface QuickQuizModalProps {
  isOpen: boolean;
  blocks: readonly QuizBlockData[];
  activeBlockId: string;
  sessionScopeKey: string;
  sessions: Record<string, QuizSession>;
  onSelectBlock: (blockId: string) => void;
  onUpdateAnswer: (blockKey: string, questionId: string, answer: UserQuizAnswer) => void;
  onMoveOrderingItem: (
    blockKey: string,
    question: QuizQuestion,
    fromIdx: number,
    direction: 'UP' | 'DOWN',
  ) => void;
  onCheck: (blockKey: string) => void;
  onReset: (blockKey: string, block: QuizBlockData) => void;
  onClose: () => void;
}

/** Khởi tạo lượt làm mới: xáo lựa chọn / thứ tự / vế ghép. */
export function createQuizSession(block: QuizBlockData): QuizSession {
  const { preparedQuiz, initialAnswers } = prepareQuizSessionForLearner({
    questions: quizBlockQuestions(block),
  });
  return { questions: preparedQuiz.questions, answers: initialAnswers, checked: false };
}

export function moveOrderingItem(
  order: string[],
  fromIdx: number,
  direction: 'UP' | 'DOWN',
): string[] {
  const target = direction === MoveDirection.UP ? fromIdx - 1 : fromIdx + 1;
  if (target < 0 || target >= order.length) return order;
  const next = [...order];
  const [moved] = next.splice(fromIdx, 1);
  next.splice(target, 0, moved);
  return next;
}

export function buildQuizBlockScopeKey(sessionScopeKey: string, blockId: string): string {
  return `${sessionScopeKey}:${blockId}`;
}

export function summarizeQuizSession(
  block: QuizBlockData,
  session?: QuizSession,
): QuizAttemptSummary {
  const totalCount = session ? session.questions.length : quizBlockQuestions(block).length;
  if (!session?.checked) {
    return { checked: false, correctCount: 0, totalCount };
  }
  const correctCount = session.questions.filter((q) =>
    isLessonAnswerCorrect(q, session.answers[q.id]),
  ).length;
  return { checked: true, correctCount, totalCount };
}

export function countQuizQuestions(blocks: readonly QuizBlockData[]): number {
  return blocks.reduce((sum, block) => sum + quizBlockQuestions(block).length, 0);
}

export function extractQuizBlocks(
  blocks: readonly InteractiveBlockItem[],
): QuizBlockData[] {
  return blocks.filter(
    (b): b is QuizBlockData =>
      b.type === LessonBlockType.QUIZ && quizBlockQuestions(b as QuizBlockData).length > 0,
  );
}

export function formatQuickQuizTooltip(
  totalQuestions: number,
  allDone = false,
): string {
  return allDone
    ? `Kiểm tra nhanh (${totalQuestions}) · Đã hoàn thành`
    : `Kiểm tra nhanh (${totalQuestions})`;
}

export function dispatchLessonQuickQuizOpen(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(LESSON_QUICK_QUIZ_OPEN_EVENT));
}

export function dispatchLessonQuickQuizCount(detail: LessonQuickQuizStatusDetail): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<LessonQuickQuizStatusDetail>(LESSON_QUICK_QUIZ_COUNT_EVENT, { detail }),
  );
}

export function useLessonQuickQuizStatus(
  scopeKey: string,
  blocks: readonly QuizBlockData[],
): { totalQuestions: number; allDone: boolean } {
  const totalQuestions = useMemo(() => countQuizQuestions(blocks), [blocks]);
  const [liveStatus, setLiveStatus] = useState<LessonQuickQuizStatusDetail | null>(null);

  useEffect(() => {
    const onCountEvent = (event: Event) => {
      const detail = (event as CustomEvent<LessonQuickQuizStatusDetail>).detail;
      if (!detail || detail.scopeKey !== scopeKey) return;
      setLiveStatus(detail);
    };
    window.addEventListener(LESSON_QUICK_QUIZ_COUNT_EVENT, onCountEvent);
    return () => window.removeEventListener(LESSON_QUICK_QUIZ_COUNT_EVENT, onCountEvent);
  }, [scopeKey]);

  const matchingStatus = liveStatus?.scopeKey === scopeKey ? liveStatus : null;
  const resolvedCount = matchingStatus ? matchingStatus.totalQuestions : totalQuestions;
  const allDone =
    Boolean(matchingStatus) &&
    (matchingStatus?.totalBlocksCount ?? 0) > 0 &&
    matchingStatus?.checkedBlocksCount === matchingStatus?.totalBlocksCount;

  return { totalQuestions: resolvedCount, allDone };
}

function useIsClient(): boolean {
  return useSyncExternalStore(
    EMPTY_SUBSCRIBE,
    () => true,
    () => false,
  );
}

/** Thẻ 1 dòng thu gọn thay cho khối 4 đáp án bung dài trong bài đọc. */
export function LessonQuizCompactCard({
  block,
  attempt,
  onOpen,
}: {
  block: QuizBlockData;
  attempt: QuizAttemptSummary;
  onOpen: () => void;
}) {
  const questionCount = attempt.totalCount;
  if (questionCount === 0) return null;

  const isPerfect = attempt.checked && attempt.correctCount === questionCount;
  const title = block.title || LESSON_QUIZ_DEFAULT_TITLE;

  return (
    <div className="not-prose my-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200/90 bg-amber-50/70 px-4 py-3 font-sans transition-colors hover:border-amber-300 hover:bg-amber-50">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-amber-100 text-amber-800">
          <HelpCircle size={16} aria-hidden="true" />
        </span>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="truncate text-sm font-bold text-stone-900">
            {title} · {questionCount} câu hỏi
          </span>
          {attempt.checked && (
            <span
              className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                isPerfect
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-amber-100 text-amber-900'
              }`}
            >
              <CheckCircle2 size={12} aria-hidden="true" />
              Đúng {attempt.correctCount}/{questionCount}
            </span>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={onOpen}
        className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg bg-amber-700 px-3.5 py-1.5 text-xs font-semibold text-white shadow-2xs transition hover:bg-amber-800 active:scale-[0.98]"
      >
        <span>{attempt.checked ? 'Xem lại' : QUICK_QUIZ_LABELS.START_CTA}</span>
        <ArrowRight size={13} aria-hidden="true" />
      </button>
    </div>
  );
}

function QuizBlockTabs({
  blocks,
  activeBlockId,
  sessionScopeKey,
  sessions,
  onSelectBlock,
}: {
  blocks: readonly QuizBlockData[];
  activeBlockId: string;
  sessionScopeKey: string;
  sessions: Record<string, QuizSession>;
  onSelectBlock: (blockId: string) => void;
}) {
  if (blocks.length <= 1) return null;

  return (
    <div className="flex flex-wrap gap-2 border-b border-stone-200 bg-stone-50/70 px-5 py-2.5">
      {blocks.map((block, idx) => {
        const key = buildQuizBlockScopeKey(sessionScopeKey, block.id);
        const summary = summarizeQuizSession(block, sessions[key]);
        const isActive = block.id === activeBlockId;
        const label = block.title || `${LESSON_QUIZ_DEFAULT_TITLE} ${idx + 1}`;
        return (
          <button
            key={block.id}
            type="button"
            onClick={() => onSelectBlock(block.id)}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition ${
              isActive
                ? 'border-amber-700 bg-amber-700 text-white'
                : 'border-stone-200 bg-white text-stone-700 hover:border-amber-300 hover:bg-amber-50'
            }`}
          >
            <span>
              {idx + 1}. {label} ({summary.totalCount})
            </span>
            {summary.checked && (
              <CheckCircle2
                size={12}
                className={isActive ? 'text-amber-100' : 'text-emerald-600'}
                aria-hidden="true"
              />
            )}
          </button>
        );
      })}
    </div>
  );
}

function QuizQuestionList({
  questions,
  answers,
  checked,
  results,
  onSetAnswer,
  onMoveOrdering,
}: {
  questions: QuizQuestion[];
  answers: Record<string, UserQuizAnswer>;
  checked: boolean;
  results: boolean[];
  onSetAnswer: (questionId: string, answer: UserQuizAnswer) => void;
  onMoveOrdering: (question: QuizQuestion, fromIdx: number, direction: 'UP' | 'DOWN') => void;
}) {
  return (
    <div className="space-y-4">
      {questions.map((question, index) => (
        <div key={question.id} className="rounded-xl border border-stone-200 bg-white p-4">
          <div className="mb-2 flex items-start justify-between gap-3">
            <p className="m-0 text-sm font-semibold text-stone-900">
              {index + 1}. {question.prompt}
            </p>
            {checked && (
              <span
                className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                  results[index]
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-rose-100 text-rose-800'
                }`}
              >
                {results[index] ? (
                  <CheckCircle2 size={12} aria-hidden="true" />
                ) : (
                  <XCircle size={12} aria-hidden="true" />
                )}
                {results[index] ? QUICK_QUIZ_LABELS.CORRECT : QUICK_QUIZ_LABELS.INCORRECT}
              </span>
            )}
          </div>
          <QuestionBody
            question={question}
            answer={answers[question.id]}
            submitted={checked}
            setAnswer={onSetAnswer}
            moveOrderingItem={(_qId, fromIdx, dir) => onMoveOrdering(question, fromIdx, dir)}
          />
          {checked && question.explanation && (
            <p className="mb-0 mt-3 rounded-lg border border-slate-200 border-l-4 border-l-amber-500 bg-amber-50/40 p-3 text-xs leading-relaxed text-stone-700">
              {question.explanation}
            </p>
          )}
        </div>
      ))}
    </div>
  );
}

/** Modal làm bài kiểm tra nhanh gọn gàng, hỗ trợ phím Esc và nút X. */
export function LessonQuickQuizModal({
  isOpen,
  blocks,
  activeBlockId,
  sessionScopeKey,
  sessions,
  onSelectBlock,
  onUpdateAnswer,
  onMoveOrderingItem,
  onCheck,
  onReset,
  onClose,
}: QuickQuizModalProps) {
  const isClient = useIsClient();

  const activeBlock = useMemo(
    () => blocks.find((b) => b.id === activeBlockId) ?? blocks[0] ?? null,
    [blocks, activeBlockId],
  );
  const blockKey = activeBlock
    ? buildQuizBlockScopeKey(sessionScopeKey, activeBlock.id)
    : '';
  const activeSession = useMemo(
    () =>
      activeBlock
        ? (sessions[blockKey] ?? createQuizSession(activeBlock))
        : null,
    [activeBlock, blockKey, sessions],
  );

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === ESCAPE_KEY) onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isClient || !isOpen || !activeBlock || !activeSession) return null;

  const { questions, answers, checked } = activeSession;
  const results = questions.map((q) => isLessonAnswerCorrect(q, answers[q.id]));
  const correctCount = results.filter(Boolean).length;
  const modalTitle = activeBlock.title || LESSON_QUIZ_DEFAULT_TITLE;

  const handleSetAnswer = (questionId: string, answer: UserQuizAnswer) => {
    if (checked) return;
    onUpdateAnswer(blockKey, questionId, answer);
  };

  const handleMoveOrdering = (
    question: QuizQuestion,
    fromIdx: number,
    direction: 'UP' | 'DOWN',
  ) => {
    if (checked || question.type !== QuizQuestionType.ORDERING) return;
    onMoveOrderingItem(blockKey, question, fromIdx, direction);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-stone-950/55 p-4 font-sans backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={modalTitle}
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-stone-200 bg-[#FAF8F4] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-stone-200 bg-white px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-amber-100 text-amber-800">
              <HelpCircle size={18} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="m-0 truncate text-base font-bold text-stone-900">
                {modalTitle}
              </h2>
              <p className="m-0 text-xs text-stone-500">
                {questions.length} {QUICK_QUIZ_LABELS.MODAL_SUBTITLE_SUFFIX}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={QUICK_QUIZ_LABELS.CLOSE_ARIA}
            className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg text-stone-500 transition hover:bg-stone-100 hover:text-stone-900"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <QuizBlockTabs
          blocks={blocks}
          activeBlockId={activeBlock.id}
          sessionScopeKey={sessionScopeKey}
          sessions={sessions}
          onSelectBlock={onSelectBlock}
        />

        <div className="flex-1 overflow-y-auto p-5">
          <QuizQuestionList
            questions={questions}
            answers={answers}
            checked={checked}
            results={results}
            onSetAnswer={handleSetAnswer}
            onMoveOrdering={handleMoveOrdering}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 bg-white px-5 py-3.5">
          <div className="text-xs font-bold text-stone-700">
            {checked && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-amber-900">
                <CheckCircle2 size={13} className="text-emerald-600" aria-hidden="true" />
                Đúng {correctCount}/{questions.length}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-lg border border-stone-200 bg-white px-3.5 py-2 text-xs font-semibold text-stone-600 transition hover:bg-stone-50"
            >
              {QUICK_QUIZ_LABELS.CLOSE_CTA}
            </button>
            {checked ? (
              <button
                type="button"
                onClick={() => onReset(blockKey, activeBlock)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-900 transition hover:bg-amber-100"
              >
                <RotateCcw size={13} aria-hidden="true" />
                {QUICK_QUIZ_LABELS.RETRY_CTA}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onCheck(blockKey)}
                className="cursor-pointer rounded-lg bg-amber-700 px-4 py-2 text-xs font-semibold text-white shadow-2xs transition hover:bg-amber-800"
              >
                {QUICK_QUIZ_LABELS.CHECK_CTA}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
