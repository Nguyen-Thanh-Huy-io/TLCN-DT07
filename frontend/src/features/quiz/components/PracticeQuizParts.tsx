'use client';

import React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Filter,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Flag,
} from 'lucide-react';
import { formatExamTime } from '../utils/practice-quiz.helper';
import {
  QUIZ_QUESTION_TYPE_META,
  QuizQuestionType,
  type QuizQuestion,
} from '@/features/lessons/types/editor.types';
import { QuestionBody } from '@/features/public-curriculum/components/hub/HubLessonQuiz';
import type { UserQuizAnswer } from '@/features/public-curriculum/strategies/public-curriculum.strategies';
import { sanitizeRichHtml } from '@/utils/common';

export const EXAM_QUESTIONS_PER_PAGE = 5;

export {
  QuizAttemptStatus,
  resolveQuizAttemptInfo,
  QuizGridSkeleton,
  QuizSelectorGrid,
  QuizBriefingCard,
} from './PracticeQuizCatalogParts';

export {
  ExamReturnBanner,
  PracticeExamSidebar,
  PracticeExamDialog,
  type CurriculumReturnContext,
} from './PracticeExamSidebarParts';

interface ExamMobileBarProps {
  timeLeft: number;
  answeredCount: number;
  totalQuestions: number;
  submitted: boolean;
  submitting: boolean;
  onSubmit: () => void;
  scorePercent: number;
  correctCount: number;
  wrongCount: number;
  showWrongOnly: boolean;
  onToggleWrongOnly: () => void;
  /** Chỉ hiện nút quay lại khi đi từ Chặng học / Chuyên đề sang làm bài. */
  returnHref?: string | null;
  returnLabel?: string;
  passed?: boolean;
}

/** Thanh dính đáy màn hình điện thoại: khung bên phải của desktop nằm cuối trang nên không thấy giờ. */
export function ExamMobileBar({
  timeLeft,
  answeredCount,
  totalQuestions,
  submitted,
  submitting,
  onSubmit,
  scorePercent,
  correctCount,
  wrongCount,
  showWrongOnly,
  onToggleWrongOnly,
  returnHref,
  returnLabel,
  passed,
}: ExamMobileBarProps) {
  return (
    <div
      data-exam-mobile-bar="true"
      data-exam-active={!submitted ? 'true' : undefined}
      className="lg:hidden fixed inset-x-0 bottom-0 z-40 bg-white/95 backdrop-blur border-t border-stone-200 px-4 py-3 flex items-center gap-3 shadow-[0_-4px_12px_rgba(0,0,0,0.06)]"
    >
      {submitted ? (
        <>
          <div className="flex-1 text-sm">
            <strong className="text-stone-900">{scorePercent}%</strong>
            <span className="text-stone-500"> · {correctCount}/{totalQuestions} câu đúng</span>
          </div>
          {wrongCount > 0 && (
            <button
              type="button"
              onClick={onToggleWrongOnly}
              aria-pressed={showWrongOnly}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-200 bg-rose-50 text-rose-800 text-xs font-bold cursor-pointer"
            >
              <Filter size={13} /> {showWrongOnly ? 'Xem tất cả' : `${wrongCount} câu sai`}
            </button>
          )}
          {returnHref && returnLabel && (
            <Link
              href={returnHref}
              className={`inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold text-white ${
                passed ? 'bg-emerald-700' : 'bg-[#7A1F24]'
              }`}
            >
              <span>{returnLabel}</span>
              <ArrowRight size={13} />
            </Link>
          )}
        </>
      ) : (
        <>
          <div className="flex-1">
            <div className="font-mono text-lg font-bold text-stone-900 leading-none">{formatExamTime(timeLeft)}</div>
            <div className="text-[11px] text-stone-500 mt-0.5">
              {answeredCount}/{totalQuestions} câu đã làm
            </div>
          </div>
          <button
            type="button"
            onClick={onSubmit}
            disabled={submitting}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#8B261E] text-white text-sm font-bold cursor-pointer disabled:opacity-50"
          >
            {submitting ? <Loader2 size={15} className="animate-spin" /> : <ShieldCheck size={15} />}{' '}
            {submitting ? 'Đang nộp…' : 'Nộp bài'}
          </button>
        </>
      )}
    </div>
  );
}

interface PracticeQuestionCardProps {
  question: QuizQuestion;
  /** Mục lục câu hỏi cuộn tới phần tử có id này. */
  domId: string;
  index: number;
  startNumber?: number;
  answer: UserQuizAnswer | undefined;
  submitted: boolean;
  /** Kết quả đúng/sai do server chấm; chưa nộp bài thì undefined. */
  isCorrect: boolean | undefined;
  flagged?: boolean;
  onToggleFlag?: (questionId: string) => void;
  setAnswer: (questionId: string, answer: UserQuizAnswer) => void;
  moveOrderingItem: (questionId: string, fromIdx: number, direction: 'UP' | 'DOWN') => void;
}

