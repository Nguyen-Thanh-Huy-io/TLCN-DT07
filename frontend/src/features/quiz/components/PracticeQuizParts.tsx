'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Search,
  X,
  ArrowRight,
  HelpCircle,
  Clock,
  SearchX,
  Trophy,
  ShieldCheck,
  Play,
  User,
  Info,
  CheckCircle2,
  XCircle,
  Filter,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Flag,
  BarChart3,
  RotateCcw,
} from 'lucide-react';
import { ALL_TOPICS_ID, QuizTopicOption, formatExamTime, topicLabelOf } from '../utils/practice-quiz.helper';
import { TopicFilterDropdown } from './TopicFilterDropdown';
import type { PracticeQuizItem } from '@/services/entities/quiz.service';
import { QUIZ_QUESTION_TYPE_META, type QuizQuestion } from '@/features/lessons/types/editor.types';
import { QuestionBody } from '@/features/public-curriculum/components/hub/HubLessonQuiz';
import type { UserQuizAnswer } from '@/features/public-curriculum/strategies/public-curriculum.strategies';
import type { ExamDialog } from '../facades/usePracticeExam';
import { KeyboardKey } from '@/constants/enums';
import { sanitizeRichHtml } from '@/utils/common';

// --- QuizFilterBar ---
interface QuizFilterBarProps {
  query: string;
  onQueryChange: (query: string) => void;
  selectedTopicId: string;
  onSelectTopic: (topicId: string) => void;
  topics: QuizTopicOption[];
  totalCount: number;
  filteredCount: number;
  disabled: boolean;
}

