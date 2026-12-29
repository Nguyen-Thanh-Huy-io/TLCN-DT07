'use client';

import React, { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BookOpen, Clock, Compass, Layers } from 'lucide-react';
import { topicLabelOf } from '@/features/quiz/utils/practice-quiz.helper';
import {
  EXAM_QUESTIONS_PER_PAGE,
  ExamMobileBar,
  ExamPaginationBar,
  ExamQuestionFilter,
  ExamReturnBanner,
  PracticeExamSidebar,
  PracticeQuestionCard,
  QuizBriefingCard,
  type CurriculumReturnContext,
} from '@/features/quiz/components/PracticeQuizParts';
import {
  QuizBriefingAttemptsCard,
  QuizSidebarAttemptsList,
} from '@/features/quiz/components/QuizMyAttemptsPanel';
import { useQuizAttemptHistory } from '@/features/quiz/hooks/useQuizAttemptHistory';
import {
  DEFAULT_TIME_LIMIT_MINUTES,
  type PracticeExam,
} from '@/features/quiz/facades/usePracticeExam';
import { LEARNING_ROUTES, quizAttemptReviewRoute } from '@/constants/routes';
import { EcosystemBridgeFacade } from '@/services/navigation/ecosystem-bridge.facade';
import type { PracticeQuizItem } from '@/services/entities/quiz.service';

/** Khớp với DEFAULT_QUIZ_PASSING_SCORE_PERCENT ở backend/src/quiz/quiz.constant.ts — chỉ dùng khi dữ liệu cũ thiếu trường này. */
const DEFAULT_PASSING_SCORE_PERCENT = 80;

const questionBoxId = (index: number) => `question-box-${index}`;

export interface PracticeExamStageProps {
  quiz: PracticeQuizItem;
  exam: PracticeExam;
  accountName: string | null;
  isLoggedIn: boolean;
  bestQuizScore: number | null;
  guestName: string;
  onGuestNameChange: (name: string) => void;
  isStaff: boolean;
  returnContext: CurriculumReturnContext | null;
  onOpenStatistics: () => void;
}

const EMPTY_FILTER_MESSAGE: Record<ExamQuestionFilter, string> = {
  [ExamQuestionFilter.ALL]: 'Không có câu hỏi nào trong đề này.',
  [ExamQuestionFilter.UNANSWERED]: 'Bạn đã trả lời tất cả câu hỏi!',
  [ExamQuestionFilter.FLAGGED]: 'Chưa có câu hỏi nào được ghim.',
};

function matchesActiveExamFilter(
  filter: ExamQuestionFilter,
  isAnswered: boolean,
  isFlagged: boolean,
): boolean {
  if (filter === ExamQuestionFilter.UNANSWERED) return !isAnswered;
  if (filter === ExamQuestionFilter.FLAGGED) return isFlagged;
  return true;
}