export function PracticeQuestionCard({
  question,
  domId,
  index,
  startNumber,
  answer,
  submitted,
  isCorrect,
  flagged = false,
  onToggleFlag,
  setAnswer,
  moveOrderingItem,
}: PracticeQuestionCardProps) {
  const isPassage = question.type === QuizQuestionType.PASSAGE_GROUP;
  const displayNumber = startNumber ?? index + 1;
  const cardBorderClass =
    flagged && !submitted
      ? 'border-amber-300/90 bg-amber-50/20 hover:border-amber-400'
      : 'border-stone-200/80 bg-stone-50/40 hover:border-stone-300';

  return (
    <div id={domId} className={`p-5 rounded-xl border transition-colors ${cardBorderClass}`}>
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex items-center gap-2">
          {isPassage ? (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-900">
              <BookOpen size={14} className="shrink-0 text-amber-700" />
              <span>Đọc hiểu tư liệu chung</span>
            </span>
          ) : (
            <>
              <span className="w-7 h-7 rounded-lg bg-[#8B261E] text-white flex items-center justify-center text-xs font-bold">
                {displayNumber}
              </span>
              <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
                {QUIZ_QUESTION_TYPE_META[question.type]?.label ?? question.type}
              </span>
            </>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {!submitted && onToggleFlag && (
            <button
              type="button"
              onClick={() => onToggleFlag(question.id)}
              aria-pressed={flagged}
              aria-label={flagged ? 'Bỏ ghim câu hỏi' : 'Ghim câu hỏi để xem lại'}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-bold transition-colors cursor-pointer ${
                flagged
                  ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
                  : 'border-stone-200 bg-white text-stone-500 hover:border-amber-300 hover:text-amber-700'
              }`}
            >
              <Flag size={13} className={flagged ? 'fill-current' : undefined} />
              <span>{flagged ? 'Đã ghim' : 'Ghim'}</span>
            </button>
          )}
          {submitted && flagged && (
            <span className="inline-flex items-center gap-1 rounded border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800">
              <Flag size={11} className="fill-current" />
              Đã ghim
            </span>
          )}
          {submitted && isCorrect !== undefined && (
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-xs font-bold ${
                isCorrect ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
              }`}
            >
              {isCorrect ? <CheckCircle2 size={13} /> : <XCircle size={13} />}
              {isCorrect ? 'Chính xác' : 'Chưa đúng'}
            </span>
          )}
        </div>
      </div>

      <div
        className="text-sm md:text-base font-medium text-stone-900 leading-snug [&_p]:m-0"
        dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(question.prompt) }}
      />

      <QuestionBody
        question={question}
        answer={answer}
        submitted={submitted}
        startNumber={startNumber}
        setAnswer={setAnswer}
        moveOrderingItem={moveOrderingItem}
      />

      {submitted && question.explanation && (
        <p className="mt-4 rounded-lg bg-amber-50/70 border border-amber-200/70 p-3 text-xs sm:text-sm text-stone-700">
          {question.explanation}
        </p>
      )}
    </div>
  );
}

interface ExamPaginationBarProps {
  currentPage: number;
  totalPages: number;
  startItem: number;
  endItem: number;
  totalItems: number;
  onPageChange: (page: number) => void;
}

export function ExamPaginationBar({
  currentPage,
  totalPages,
  startItem,
  endItem,
  totalItems,
  onPageChange,
}: ExamPaginationBarProps) {
  if (totalPages <= 1) return null;

  return (
    <nav
      aria-label="Phân trang câu hỏi bài thi"
      className="flex items-center justify-between gap-2 rounded-xl border border-stone-200 bg-stone-50/80 px-3 py-2.5"
    >
      <button
        type="button"
        disabled={currentPage <= 1}
        onClick={() => onPageChange(currentPage - 1)}
        className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-bold text-stone-700 transition hover:border-[#8B261E]/40 hover:text-[#8B261E] cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
      >
        <ChevronLeft size={14} />
        <span>Trang trước</span>
      </button>

      <div className="text-center text-xs text-stone-600 tabular-nums">
        <strong className="font-bold text-stone-900">
          Trang {currentPage} / {totalPages}
        </strong>
        <span className="hidden sm:inline text-stone-400">
          {' '}· Câu {startItem}–{endItem}/{totalItems}
        </span>
      </div>

      <button
        type="button"
        disabled={currentPage >= totalPages}
        onClick={() => onPageChange(currentPage + 1)}
        className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-bold text-stone-700 transition hover:border-[#8B261E]/40 hover:text-[#8B261E] cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
      >
        <span>Trang sau</span>
        <ChevronRight size={14} />
      </button>
    </nav>
  );
}
