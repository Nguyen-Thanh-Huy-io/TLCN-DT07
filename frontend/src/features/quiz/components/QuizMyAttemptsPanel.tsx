'use client';

import React from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Eye,
  History,
  Loader2,
  LogIn,
  RotateCcw,
  Trophy,
  XCircle,
} from 'lucide-react';
import { APP_ROUTES } from '@/constants/routes';
import type { QuizAttemptHistoryState } from '../hooks/useQuizAttemptHistory';
import { formatExamTime } from '../utils/practice-quiz.helper';
import {
  formatAttemptTimestamp,
  resolveAttemptNumber,
} from '../utils/quiz-attempt-history.util';

interface QuizBriefingAttemptsCardProps {
  readonly quizId: string;
  readonly isLoggedIn: boolean;
  readonly history: QuizAttemptHistoryState;
  readonly onInspectAttempt: (attemptId: string) => void;
}

/**
 * Thẻ lịch sử các lần làm trước của chính đề đang xem, hiển thị ngay dưới QuizBriefingCard.
 */
export function QuizBriefingAttemptsCard({
  quizId,
  isLoggedIn,
  history,
  onInspectAttempt,
}: QuizBriefingAttemptsCardProps) {
  if (!isLoggedIn) {
    const redirectTarget = `/luyen-tap?quizId=${encodeURIComponent(quizId)}`;
    return (
      <div className="max-w-xl mx-auto mt-5 rounded-2xl border border-[#E2D5B8] bg-[#FAF6EA]/80 px-5 py-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 text-xs text-[#5C4E3C]">
          <History size={16} className="mt-0.5 shrink-0 text-[#8B261E]" />
          <div>
            <p className="font-bold text-[#2D1A10]">Lưu &amp; xem lại các lần làm đề</p>
            <p className="mt-0.5">
              Đăng nhập tài khoản HISGO để lưu kết quả và xem lại đáp án từng lần làm.
            </p>
          </div>
        </div>
        <Link
          href={`${APP_ROUTES.LOGIN}?redirect=${encodeURIComponent(redirectTarget)}`}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#8B261E]/30 bg-white px-3.5 py-2 text-xs font-bold text-[#8B261E] hover:bg-[#8B261E] hover:text-white transition"
        >
          <LogIn size={13} />
          <span>Đăng nhập</span>
        </Link>
      </div>
    );
  }

  if (history.loading && history.attempts.length === 0) {
    return (
      <div
        className="max-w-xl mx-auto mt-5 rounded-2xl border border-stone-200 bg-white p-5 space-y-2.5 animate-pulse"
        aria-busy="true"
      >
        <div className="h-4 w-44 rounded bg-stone-200" />
        <div className="h-12 w-full rounded-xl bg-stone-100" />
        <div className="h-12 w-full rounded-xl bg-stone-100" />
      </div>
    );
  }

  if (history.error && history.attempts.length === 0) {
    return (
      <div className="max-w-xl mx-auto mt-5 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 flex items-center justify-between gap-3 text-xs text-rose-800">
        <span className="inline-flex items-center gap-2 font-semibold">
          <AlertCircle size={15} /> {history.error}
        </span>
        <button
          type="button"
          onClick={history.reload}
          className="inline-flex items-center gap-1 rounded-lg bg-white px-3 py-1.5 font-bold text-rose-800 shadow-2xs hover:bg-rose-100 cursor-pointer"
        >
          <RotateCcw size={12} /> Thử lại
        </button>
      </div>
    );
  }

  if (history.total === 0 && history.attempts.length === 0) {
    return null;
  }

  return (
    <section
      aria-label="Các lần làm trước của đề này"
      className="max-w-xl mx-auto mt-5 rounded-2xl border border-stone-200/90 bg-white p-5 md:p-6 shadow-sm space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <History size={16} className="text-[#8B261E]" />
          <h3 className="text-sm font-serif font-bold text-stone-900">
            Lịch sử làm đề này
          </h3>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="rounded-full bg-stone-100 px-2.5 py-0.5 font-bold text-stone-700">
            {history.total} lần làm
          </span>
          {history.bestScore !== null && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 font-bold text-amber-800">
              <Trophy size={11} /> Cao nhất {history.bestScore}%
            </span>
          )}
        </div>
      </div>

      <div className="divide-y divide-stone-100 rounded-xl border border-stone-200/80 overflow-hidden">
        {history.attempts.map((item, idx) => {
          const attemptNo = resolveAttemptNumber(history.total, idx);
          return (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-3 bg-white hover:bg-[#FAF7F2]/80 transition-colors"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-extrabold text-stone-800">
                    Lần #{attemptNo}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-extrabold ${
                      item.isPassed
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-rose-100 text-rose-800'
                    }`}
                  >
                    {item.isPassed ? <CheckCircle2 size={11} /> : <XCircle size={11} />}
                    {item.scorePercent}% ({item.correctCount}/{item.totalQuestions})
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-stone-500">
                  <span className="inline-flex items-center gap-1">
                    <Clock size={11} /> {formatExamTime(item.timeSpentSeconds)}
                  </span>
                  <span>· {formatAttemptTimestamp(item.createdAt)}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onInspectAttempt(item.id)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2D5B8] bg-[#FAF7F2] px-3 py-1.5 text-xs font-bold text-[#2D1A10] hover:border-[#8B261E] hover:text-[#8B261E] transition cursor-pointer shrink-0"
              >
                <Eye size={13} />
                <span>Xem đáp án</span>
              </button>
            </div>
          );
        })}
      </div>

      {history.error && (
        <p className="text-xs text-rose-700 font-medium">{history.error}</p>
      )}

      {history.hasMore && (
        <button
          type="button"
          onClick={history.loadMore}
          disabled={history.loadingMore}
          className="w-full py-2 rounded-xl border border-stone-200 bg-stone-50 hover:bg-stone-100 text-xs font-bold text-stone-700 transition flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
        >
          {history.loadingMore && <Loader2 size={13} className="animate-spin" />}
          <span>Xem thêm các lần trước</span>
        </button>
      )}
    </section>
  );
}

interface QuizSidebarAttemptsListProps {
  readonly history: QuizAttemptHistoryState;
  readonly currentAttemptId?: string | null;
  readonly onInspectAttempt: (attemptId: string) => void;
}

/**
 * Thẻ danh sách gọn các lần nộp bài đặt tại Sidebar sau khi đã nộp bài.
 */
export function QuizSidebarAttemptsList({
  history,
  currentAttemptId,
  onInspectAttempt,
}: QuizSidebarAttemptsListProps) {
  if (history.total === 0 && history.attempts.length === 0) {
    return null;
  }

  return (
    <div className="p-5 rounded-2xl bg-white border border-stone-200/90 shadow-sm space-y-3">
      <div className="flex items-center justify-between text-xs font-bold text-stone-700">
        <span className="inline-flex items-center gap-1.5">
          <History size={14} className="text-[#8B261E]" />
          <span>Các lần làm đề ({history.total})</span>
        </span>
        {history.bestScore !== null && (
          <span className="text-[11px] text-amber-700">Cao nhất {history.bestScore}%</span>
        )}
      </div>

      <div className="space-y-1.5">
        {history.attempts.map((item, idx) => {
          const attemptNo = resolveAttemptNumber(history.total, idx);
          const isCurrent = Boolean(currentAttemptId && item.id === currentAttemptId);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onInspectAttempt(item.id)}
              className="w-full flex items-center justify-between gap-2 rounded-xl border border-stone-200/80 bg-stone-50/70 hover:border-[#8B261E]/40 hover:bg-[#FAF7F2] px-3 py-2 text-left transition cursor-pointer"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold text-stone-800">Lần #{attemptNo}</span>
                  {isCurrent && (
                    <span className="rounded bg-[#8B261E]/10 px-1.5 py-0.5 text-[10px] font-bold text-[#8B261E]">
                      Vừa nộp
                    </span>
                  )}
                </div>
                <div className="text-[10px] text-stone-500 mt-0.5">
                  {formatAttemptTimestamp(item.createdAt)}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold ${
                    item.isPassed
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-rose-100 text-rose-800'
                  }`}
                >
                  {item.scorePercent}%
                </span>
                <Eye size={13} className="text-stone-400" />
              </div>
            </button>
          );
        })}
      </div>

      {history.hasMore && (
        <button
          type="button"
          onClick={history.loadMore}
          disabled={history.loadingMore}
          className="w-full py-1.5 rounded-lg border border-stone-200 bg-white hover:bg-stone-50 text-[11px] font-bold text-stone-700 transition flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60"
        >
          {history.loadingMore && <Loader2 size={12} className="animate-spin" />}
          <span>Xem thêm</span>
        </button>
      )}
    </div>
  );
}