export function QuizFilterBar({
  query,
  onQueryChange,
  selectedTopicId,
  onSelectTopic,
  topics,
  totalCount,
  filteredCount,
  disabled,
}: QuizFilterBarProps) {
  const quickTopics = topics.filter((t) => t.depth === 0).slice(0, 8);

  return (
    <div className="space-y-3 mb-6">
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400 pointer-events-none" />
          <input
            type="search"
            value={query}
            disabled={disabled}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Tìm đề theo tên hoặc chủ đề..."
            aria-label="Tìm kiếm đề luyện tập"
            className="w-full pl-10 pr-9 py-2.5 bg-white text-stone-900 placeholder-stone-400 text-sm rounded-xl border border-[var(--border,#E2D5B8)] focus:border-[#8B261E] focus:ring-2 focus:ring-[#8B261E]/20 outline-none disabled:opacity-60 shadow-2xs"
          />
          {query && (
            <button
              type="button"
              onClick={() => onQueryChange('')}
              aria-label="Xóa từ khóa tìm kiếm"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 p-1 cursor-pointer"
            >
              <X size={14} />
            </button>
          )}
        </div>

        <TopicFilterDropdown
          selectedTopicId={selectedTopicId}
          onSelectTopic={onSelectTopic}
          topics={topics}
          totalCount={totalCount}
          disabled={disabled}
        />
      </div>

      {!disabled && filteredCount !== totalCount && (
        <p className="sm:hidden text-xs text-stone-500">
          Đang hiện {filteredCount}/{totalCount} đề
        </p>
      )}

      {/* Chip lọc nhanh theo chủ đề gốc */}
      {!disabled && quickTopics.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onSelectTopic(ALL_TOPICS_ID)}
            className={`rounded-full px-3 py-1 text-xs font-bold transition cursor-pointer ${
              selectedTopicId === ALL_TOPICS_ID
                ? 'bg-[#7A1F24] text-white shadow-2xs'
                : 'border border-[var(--border,#E2D5B8)] bg-white text-stone-700 hover:border-[#B8893F]'
            }`}
          >
            Tất cả ({totalCount})
          </button>
          {quickTopics.map((topic) => {
            const active = selectedTopicId === topic.id;
            return (
              <button
                key={topic.id}
                type="button"
                onClick={() => onSelectTopic(topic.id)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                  active
                    ? 'bg-[#7A1F24] text-white shadow-2xs'
                    : 'border border-[var(--border,#E2D5B8)] bg-white text-stone-700 hover:border-[#B8893F]'
                }`}
              >
                {topic.name}{' '}
                <span className={active ? 'text-[#F3DEAB]' : 'text-stone-400'}>
                  ({topic.count})
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

// --- QuizSelectorGrid ---
const SKELETON_CARD_COUNT = 6;
export const PRACTICE_QUIZZES_PER_PAGE = 9;
export const EXAM_QUESTIONS_PER_PAGE = 5;
const ELLIPSIS_TOKEN = -1;

export enum ExamQuestionFilter {
  ALL = 'all',
  UNANSWERED = 'unanswered',
  FLAGGED = 'flagged',
}

function buildPaginationTokens(currentPage: number, totalPages: number): number[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, idx) => idx + 1);
  }
  const pages = new Set<number>([1, totalPages, currentPage - 1, currentPage, currentPage + 1]);
  const sorted = Array.from(pages)
    .filter((p) => p >= 1 && p <= totalPages)
    .sort((a, b) => a - b);

  const tokens: number[] = [];
  for (let i = 0; i < sorted.length; i += 1) {
    if (i > 0 && sorted[i] - sorted[i - 1] > 1) {
      tokens.push(ELLIPSIS_TOKEN);
    }
    tokens.push(sorted[i]);
  }
  return tokens;
}

export function QuizGridSkeleton() {
  return (
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4" aria-busy="true" aria-label="Đang tải đề luyện tập">
      {Array.from({ length: SKELETON_CARD_COUNT }, (_, idx) => (
        <div key={idx} className="h-44 rounded-2xl border border-stone-200 bg-white p-5 animate-pulse">
          <div className="h-3 w-24 rounded bg-stone-200" />
          <div className="mt-3 h-4 w-4/5 rounded bg-stone-200" />
          <div className="mt-2 h-4 w-3/5 rounded bg-stone-200" />
          <div className="mt-8 h-3 w-full rounded bg-stone-100" />
        </div>
      ))}
    </div>
  );
}

export enum QuizAttemptStatus {
  NOT_ATTEMPTED = 'not_attempted',
  ATTEMPTED_FAILED = 'attempted_failed',
  PASSED = 'passed',
}

export interface QuizAttemptInfo {
  readonly status: QuizAttemptStatus;
  readonly bestScore: number | null;
}

export function resolveQuizAttemptInfo(
  quiz: Pick<PracticeQuizItem, 'id' | 'passingScorePercent'>,
  bestQuizScores?: Record<string, number>,
  isQuizPassed?: (quizId: string) => boolean,
): QuizAttemptInfo {
  const rawScore = bestQuizScores?.[quiz.id];
  const bestScore = typeof rawScore === 'number' && Number.isFinite(rawScore) ? Math.round(rawScore) : null;
  const passing = quiz.passingScorePercent ?? 70;
  if (isQuizPassed?.(quiz.id) || (bestScore !== null && bestScore >= passing)) {
    return { status: QuizAttemptStatus.PASSED, bestScore };
  }
  if (bestScore !== null) {
    return { status: QuizAttemptStatus.ATTEMPTED_FAILED, bestScore };
  }
  return { status: QuizAttemptStatus.NOT_ATTEMPTED, bestScore: null };
}

interface QuizSelectorGridProps {
  quizzes: PracticeQuizItem[];
  onOpenQuiz: (id: string) => void;
  onClearFilters: () => void;
  pageSize?: number;
  resetKey?: string;
  initialPage?: number;
  onPageChange?: (page: number) => void;
  bestQuizScores?: Record<string, number>;
  isQuizPassed?: (quizId: string) => boolean;
}

function QuizAttemptBadge({ attempt }: { readonly attempt: QuizAttemptInfo }) {
  if (attempt.status === QuizAttemptStatus.PASSED) {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-extrabold text-emerald-700">
        <CheckCircle2 size={11} />
        <span>{attempt.bestScore !== null ? `Đã đạt · ${attempt.bestScore}%` : 'Đã đạt'}</span>
      </span>
    );
  }
  if (attempt.status === QuizAttemptStatus.ATTEMPTED_FAILED) {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-extrabold text-amber-800">
        <span>Đã làm · {attempt.bestScore}%</span>
      </span>
    );
  }
  return null;
}

export function QuizSelectorGrid({
  quizzes,
  onOpenQuiz,
  onClearFilters,
  pageSize = PRACTICE_QUIZZES_PER_PAGE,
  resetKey,
  initialPage = 1,
  onPageChange,
  bestQuizScores,
  isQuizPassed,
}: QuizSelectorGridProps) {
  const effectiveResetKey = resetKey ?? `${quizzes.length}:${quizzes[0]?.id ?? ''}`;
  const [pageState, setPageState] = useState<{ key: string; page: number }>({
    key: effectiveResetKey,
    page: Math.max(1, initialPage),
  });

  const totalPages = Math.max(1, Math.ceil(quizzes.length / pageSize));
  const rawPage = pageState.key === effectiveResetKey ? pageState.page : 1;
  const currentPage = Math.min(Math.max(1, rawPage), totalPages);

  const pagedQuizzes = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return quizzes.slice(start, start + pageSize);
  }, [quizzes, currentPage, pageSize]);

  const pageTokens = useMemo(
    () => buildPaginationTokens(currentPage, totalPages),
    [currentPage, totalPages],
  );

  const goToPage = (nextPage: number) => {
    const bounded = Math.min(Math.max(1, nextPage), totalPages);
    setPageState({ key: effectiveResetKey, page: bounded });
    onPageChange?.(bounded);
  };

  if (quizzes.length === 0) {
    return (
      <div className="p-10 text-center bg-white rounded-2xl border border-dashed border-[var(--border,#E2D5B8)]">
        <SearchX size={36} className="mx-auto text-stone-300 mb-2.5" />
        <p className="text-sm font-semibold text-stone-700">Không có đề nào khớp với từ khoá hoặc chủ đề đã chọn.</p>
        <button
          type="button"
          onClick={onClearFilters}
          className="mt-3 px-4 py-1.5 text-xs font-bold text-[#8B261E] bg-[#8B261E]/10 hover:bg-[#8B261E]/20 rounded-full cursor-pointer"
        >
          Xoá bộ lọc
        </button>
      </div>
    );
  }

  const startItem = (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(currentPage * pageSize, quizzes.length);

  return (
    <div>
      <div className="overflow-hidden rounded-2xl border border-[var(--border,#E2D5B8)] bg-white divide-y divide-[#EFE4CE] shadow-2xs">
        {pagedQuizzes.map((quiz, index) => {
          const attempt = resolveQuizAttemptInfo(quiz, bestQuizScores, isQuizPassed);
          const isPassed = attempt.status === QuizAttemptStatus.PASSED;
          const isAttemptedFailed = attempt.status === QuizAttemptStatus.ATTEMPTED_FAILED;
          const ctaLabel = isPassed ? 'Làm lại' : isAttemptedFailed ? 'Thi lại' : 'Làm bài';
          const rowIndexLabel = String(startItem + index).padStart(2, '0');

          return (
            <button
              key={quiz.id}
              type="button"
              onClick={() => onOpenQuiz(quiz.id)}
              className={`group flex w-full flex-col gap-3 px-5 py-4 text-left transition-[background-color,transform] duration-200 active:scale-[0.995] sm:flex-row sm:items-center sm:justify-between sm:gap-5 cursor-pointer ${
                isPassed
                  ? 'bg-emerald-50/15 hover:bg-emerald-50/35'
                  : 'hover:bg-[#FCF8EE]'
              }`}
            >
              <div className="flex min-w-0 flex-1 items-start gap-4 sm:items-center">
                <span
                  aria-hidden="true"
                  className="hidden shrink-0 font-serif text-xl font-bold tabular-nums text-[#C8B48A] transition-colors group-hover:text-[#7A1F24] sm:inline-block sm:w-8"
                >
                  {rowIndexLabel}
                </span>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#7A1F24]">
                      {topicLabelOf(quiz)}
                    </span>
                    <QuizAttemptBadge attempt={attempt} />
                  </div>
                  <span className="block font-serif text-base font-bold leading-snug text-[#2D1A10] transition-colors group-hover:text-[#7A1F24]">
                    {quiz.title}
                  </span>
                </div>
              </div>

              <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 sm:justify-end sm:gap-5">
                <span className="flex items-center gap-3 text-xs font-medium tabular-nums text-stone-500">
                  <span className="inline-flex items-center gap-1">
                    <HelpCircle size={13} className="text-[#B8893F]" /> {quiz.questions.length} câu
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock size={13} className="text-[#B8893F]" /> {quiz.timeLimitMinutes}p
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Trophy size={13} className="text-emerald-600" /> {quiz.passingScorePercent}%
                  </span>
                </span>
                <span
                  className={`shrink-0 inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-[background-color,color,border-color,transform] duration-200 ${
                    isPassed
                      ? 'border border-emerald-300 bg-emerald-50 text-emerald-800 group-hover:bg-emerald-600 group-hover:text-white group-hover:border-emerald-600'
                      : 'border border-[#D8C5A0] bg-[#FAF6EA] text-[#7A1F24] group-hover:border-[#7A1F24] group-hover:bg-[#7A1F24] group-hover:text-white'
                  }`}
                >
                  {ctaLabel}{' '}
                  <ArrowRight size={13} className="transition-transform group-hover:translate-x-0.5" />
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {totalPages > 1 && (
        <nav
          aria-label="Phân trang danh sách đề luyện tập"
          className="mt-6 flex flex-col sm:flex-row items-center justify-between gap-3 rounded-2xl border border-stone-200/80 bg-white/90 px-4 py-3"
        >
          <p className="text-xs text-stone-500">
            Hiển thị <strong className="text-stone-800">{startItem}–{endItem}</strong> trong{' '}
            <strong className="text-stone-800">{quizzes.length}</strong> đề
          </p>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => goToPage(currentPage - 1)}
              aria-label="Trang trước"
              className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-700 transition hover:border-[#8B261E]/40 hover:text-[#8B261E] cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft size={14} /> Trước
            </button>

            {pageTokens.map((token, idx) =>
              token === ELLIPSIS_TOKEN ? (
                <span key={`ellipsis-${idx}`} className="px-1.5 text-xs text-stone-400">
                  …
                </span>
              ) : (
                <button
                  key={token}
                  type="button"
                  onClick={() => goToPage(token)}
                  aria-current={token === currentPage ? 'page' : undefined}
                  className={`min-w-8 rounded-lg px-2.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                    token === currentPage
                      ? 'bg-[#8B261E] text-white shadow-2xs'
                      : 'border border-stone-200 bg-white text-stone-700 hover:border-[#8B261E]/40 hover:text-[#8B261E]'
                  }`}
                >
                  {token}
                </button>
              ),
            )}

            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => goToPage(currentPage + 1)}
              aria-label="Trang sau"
              className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-700 transition hover:border-[#8B261E]/40 hover:text-[#8B261E] cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
            >
              Sau <ChevronRight size={14} />
            </button>
          </div>
        </nav>
      )}
    </div>
  );
}

// --- QuizBriefingCard ---
interface QuizBriefingCardProps {
  quizTitle: string;
  topicName?: string | null;
  description?: string | null;
  questionCount: number;
  timeLimitMinutes: number;
  passingScorePercent: number;
  /** Tên tài khoản đang đăng nhập; null = khách, cần tự nhập tên. */
  accountName: string | null;
  guestName: string;
  onGuestNameChange: (name: string) => void;
  onStartExam: () => void;
}

/** Khớp @MaxLength của learnerName trong SubmitQuizAttemptDto (backend). */
const GUEST_NAME_MAX_LENGTH = 150;

function BriefingStat({ icon, value, label }: { icon: React.ReactNode; value: string; label: string }) {
  return (
    <div className="p-3 rounded-xl bg-stone-50 border border-stone-200/80 text-center">
      <div className="flex justify-center mb-1">{icon}</div>
      <div className="text-lg font-bold font-serif text-stone-900">{value}</div>
      <div className="text-[11px] font-semibold text-stone-500">{label}</div>
    </div>
  );
}

export function QuizBriefingCard({
  quizTitle,
  topicName,
  description,
  questionCount,
  timeLimitMinutes,
  passingScorePercent,
  accountName,
  guestName,
  onGuestNameChange,
  onStartExam,
}: QuizBriefingCardProps) {
  return (
    <div className="max-w-xl mx-auto bg-white rounded-2xl border border-stone-200/90 shadow-sm p-6 md:p-8">
      <p className="text-xs font-semibold text-[#8B261E]">{topicName}</p>
      <h2 className="mt-1 text-2xl font-serif font-bold text-stone-900 leading-tight">{quizTitle}</h2>
      {description && <p className="mt-2 text-sm text-stone-600 leading-relaxed">{description}</p>}

      <div className="grid grid-cols-3 gap-3 my-6">
        <BriefingStat icon={<HelpCircle size={18} className="text-[#8B261E]" />} value={`${questionCount}`} label="câu hỏi" />
        <BriefingStat icon={<Clock size={18} className="text-amber-600" />} value={`${timeLimitMinutes}'`} label="thời gian" />
        <BriefingStat icon={<Trophy size={18} className="text-emerald-600" />} value={`${passingScorePercent}%`} label="để đạt" />
      </div>

      {accountName ? (
        <p className="flex items-center gap-2 text-sm text-stone-700 mb-4">
          <User size={16} className="text-[#8B261E] shrink-0" />
          <span>
            Làm bài với tài khoản <strong className="text-stone-900">{accountName}</strong>
          </span>
        </p>
      ) : (
        <div className="mb-4">
          <label htmlFor="practice-guest-name" className="block text-xs font-semibold text-stone-600 mb-1.5">
            Tên của bạn (không bắt buộc)
          </label>
          <input
            id="practice-guest-name"
            type="text"
            maxLength={GUEST_NAME_MAX_LENGTH}
            value={guestName}
            onChange={(e) => onGuestNameChange(e.target.value)}
            placeholder="Họ tên hoặc biệt danh"
            className="w-full px-4 py-2.5 bg-white rounded-lg border border-stone-300 text-stone-900 text-sm focus:border-[#8B261E] focus:ring-2 focus:ring-[#8B261E]/20 outline-none"
          />
        </div>
      )}

      <button
        type="button"
        onClick={onStartExam}
        className="w-full py-3 px-6 rounded-xl bg-[#8B261E] hover:bg-[#731F18] text-white font-bold text-base shadow-md transition-colors flex items-center justify-center gap-2 cursor-pointer"
      >
        <Play size={18} /> Bắt đầu làm bài
      </button>

      <p className="mt-4 flex items-start gap-2 text-xs text-stone-500">
        <Info size={14} className="text-amber-700 shrink-0 mt-0.5" />
        Đồng hồ chạy ngay khi bấm bắt đầu; hết giờ hệ thống tự thu bài.
      </p>
    </div>
  );
}

// --- ExamMobileBar ---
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

// --- PracticeQuestionCard ---
interface PracticeQuestionCardProps {
  question: QuizQuestion;
  /** Mục lục câu hỏi cuộn tới phần tử có id này. */
  domId: string;
  index: number;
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
  answer,
  submitted,
  isCorrect,
  flagged = false,
  onToggleFlag,
  setAnswer,
  moveOrderingItem,
}: PracticeQuestionCardProps) {
  const cardBorderClass =
    flagged && !submitted
      ? 'border-amber-300/90 bg-amber-50/20 hover:border-amber-400'
      : 'border-stone-200/80 bg-stone-50/40 hover:border-stone-300';

  return (
    <div
      id={domId}
      className={`p-5 rounded-xl border transition-colors ${cardBorderClass}`}
    >
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-[#8B261E] text-white flex items-center justify-center text-xs font-bold">
            {index + 1}
          </span>
          <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
            {QUIZ_QUESTION_TYPE_META[question.type]?.label ?? question.type}
          </span>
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

// --- ExamPaginationBar ---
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

// --- PracticeExamSidebar ---
const EXAM_TIME_WARNING_SECONDS = 60;

interface PracticeExamSidebarProps {
  timeLeft: number;
  totalTimeMinutes: number;
  examStarted: boolean;
  submitted: boolean;
  submitting: boolean;
  submitError: string | null;
  onStartExam: () => void;
  onSubmitExam: () => void;
  onResetExam: () => void;
  answered: boolean[];
  questionIds: string[];
  flaggedIds: ReadonlySet<string>;
  activeFilter: ExamQuestionFilter;
  onFilterChange: (filter: ExamQuestionFilter) => void;
  currentPageQuestionIndices?: ReadonlySet<number>;
  correctness: boolean[] | null;
  scorePercent: number;
  correctCount: number;
  wrongCount: number;
  showWrongOnly: boolean;
  onToggleWrongOnly: () => void;
  onJumpToQuestion: (index: number) => void;
  isStaff: boolean;
  onOpenStatistics: () => void;
  returnHref?: string | null;
  returnLabel?: string;
  passed?: boolean;
  pastAttemptsSlot?: React.ReactNode;
}

function resolveNavigatorCellClass(
  isAnswered: boolean,
  isFlagged: boolean,
  isCorrect: boolean | undefined,
  isOnCurrentPage: boolean,
): string {
  const pageRing = isOnCurrentPage ? 'ring-2 ring-offset-1 ring-[#8B261E]/40' : '';
  if (isCorrect === true) return `bg-emerald-600 text-white border-emerald-600 ${pageRing}`;
  if (isCorrect === false) return `bg-rose-600 text-white border-rose-600 ${pageRing}`;
  if (isAnswered) {
    return isFlagged
      ? 'bg-[#8B261E] text-white border-amber-400 ring-2 ring-amber-400/80'
      : `bg-[#8B261E] text-white border-[#8B261E] ${pageRing}`;
  }
  if (isFlagged) {
    return 'bg-amber-50 text-amber-900 border-amber-400 ring-1 ring-amber-400/70 hover:border-amber-500';
  }
  return `bg-stone-50 text-stone-600 border-stone-200 hover:border-stone-300 ${pageRing}`;
}

function buildNavigatorAriaLabel(
  index: number,
  isAnswered: boolean,
  isFlagged: boolean,
  submitted: boolean,
): string {
  const parts = [`Câu ${index + 1}`];
  if (isFlagged) parts.push('đã ghim');
  if (!submitted) parts.push(isAnswered ? 'đã làm' : 'chưa làm');
  return parts.join(', ');
}

function NavigatorFilterStrip({
  activeFilter,
  totalCount,
  unansweredCount,
  flaggedCount,
  onFilterChange,
}: {
  readonly activeFilter: ExamQuestionFilter;
  readonly totalCount: number;
  readonly unansweredCount: number;
  readonly flaggedCount: number;
  readonly onFilterChange: (filter: ExamQuestionFilter) => void;
}) {
  const options: ReadonlyArray<{
    readonly key: ExamQuestionFilter;
    readonly label: string;
    readonly count: number;
    readonly activeClass: string;
  }> = [
    {
      key: ExamQuestionFilter.ALL,
      label: 'Tất cả',
      count: totalCount,
      activeClass: 'bg-[#8B261E] text-white border-[#8B261E]',
    },
    {
      key: ExamQuestionFilter.UNANSWERED,
      label: 'Chưa làm',
      count: unansweredCount,
      activeClass: 'bg-[#8B261E] text-white border-[#8B261E]',
    },
    {
      key: ExamQuestionFilter.FLAGGED,
      label: 'Đã ghim',
      count: flaggedCount,
      activeClass: 'bg-amber-500 text-white border-amber-500',
    },
  ];

  return (
    <div
      role="group"
      aria-label="Lọc câu hỏi trong bài thi"
      className="grid grid-cols-3 gap-1.5 mb-3"
    >
      {options.map((opt) => {
        const isActive = activeFilter === opt.key;
        return (
          <button
            key={opt.key}
            type="button"
            onClick={() => onFilterChange(opt.key)}
            aria-pressed={isActive}
            className={`rounded-lg border px-1.5 py-1.5 text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
              isActive
                ? opt.activeClass
                : 'border-stone-200 bg-stone-50 text-stone-600 hover:bg-stone-100'
            }`}
          >
            {opt.label} ({opt.count})
          </button>
        );
      })}
    </div>
  );
}

function ExamTimerCard({
  displaySeconds,
  examStarted,
  submitted,
  isTimeRunningOut,
  onStartExam,
}: {
  readonly displaySeconds: number;
  readonly examStarted: boolean;
  readonly submitted: boolean;
  readonly isTimeRunningOut: boolean;
  readonly onStartExam: () => void;
}) {
  return (
    <div className="hidden lg:block p-5 rounded-2xl bg-white border border-stone-200/90 shadow-sm text-center">
      <div className="text-[11px] font-bold uppercase tracking-wider text-stone-500 mb-1 flex items-center justify-center gap-1.5">
        <Clock size={14} className="text-[#8B261E]" /> Thời gian làm bài
      </div>
      <div
        className={`text-4xl font-mono font-bold my-2 tracking-tight ${
          isTimeRunningOut ? 'text-rose-600 animate-pulse' : 'text-stone-900'
        }`}
      >
        {formatExamTime(displaySeconds)}
      </div>
      {!examStarted && !submitted && (
        <button
          type="button"
          onClick={onStartExam}
          className="w-full py-2.5 px-4 rounded-xl bg-emerald-700 text-white font-bold text-sm hover:bg-emerald-800 transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-xs"
        >
          <Play size={16} /> Bắt đầu tính giờ làm bài
        </button>
      )}
      {examStarted && !submitted && (
        <div className="text-xs text-emerald-700 font-medium flex items-center justify-center gap-1">
          <span className="w-2 h-2 rounded-full bg-emerald-600 animate-ping" />
          Đang tính giờ thi trực tiếp
        </div>
      )}
      {submitted && (
        <div className="text-xs text-stone-500 font-medium">Bài thi đã nộp thành công</div>
      )}
    </div>
  );
}

function ExamSubmittedFooter({
  scorePercent,
  correctCount,
  wrongCount,
  totalQuestions,
  showWrongOnly,
  onToggleWrongOnly,
  onResetExam,
  isStaff,
  onOpenStatistics,
  returnHref,
  returnLabel,
  passed,
}: {
  readonly scorePercent: number;
  readonly correctCount: number;
  readonly wrongCount: number;
  readonly totalQuestions: number;
  readonly showWrongOnly: boolean;
  readonly onToggleWrongOnly: () => void;
  readonly onResetExam: () => void;
  readonly isStaff: boolean;
  readonly onOpenStatistics: () => void;
  readonly returnHref?: string | null;
  readonly returnLabel?: string;
  readonly passed?: boolean;
}) {
  return (
    <div className="pt-3 border-t border-stone-100">
      <div className="flex items-center justify-between text-xs text-stone-600 mb-1">
        <span>Điểm số đạt được:</span>
        <strong className="text-base text-stone-900">{scorePercent}%</strong>
      </div>
      <div className="flex items-center justify-between text-xs text-stone-600 mb-3">
        <span>Số câu đúng:</span>
        <strong className="text-emerald-700 font-bold">
          {correctCount}/{totalQuestions} câu
        </strong>
      </div>

      {returnHref && returnLabel && (
        <Link
          href={returnHref}
          className={`w-full py-2.5 px-3 rounded-xl font-bold text-xs transition-colors flex items-center justify-center gap-1.5 mb-2 shadow-2xs ${
            passed
              ? 'bg-emerald-700 text-white hover:bg-emerald-800'
              : 'bg-[#7A1F24] text-[#FFF8EC] hover:bg-[#5E161A]'
          }`}
        >
          <span>{returnLabel}</span>
          <ArrowRight size={14} />
        </Link>
      )}

      {wrongCount > 0 && (
        <button
          type="button"
          onClick={onToggleWrongOnly}
          aria-pressed={showWrongOnly}
          className={`w-full py-2.5 rounded-xl font-bold text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer mb-2 border ${
            showWrongOnly
              ? 'bg-rose-600 text-white border-rose-600 hover:bg-rose-700'
              : 'bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100'
          }`}
        >
          <Filter size={14} />
          {showWrongOnly ? 'Xem tất cả câu hỏi' : `Chỉ xem ${wrongCount} câu sai`}
        </button>
      )}

      <button
        type="button"
        onClick={onResetExam}
        className="w-full py-2.5 rounded-xl bg-stone-100 text-stone-800 font-bold text-xs hover:bg-stone-200 transition-colors flex items-center justify-center gap-1.5 cursor-pointer mb-2"
      >
        <RotateCcw size={14} /> Làm lại đề này
      </button>

      {isStaff && (
        <button
          type="button"
          onClick={onOpenStatistics}
          className="w-full py-2 rounded-xl border border-stone-200 bg-white text-stone-700 font-bold text-xs hover:bg-stone-50 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
          title="Chỉ hiển thị cho Ban biên tập & Quản trị viên"
        >
          <BarChart3 size={14} className="text-[#8B261E]" /> Xem Phổ Điểm & Thống Kê (Editor)
        </button>
      )}
    </div>
  );
}

function ExamSubmitButtonFooter({
  submitting,
  submitError,
  onSubmitExam,
}: {
  readonly submitting: boolean;
  readonly submitError: string | null;
  readonly onSubmitExam: () => void;
}) {
  const label = submitting
    ? 'Đang nộp bài…'
    : submitError
      ? 'Thử nộp lại'
      : 'Nộp bài & Xem điểm';
  return (
    <div>
      {submitError && (
        <p className="mb-2 text-xs font-semibold text-red-600 text-center">{submitError}</p>
      )}
      <button
        type="button"
        onClick={onSubmitExam}
        disabled={submitting}
        className="w-full py-3 rounded-xl bg-[#8B261E] text-white font-bold text-sm hover:bg-[#721F18] transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-sm disabled:opacity-50"
      >
        {submitting ? <Loader2 size={16} className="animate-spin" /> : <ShieldCheck size={16} />}{' '}
        {label}
      </button>
    </div>
  );
}

export function PracticeExamSidebar({
  timeLeft,
  totalTimeMinutes,
  examStarted,
  submitted,
  submitting,
  submitError,
  onStartExam,
  onSubmitExam,
  onResetExam,
  answered,
  questionIds,
  flaggedIds,
  activeFilter,
  onFilterChange,
  currentPageQuestionIndices,
  correctness,
  scorePercent,
  correctCount,
  wrongCount,
  showWrongOnly,
  onToggleWrongOnly,
  onJumpToQuestion,
  isStaff,
  onOpenStatistics,
  returnHref,
  returnLabel,
  passed,
  pastAttemptsSlot,
}: PracticeExamSidebarProps) {
  const displaySeconds = examStarted ? timeLeft : totalTimeMinutes * 60;
  const isTimeRunningOut = timeLeft <= EXAM_TIME_WARNING_SECONDS && examStarted && !submitted;
  const totalQuestions = answered.length;
  const answeredCount = answered.filter(Boolean).length;
  const unansweredCount = totalQuestions - answeredCount;
  const flaggedCount = questionIds.filter((id) => flaggedIds.has(id)).length;

  return (
    <div className="lg:col-span-4 lg:sticky lg:top-24 space-y-4">
      <ExamTimerCard
        displaySeconds={displaySeconds}
        examStarted={examStarted}
        submitted={submitted}
        isTimeRunningOut={isTimeRunningOut}
        onStartExam={onStartExam}
      />

      <div className="p-5 rounded-2xl bg-white border border-stone-200/90 shadow-sm">
        <div className="flex items-center justify-between mb-3 text-xs font-bold text-stone-700">
          <span>Mục lục câu hỏi</span>
          <span>
            {submitted
              ? `${correctCount} đúng · ${wrongCount} sai`
              : `${answeredCount}/${totalQuestions} đã làm`}
          </span>
        </div>

        {!submitted && (
          <NavigatorFilterStrip
            activeFilter={activeFilter}
            totalCount={totalQuestions}
            unansweredCount={unansweredCount}
            flaggedCount={flaggedCount}
            onFilterChange={onFilterChange}
          />
        )}

        <div className="grid grid-cols-5 gap-2 mb-3">
          {answered.map((isAnswered, idx) => {
            const qId = questionIds[idx];
            const isFlagged = Boolean(qId && flaggedIds.has(qId));
            const isOnCurrentPage = Boolean(currentPageQuestionIndices?.has(idx));
            return (
              <button
                key={qId ?? idx}
                type="button"
                onClick={() => onJumpToQuestion(idx)}
                aria-label={buildNavigatorAriaLabel(idx, isAnswered, isFlagged, submitted)}
                className={`relative h-9 rounded-lg font-bold text-xs flex items-center justify-center transition-all cursor-pointer border ${resolveNavigatorCellClass(
                  isAnswered,
                  isFlagged,
                  correctness?.[idx],
                  isOnCurrentPage,
                )}`}
              >
                {idx + 1}
                {isFlagged && (
                  <span
                    aria-hidden="true"
                    className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full bg-amber-500 ring-2 ring-white"
                  />
                )}
              </button>
            );
          })}
        </div>

        {!submitted && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-500">
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-xs bg-[#8B261E]" /> Đã làm
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-xs border border-stone-300 bg-stone-50" /> Chưa làm
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Đã ghim
            </span>
          </div>
        )}

        {submitted ? (
          <ExamSubmittedFooter
            scorePercent={scorePercent}
            correctCount={correctCount}
            wrongCount={wrongCount}
            totalQuestions={totalQuestions}
            showWrongOnly={showWrongOnly}
            onToggleWrongOnly={onToggleWrongOnly}
            onResetExam={onResetExam}
            isStaff={isStaff}
            onOpenStatistics={onOpenStatistics}
            returnHref={returnHref}
            returnLabel={returnLabel}
            passed={passed}
          />
        ) : (
          <ExamSubmitButtonFooter
            submitting={submitting}
            submitError={submitError}
            onSubmitExam={onSubmitExam}
          />
        )}
      </div>

      {submitted && pastAttemptsSlot}
    </div>
  );
}

// --- PracticeExamDialog ---
const DIALOG_TONE_CLASS: Record<ExamDialog['tone'], string> = {
  warning: 'bg-[#8B261E] hover:bg-[#731F18]',
  danger: 'bg-rose-600 hover:bg-rose-700',
};

/** Hộp thoại của phòng thi, thay cho alert/confirm của trình duyệt. */
export function PracticeExamDialog({ dialog, onClose }: { dialog: ExamDialog | null; onClose: () => void }) {
  if (!dialog) return null;
  const confirm = () => {
    onClose();
    dialog.onConfirm();
  };
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
      onClick={dialog.cancelLabel ? onClose : undefined}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="practice-exam-dialog-title"
        className="w-full max-w-sm bg-white rounded-2xl shadow-xl border border-stone-200 p-6"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === KeyboardKey.ESCAPE && dialog.cancelLabel) onClose();
        }}
      >
        <div className="flex items-start gap-3">
          <span className="w-9 h-9 shrink-0 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center">
            <Info size={18} />
          </span>
          <div>
            <h3 id="practice-exam-dialog-title" className="text-base font-serif font-bold text-stone-900">
              {dialog.title}
            </h3>
            <p className="mt-1 text-sm text-stone-600 leading-relaxed">{dialog.message}</p>
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          {dialog.cancelLabel && (
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-stone-300 bg-white text-stone-700 text-sm font-bold hover:bg-stone-50 cursor-pointer"
            >
              {dialog.cancelLabel}
            </button>
          )}
          <button
            type="button"
            autoFocus
            onClick={confirm}
            className={`px-4 py-2 rounded-xl text-white text-sm font-bold cursor-pointer ${DIALOG_TONE_CLASS[dialog.tone]}`}
          >
            {dialog.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
