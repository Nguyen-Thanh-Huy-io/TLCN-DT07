'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  HelpCircle,
  Clock,
  SearchX,
  Trophy,
  Play,
  User,
  Info,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { topicLabelOf } from '../utils/practice-quiz.helper';
import type { PracticeQuizItem } from '@/services/entities/quiz.service';

const SKELETON_CARD_COUNT = 6;
export const PRACTICE_QUIZZES_PER_PAGE = 9;
const ELLIPSIS_TOKEN = -1;
const GUEST_NAME_MAX_LENGTH = 150;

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
