'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Compass,
  Filter,
  Layers,
  Loader2,
  RotateCcw,
  Trophy,
  XCircle,
} from 'lucide-react';
import {
  AccountTabKey,
  LEARNING_ROUTES,
  accountTabRoute,
} from '@/constants/routes';
import {
  EXAM_QUESTIONS_PER_PAGE,
  ExamPaginationBar,
  PracticeQuestionCard,
} from '@/features/quiz/components/PracticeQuizParts';
import { formatExamTime } from '@/features/quiz/utils/practice-quiz.helper';
import { extractErrorMessage } from '@/services/api';
import {
  LearnerApiService,
  type LearnerQuizAttemptDetail,
} from '@/services/entities/learner.service';
import { EcosystemBridgeFacade } from '@/services/navigation/ecosystem-bridge.facade';
import { sanitizeInternalReturnUrl } from '@/utils/navigation-state.util';

const noopSetAnswer = () => {};
const noopMoveOrdering = () => {};

function formatVnDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function getReviewQuestionDomId(questionId: string): string {
  return `review-q-${questionId}`;
}

function scrollElementSmoothly(
  el: HTMLElement | null,
  block: ScrollLogicalPosition,
): void {
  if (el && typeof el.scrollIntoView === 'function') {
    el.scrollIntoView({ behavior: 'smooth', block });
  }
}