/** Màn chuẩn bị trước giờ làm, hoặc phòng thi (câu hỏi + bảng điều khiển) khi đã bắt đầu / đã nộp. */
export function PracticeExamStage({
  quiz,
  exam,
  accountName,
  isLoggedIn,
  bestQuizScore,
  guestName,
  onGuestNameChange,
  isStaff,
  returnContext,
  onOpenStatistics,
}: PracticeExamStageProps) {
  const router = useRouter();
  const { questions, result, submitted } = exam;
  const timeLimitMinutes = quiz.timeLimitMinutes ?? DEFAULT_TIME_LIMIT_MINUTES;
  const passingScorePercent = quiz.passingScorePercent ?? DEFAULT_PASSING_SCORE_PERCENT;
  const attemptHistory = useQuizAttemptHistory({
    quizId: quiz.id,
    enabled: isLoggedIn,
    fallbackBestScore: bestQuizScore,
    refreshKey: result?.attemptId ?? null,
  });
  const [questionFilter, setQuestionFilter] = useState<ExamQuestionFilter>(ExamQuestionFilter.ALL);
  const [currentPage, setCurrentPage] = useState(1);
  const questionListRef = useRef<HTMLDivElement | null>(null);

  const openAttemptReview = (attemptId: string) => {
    router.push(
      quizAttemptReviewRoute(
        attemptId,
        `${LEARNING_ROUTES.PRACTICE}?quizId=${encodeURIComponent(quiz.id)}`,
      ),
    );
  };

  const passed = Boolean(result && result.scorePercent >= passingScorePercent);
  const questionIds = useMemo(() => questions.map((q) => q.id), [questions]);
  const isCorrectAt = (index: number) => Boolean(result?.results[questions[index]?.id]);
  const visibleQuestions = useMemo(
    () =>
      questions
        .map((question, index) => ({ question, index }))
        .filter(({ question, index }) => {
          if (submitted) return !exam.showWrongOnly || !result?.results[question.id];
          return matchesActiveExamFilter(
            questionFilter,
            Boolean(exam.answered[index]),
            exam.flaggedIds.has(question.id),
          );
        }),
    [questions, submitted, exam.showWrongOnly, result, questionFilter, exam.answered, exam.flaggedIds],
  );

  const totalPages = Math.max(1, Math.ceil(visibleQuestions.length / EXAM_QUESTIONS_PER_PAGE));
  const safeCurrentPage = Math.min(Math.max(1, currentPage), totalPages);
  const pageStartIndex = (safeCurrentPage - 1) * EXAM_QUESTIONS_PER_PAGE;
  const pagedQuestions = useMemo(
    () => visibleQuestions.slice(pageStartIndex, pageStartIndex + EXAM_QUESTIONS_PER_PAGE),
    [visibleQuestions, pageStartIndex],
  );
  const currentPageQuestionIndices = useMemo(
    () => new Set(pagedQuestions.map((entry) => entry.index)),
    [pagedQuestions],
  );
  const startItem = visibleQuestions.length > 0 ? pageStartIndex + 1 : 0;
  const endItem = Math.min(pageStartIndex + EXAM_QUESTIONS_PER_PAGE, visibleQuestions.length);

  const scrollQuestionListTop = () => {
    questionListRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handlePageChange = (nextPage: number) => {
    const bounded = Math.min(Math.max(1, nextPage), totalPages);
    setCurrentPage(bounded);
    scrollQuestionListTop();
  };

  const handleFilterChange = (nextFilter: ExamQuestionFilter) => {
    setQuestionFilter(nextFilter);
    setCurrentPage(1);
  };

  const toggleWrongOnly = () => {
    exam.setShowWrongOnly((prev) => !prev);
    setCurrentPage(1);
  };

  const handleResetExam = () => {
    setQuestionFilter(ExamQuestionFilter.ALL);
    setCurrentPage(1);
    exam.reset();
  };

  const handleJumpToQuestion = (index: number) => {
    let targetList = visibleQuestions;
    if (submitted && exam.showWrongOnly && isCorrectAt(index)) {
      exam.setShowWrongOnly(false);
      targetList = questions.map((question, idx) => ({ question, index: idx }));
    } else if (!submitted) {
      const targetQuestion = questions[index];
      const matchesCurrent =
        Boolean(targetQuestion) &&
        matchesActiveExamFilter(
          questionFilter,
          Boolean(exam.answered[index]),
          exam.flaggedIds.has(targetQuestion.id),
        );
      if (!matchesCurrent) {
        setQuestionFilter(ExamQuestionFilter.ALL);
        targetList = questions.map((question, idx) => ({ question, index: idx }));
      }
    }

    const posInList = targetList.findIndex((entry) => entry.index === index);
    const targetPage =
      posInList >= 0 ? Math.floor(posInList / EXAM_QUESTIONS_PER_PAGE) + 1 : 1;
    setCurrentPage(targetPage);

    // Đợi React vẽ lại trang chứa câu hỏi (hoặc bỏ lọc) rồi mới cuộn tới.
    setTimeout(() => {
      document.getElementById(questionBoxId(index))?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 0);
  };

  if (!exam.examStarted && !submitted) {
    return (
      <>
        <QuizBriefingCard
          quizTitle={quiz.title}
          topicName={topicLabelOf(quiz)}
          description={quiz.description}
          questionCount={questions.length}
          timeLimitMinutes={timeLimitMinutes}
          passingScorePercent={passingScorePercent}
          accountName={accountName}
          guestName={guestName}
          onGuestNameChange={onGuestNameChange}
          onStartExam={() => {
            setQuestionFilter(ExamQuestionFilter.ALL);
            setCurrentPage(1);
            exam.start();
          }}
        />
        <QuizBriefingAttemptsCard
          quizId={quiz.id}
          isLoggedIn={isLoggedIn}
          history={attemptHistory}
          onInspectAttempt={openAttemptReview}
        />
      </>
    );
  }

  return (
    <div className="grid lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-8 bg-white rounded-2xl border border-stone-200/90 shadow-sm overflow-hidden">
        <div className="p-5 md:p-6 bg-gradient-to-r from-stone-50 to-[#FAF7F2] border-b border-stone-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[#8B261E]">
              {exam.showWrongOnly ? `Đang xem lại ${exam.wrongCount} câu sai` : topicLabelOf(quiz)}
            </p>
            <h1 className="text-lg md:text-xl font-serif font-bold text-stone-900 mt-0.5">{quiz.title}</h1>
          </div>

          <div className="flex items-center gap-2 text-xs font-semibold text-stone-500 bg-white px-3 py-1.5 rounded-lg border border-stone-200">
            <Clock size={14} className="text-[#8B261E]" />
            <span>{timeLimitMinutes} phút</span>
            <span>•</span>
            <span>Đạt: {passingScorePercent}%</span>
          </div>
        </div>

        <div ref={questionListRef} className="scroll-mt-24 p-5 md:p-6 space-y-6">
          {submitted && returnContext && result && (
            <ExamReturnBanner
              returnContext={returnContext}
              scorePercent={result.scorePercent}
              passingScorePercent={passingScorePercent}
              correctCount={result.correctCount}
              totalQuestions={questions.length}
            />
          )}

          {submitted && exam.wrongCount > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2D5B8] bg-[#FAF6EA] p-4">
              <div className="text-xs">
                <strong className="font-bold text-[#7A1F24]">
                  Gợi ý củng cố sau bài thi ({exam.wrongCount} câu chưa chính xác)
                </strong>
                <p className="mt-0.5 text-[#5C4E3C]">
                  Chuyển các câu vừa nhầm thành bộ thẻ ghi nhớ SM-2 hoặc đọc lại bài giảng chủ đề này trước khi thi lại.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={EcosystemBridgeFacade.flashcardAiCreate(
                    { topic: quiz.title, fromWrongQuiz: true },
                    Boolean(accountName),
                  )}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#7A1F24] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#5E161A]"
                >
                  <Layers size={13} />
                  <span>Tạo Flashcard câu sai</span>
                </Link>
                {quiz.topics?.[0] && (
                  <Link
                    href={EcosystemBridgeFacade.curriculumByTopic(quiz.topics[0].id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8C8AA] bg-white px-3 py-1.5 text-xs font-bold text-[#2D1A10] hover:border-[#7A1F24] hover:text-[#7A1F24]"
                  >
                    <BookOpen size={13} />
                    <span>Ôn lại bài học</span>
                  </Link>
                )}
                {quiz.topics?.[0]?.timelineSlug && (
                  <Link
                    href={EcosystemBridgeFacade.periodDetail(quiz.topics[0].timelineSlug)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8C8AA] bg-white px-3 py-1.5 text-xs font-bold text-[#2D1A10] hover:border-[#7A1F24] hover:text-[#7A1F24]"
                  >
                    <Compass size={13} />
                    <span>Dòng thời gian</span>
                  </Link>
                )}
              </div>
            </div>
          )}

          {pagedQuestions.length === 0 ? (
            <div className="rounded-xl border border-dashed border-stone-200 bg-stone-50/70 p-8 text-center">
              <p className="text-sm font-medium text-stone-600">
                {submitted ? 'Không có câu sai nào để hiển thị.' : EMPTY_FILTER_MESSAGE[questionFilter]}
              </p>
              <button
                type="button"
                onClick={() => {
                  if (submitted) exam.setShowWrongOnly(false);
                  else setQuestionFilter(ExamQuestionFilter.ALL);
                  setCurrentPage(1);
                }}
                className="mt-3 rounded-full bg-[#8B261E]/10 px-4 py-1.5 text-xs font-bold text-[#8B261E] hover:bg-[#8B261E]/20 cursor-pointer"
              >
                Xem tất cả câu hỏi
              </button>
            </div>
          ) : (
            pagedQuestions.map(({ question, index }) => (
              <PracticeQuestionCard
                key={question.id}
                domId={questionBoxId(index)}
                question={question}
                index={index}
                answer={exam.answers[question.id]}
                submitted={submitted}
                isCorrect={result?.results[question.id]}
                flagged={exam.flaggedIds.has(question.id)}
                onToggleFlag={exam.toggleFlag}
                setAnswer={exam.setAnswer}
                moveOrderingItem={exam.moveOrderingItem}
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

      <PracticeExamSidebar
        timeLeft={exam.timeLeft}
        totalTimeMinutes={timeLimitMinutes}
        examStarted={exam.examStarted}
        submitted={submitted}
        submitting={exam.submitting}
        submitError={exam.submitError}
        onStartExam={exam.start}
        onSubmitExam={exam.requestSubmit}
        onResetExam={handleResetExam}
        answered={exam.answered}
        questionIds={questionIds}
        flaggedIds={exam.flaggedIds}
        activeFilter={questionFilter}
        onFilterChange={handleFilterChange}
        currentPageQuestionIndices={currentPageQuestionIndices}
        correctness={result ? questions.map((_, index) => isCorrectAt(index)) : null}
        scorePercent={result?.scorePercent ?? 0}
        correctCount={result?.correctCount ?? 0}
        wrongCount={exam.wrongCount}
        showWrongOnly={exam.showWrongOnly}
        onToggleWrongOnly={toggleWrongOnly}
        onJumpToQuestion={handleJumpToQuestion}
        isStaff={isStaff}
        onOpenStatistics={onOpenStatistics}
        returnHref={returnContext?.href ?? null}
        returnLabel={
          returnContext ? (passed ? returnContext.passCtaLabel : returnContext.failCtaLabel) : undefined
        }
        passed={passed}
        pastAttemptsSlot={
          isLoggedIn ? (
            <QuizSidebarAttemptsList
              history={attemptHistory}
              currentAttemptId={result?.attemptId}
              onInspectAttempt={openAttemptReview}
            />
          ) : null
        }
      />

      <ExamMobileBar
        timeLeft={exam.timeLeft}
        answeredCount={exam.answered.filter(Boolean).length}
        totalQuestions={questions.length}
        submitted={submitted}
        submitting={exam.submitting}
        onSubmit={exam.requestSubmit}
        scorePercent={result?.scorePercent ?? 0}
        correctCount={result?.correctCount ?? 0}
        wrongCount={exam.wrongCount}
        showWrongOnly={exam.showWrongOnly}
        onToggleWrongOnly={toggleWrongOnly}
        returnHref={returnContext?.href ?? null}
        returnLabel={returnContext?.mobileLabel}
        passed={passed}
      />
    </div>
  );
}