function ReviewScoreSummaryCard({
  detail,
  wrongCount,
  showWrongOnly,
  onToggleWrongOnly,
}: {
  detail: LearnerQuizAttemptDetail;
  wrongCount: number;
  showWrongOnly: boolean;
  onToggleWrongOnly: () => void;
}) {
  return (
    <div className="space-y-4 rounded-2xl border border-stone-200/90 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <span
          className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-extrabold ${
            detail.isPassed
              ? 'bg-emerald-100 text-emerald-800'
              : 'bg-rose-100 text-rose-800'
          }`}
        >
          {detail.isPassed ? (
            <CheckCircle2 size={14} />
          ) : (
            <XCircle size={14} />
          )}
          {detail.isPassed ? 'Đạt chuẩn' : 'Chưa đạt'}
        </span>
        <span
          className={`text-2xl font-serif font-extrabold tabular-nums ${
            detail.isPassed ? 'text-emerald-700' : 'text-rose-700'
          }`}
        >
          {detail.scorePercent}%
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2.5 text-xs">
        <div className="rounded-xl border border-stone-100 bg-stone-50/80 px-3 py-2">
          <div className="text-[11px] text-stone-500">Số câu đúng</div>
          <div className="mt-0.5 inline-flex items-center gap-1 font-bold text-stone-800">
            <Trophy size={13} className="text-[#B8893F]" />
            {detail.correctCount}/{detail.totalQuestions}
          </div>
        </div>
        <div className="rounded-xl border border-stone-100 bg-stone-50/80 px-3 py-2">
          <div className="text-[11px] text-stone-500">Thời gian làm</div>
          <div className="mt-0.5 inline-flex items-center gap-1 font-bold text-stone-800">
            <Clock size={13} className="text-[#8B261E]" />
            {formatExamTime(detail.timeSpentSeconds)}
          </div>
        </div>
      </div>

      {wrongCount > 0 && (
        <button
          type="button"
          onClick={onToggleWrongOnly}
          aria-pressed={showWrongOnly}
          className={`flex w-full items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition cursor-pointer ${
            showWrongOnly
              ? 'border-rose-300 bg-rose-600 text-white'
              : 'border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100'
          }`}
        >
          <Filter size={13} />
          <span>
            {showWrongOnly
              ? 'Xem tất cả câu'
              : `Chỉ xem câu sai (${wrongCount})`}
          </span>
        </button>
      )}
    </div>
  );
}

function ReviewQuestionNavigator({
  totalQuestions,
  resultsByQuestionId,
  questionIds,
  currentPageQuestionIds,
  onJumpToQuestion,
}: {
  totalQuestions: number;
  resultsByQuestionId: Record<string, boolean>;
  questionIds: string[];
  currentPageQuestionIds: Set<string>;
  onJumpToQuestion: (index: number) => void;
}) {
  if (totalQuestions === 0) return null;

  return (
    <div className="space-y-3 rounded-2xl border border-stone-200/90 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between text-xs font-bold text-stone-700">
        <span>Bảng điều hướng câu hỏi</span>
        <span className="text-[11px] font-medium text-stone-500">
          {totalQuestions} câu
        </span>
      </div>

      <div className="grid grid-cols-5 gap-1.5">
        {questionIds.map((qId, index) => {
          const isCorrect = Boolean(resultsByQuestionId[qId]);
          const isOnCurrentPage = currentPageQuestionIds.has(qId);
          return (
            <button
              key={qId}
              type="button"
              onClick={() => onJumpToQuestion(index)}
              aria-label={`Chuyển đến câu ${index + 1} (${isCorrect ? 'Đúng' : 'Sai'})`}
              className={`flex h-9 items-center justify-center rounded-lg border text-xs font-bold tabular-nums transition cursor-pointer ${
                isCorrect
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                  : 'border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100'
              } ${isOnCurrentPage ? 'ring-2 ring-[#7A1F24]/50 ring-offset-1' : ''}`}
            >
              {index + 1}
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-3 text-[11px] text-stone-500">
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-sm border border-emerald-200 bg-emerald-100" />
          Đúng
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-sm border border-rose-200 bg-rose-100" />
          Sai
        </span>
      </div>
    </div>
  );
}

function ReviewActionsCard({
  detail,
  wrongCount,
}: {
  detail: LearnerQuizAttemptDetail;
  wrongCount: number;
}) {
  return (
    <div className="space-y-2 rounded-2xl border border-stone-200/90 bg-white p-5 shadow-sm">
      <Link
        href={`${LEARNING_ROUTES.PRACTICE}?quizId=${encodeURIComponent(detail.quizId)}`}
        className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#7A1F24] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#5E161A]"
      >
        <span>Làm lại đề này</span>
        <ArrowRight size={14} />
      </Link>

      {wrongCount > 0 && (
        <Link
          href={EcosystemBridgeFacade.flashcardAiCreate(
            { topic: detail.quizTitle, fromWrongQuiz: true },
            true,
          )}
          className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#B8893F] bg-[#FAF5E6] px-4 py-2 text-xs font-bold text-[#7A1F24] transition hover:bg-[#7A1F24] hover:text-white"
        >
          <Layers size={13} />
          <span>Tạo Flashcard câu sai</span>
        </Link>
      )}

      {detail.topics[0] && (
        <div className="grid grid-cols-2 gap-2 pt-1">
          <Link
            href={EcosystemBridgeFacade.curriculumByTopic(detail.topics[0].id)}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E2D5B8] bg-white px-3 py-2 text-xs font-semibold text-stone-700 transition hover:border-[#7A1F24] hover:text-[#7A1F24]"
          >
            <BookOpen size={13} />
            <span>Ôn bài học</span>
          </Link>
          <Link
            href={EcosystemBridgeFacade.periodDetail(detail.topics[0].timelineSlug)}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E2D5B8] bg-white px-3 py-2 text-xs font-semibold text-stone-700 transition hover:border-[#7A1F24] hover:text-[#7A1F24]"
          >
            <Compass size={13} />
            <span>Dòng thời gian</span>
          </Link>
        </div>
      )}
    </div>
  );
}

/** Trang xem lại đáp án & lời giải từng câu theo bố cục 12 cột đồng bộ phòng thi `/luyen-tap`. */
export function QuizAttemptReviewView({
  attemptId,
  returnTo,
}: {
  attemptId: string;
  returnTo?: string | null;
}) {
  const [detail, setDetail] = useState<LearnerQuizAttemptDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showWrongOnly, setShowWrongOnly] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [reloadTick, setReloadTick] = useState(0);
  const questionListRef = useRef<HTMLDivElement | null>(null);

  const backHref = useMemo(
    () =>
      sanitizeInternalReturnUrl(returnTo ?? null) ??
      accountTabRoute(AccountTabKey.HISTORY),
    [returnTo],
  );
  const backLabel = backHref.startsWith(LEARNING_ROUTES.PRACTICE)
    ? 'Quay lại bài luyện tập'
    : 'Quay lại lịch sử làm bài';

  useEffect(() => {
    if (!attemptId) return undefined;
    let cancelled = false;
    queueMicrotask(() => {
      setLoading(true);
      setError(null);
      setShowWrongOnly(false);
      setCurrentPage(1);
    });

    LearnerApiService.getQuizAttemptDetail(attemptId)
      .then((res) => {
        if (!cancelled) setDetail(res);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            extractErrorMessage(
              err,
              'Không tải được chi tiết bài làm. Vui lòng thử lại.',
            ),
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [attemptId, reloadTick]);

  const indexedQuestions = useMemo(
    () => (detail ? detail.questions.map((question, index) => ({ question, index })) : []),
    [detail],
  );

  const wrongQuestions = useMemo(
    () =>
      detail
        ? indexedQuestions.filter(({ question }) => !detail.results[question.id])
        : [],
    [detail, indexedQuestions],
  );

  const visibleQuestions = showWrongOnly ? wrongQuestions : indexedQuestions;
  const totalPages = Math.max(
    1,
    Math.ceil(visibleQuestions.length / EXAM_QUESTIONS_PER_PAGE),
  );
  const safeCurrentPage = Math.min(Math.max(1, currentPage), totalPages);
  const pageStartIndex = (safeCurrentPage - 1) * EXAM_QUESTIONS_PER_PAGE;
  const pagedQuestions = useMemo(
    () =>
      visibleQuestions.slice(
        pageStartIndex,
        pageStartIndex + EXAM_QUESTIONS_PER_PAGE,
      ),
    [visibleQuestions, pageStartIndex],
  );
  const currentPageQuestionIds = useMemo(
    () => new Set(pagedQuestions.map(({ question }) => question.id)),
    [pagedQuestions],
  );
  const startItem = visibleQuestions.length > 0 ? pageStartIndex + 1 : 0;
  const endItem = Math.min(
    pageStartIndex + EXAM_QUESTIONS_PER_PAGE,
    visibleQuestions.length,
  );

  const handleToggleWrongOnly = () => {
    setShowWrongOnly((prev) => !prev);
    setCurrentPage(1);
    scrollElementSmoothly(questionListRef.current, 'start');
  };

  const handlePageChange = (nextPage: number) => {
    setCurrentPage(Math.min(Math.max(1, nextPage), totalPages));
    scrollElementSmoothly(questionListRef.current, 'start');
  };

  const handleJumpToQuestion = (index: number) => {
    if (!detail) return;
    const targetQuestion = detail.questions[index];
    if (!targetQuestion) return;

    let targetList = visibleQuestions;
    if (showWrongOnly && detail.results[targetQuestion.id]) {
      setShowWrongOnly(false);
      targetList = indexedQuestions;
    }

    const posInList = targetList.findIndex(
      (entry) => entry.question.id === targetQuestion.id,
    );
    const targetPage =
      posInList >= 0 ? Math.floor(posInList / EXAM_QUESTIONS_PER_PAGE) + 1 : 1;
    setCurrentPage(targetPage);

    setTimeout(() => {
      scrollElementSmoothly(
        document.getElementById(getReviewQuestionDomId(targetQuestion.id)),
        'center',
      );
    }, 0);
  };

  return (
    <div className="space-y-5">
      <Link
        href={backHref}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-stone-600 transition hover:text-[#8B261E]"
      >
        <ArrowLeft size={16} />
        <span>{backLabel}</span>
      </Link>

      {loading ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-stone-200 bg-white py-20 text-stone-500">
          <Loader2 size={28} className="animate-spin text-[#7A1F24]" />
          <p className="mt-2.5 text-xs font-semibold">
            Đang tải đáp án &amp; lời giải từng câu…
          </p>
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-8 text-center">
          <AlertCircle size={28} className="mx-auto text-rose-500" />
          <p className="mt-2 text-sm font-semibold text-rose-800">{error}</p>
          <button
            type="button"
            onClick={() => setReloadTick((n) => n + 1)}
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-bold text-rose-800 shadow-2xs hover:bg-rose-100 cursor-pointer"
          >
            <RotateCcw size={13} /> Thử lại
          </button>
        </div>
      ) : detail ? (
        <div className="grid items-start gap-6 lg:grid-cols-12">
          <div className="overflow-hidden rounded-2xl border border-stone-200/90 bg-white shadow-sm lg:col-span-8">
            <div className="border-b border-stone-200 bg-gradient-to-r from-stone-50 to-[#FAF7F2] p-5 md:p-6">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#7A1F24]">
                Xem lại bài làm khảo thí
              </span>
              <h1 className="mt-1 font-[family-name:var(--font-heading)] text-lg font-bold text-[#2D1A10] md:text-xl">
                {detail.quizTitle}
              </h1>
              <p className="mt-1 text-xs text-[#7A6B57]">
                Nộp lúc {formatVnDateTime(detail.createdAt)} · Chuẩn đạt{' '}
                {detail.passingScorePercent}%
              </p>
            </div>

            <div
              ref={questionListRef}
              className="scroll-mt-24 space-y-6 p-5 md:p-6"
            >
              {pagedQuestions.length === 0 ? (
                <div className="rounded-2xl border border-stone-200 bg-stone-50/70 p-8 text-center text-xs text-stone-500">
                  Câu hỏi của đề này đã được cập nhật hoặc không còn khả dụng.
                </div>
              ) : (
                pagedQuestions.map(({ question, index }) => (
                  <PracticeQuestionCard
                    key={question.id}
                    question={question}
                    domId={getReviewQuestionDomId(question.id)}
                    index={index}
                    answer={detail.answers[question.id]}
                    submitted={true}
                    isCorrect={detail.results[question.id]}
                    setAnswer={noopSetAnswer}
                    moveOrderingItem={noopMoveOrdering}
                  />
                ))
              )}

              <ExamPaginationBar
                currentPage={safeCurrentPage}
                totalPages={totalPages}
                startItem={startItem}
                endItem={endItem}
                totalItems={visibleQuestions.length}
                onPageChange={handlePageChange}
              />
            </div>
          </div>

          <aside className="space-y-4 lg:sticky lg:top-24 lg:col-span-4">
            <ReviewScoreSummaryCard
              detail={detail}
              wrongCount={wrongQuestions.length}
              showWrongOnly={showWrongOnly}
              onToggleWrongOnly={handleToggleWrongOnly}
            />
            <ReviewQuestionNavigator
              totalQuestions={detail.questions.length}
              resultsByQuestionId={detail.results}
              questionIds={detail.questions.map((q) => q.id)}
              currentPageQuestionIds={currentPageQuestionIds}
              onJumpToQuestion={handleJumpToQuestion}
            />
            <ReviewActionsCard
              detail={detail}
              wrongCount={wrongQuestions.length}
            />
          </aside>
        </div>
      ) : null}
    </div>
  );
}
