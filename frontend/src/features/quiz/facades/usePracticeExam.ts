'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { QuizQuestionType, type QuizQuestion } from '@/features/lessons/types/editor.types';
import { MoveDirection } from '@/features/lessons/components/quiz/QuizQuestionEditors';
import {
  prepareQuizSessionForLearner,
  type UserQuizAnswer,
} from '@/features/public-curriculum/strategies/public-curriculum.strategies';
import { PublicAuthService } from '@/services/auth/public-auth.service';
import {
  QuizApiService,
  type PracticeQuizItem,
  type QuizAttemptResult,
} from '@/services/entities/quiz.service';
import { extractErrorMessage } from '@/services/api';
import { appToast } from '@/components/common/AppToastHost';
import { emitGamificationRefresh } from '@/features/gamification/services/gamification.service';
import { refreshLessonProgress } from '@/features/public-curriculum/components/hub/LessonQuizIslands';
import {
  clearLocalExamSession,
  computeRemainingSeconds,
  readLocalExamSession,
  reorderQuestionsByIds,
  writeLocalExamSession,
} from '../utils/exam-session-cache.util';
import {
  isQuestionAnswered,
  pickAnsweredAnswers,
  revealAnswers,
} from '../utils/practice-quiz.helper';

export const DEFAULT_TIME_LIMIT_MINUTES = 15;

const SECONDS_PER_MINUTE = 60;
const TICK_MS = 1000;
const SERVER_DRAFT_SYNC_DEBOUNCE_MS = 1500;

/** Hộp thoại của phòng thi; không có `cancelLabel` = chỉ thông báo, một nút. */
export interface ExamDialog {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone: 'warning' | 'danger';
  onConfirm: () => void;
}

interface UsePracticeExamOptions {
  quiz: PracticeQuizItem | undefined;
  /** Câu hỏi của đề ở dạng hiển thị (chưa xáo), dùng cho màn chuẩn bị. */
  briefingQuestions: QuizQuestion[];
  /** Chỉ khách mới gửi tên; đã đăng nhập thì server lấy tài khoản từ token. */
  guestLearnerName: string | undefined;
}

const timeLimitSecondsOf = (quiz: PracticeQuizItem | undefined) =>
  (quiz?.timeLimitMinutes ?? DEFAULT_TIME_LIMIT_MINUTES) * SECONDS_PER_MINUTE;

/** Link nội bộ (cùng origin, mở tại tab hiện tại) mà người học bấm khi đang làm bài. */
function internalLinkOf(event: MouseEvent): string | null {
  if (event.defaultPrevented || event.button !== 0) return null;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return null;
  const anchor = event.target instanceof Element ? event.target.closest('a[href]') : null;
  if (!(anchor instanceof HTMLAnchorElement) || anchor.target) return null;
  const url = new URL(anchor.href, window.location.href);
  if (url.origin !== window.location.origin) return null;
  return url.pathname + url.search + url.hash;
}

/**
 * Phòng thi luyện tập có Hybrid Cache (localStorage + Redis):
 * - Bấm F5 hoặc lỡ đóng tab vẫn giữ nguyên đồng hồ `expiresAt`, thứ tự câu đã xáo và đáp án đã chọn.
 * - Với tài khoản đã đăng nhập, đồng hồ `expiresAt` chốt trên Redis (chống F5 reset giờ).
 */
export function usePracticeExam({ quiz, briefingQuestions, guestLearnerName }: UsePracticeExamOptions) {
  const router = useRouter();
  const [examStarted, setExamStarted] = useState(false);
  const [timeLeft, setTimeLeft] = useState(0);
  const [answers, setAnswers] = useState<Record<string, UserQuizAnswer>>({});
  const [touchedIds, setTouchedIds] = useState<ReadonlySet<string>>(() => new Set());
  const [flaggedIds, setFlaggedIds] = useState<ReadonlySet<string>>(() => new Set());
  const [sessionQuestions, setSessionQuestions] = useState<QuizQuestion[] | null>(null);
  const [result, setResult] = useState<QuizAttemptResult | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [showWrongOnly, setShowWrongOnly] = useState(false);
  const [dialog, setDialog] = useState<ExamDialog | null>(null);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onTimeUpRef = useRef<() => void>(() => {});
  const startedAtRef = useRef<number>(0);
  const expiresAtRef = useRef<number>(0);
  const clockOffsetRef = useRef<number>(0);
  const flaggedIdsRef = useRef<ReadonlySet<string>>(new Set());
  const briefingRef = useRef<QuizQuestion[]>(briefingQuestions);

  useEffect(() => {
    briefingRef.current = briefingQuestions;
  }, [briefingQuestions]);

  const submitted = result !== null;
  const inProgress = examStarted && !submitted;
  const questions = sessionQuestions ?? briefingQuestions;
  const answered = useMemo(
    () => questions.map((q) => isQuestionAnswered(q.id, touchedIds, answers)),
    [questions, touchedIds, answers],
  );
  const unansweredCount = answered.filter((isDone) => !isDone).length;
  const wrongCount = result ? questions.filter((q) => !result.results[q.id]).length : 0;

  const stopTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const clearPendingSync = useCallback(() => {
    if (syncTimerRef.current) {
      clearTimeout(syncTimerRef.current);
      syncTimerRef.current = null;
    }
  }, []);

  const clearPersistedSession = useCallback(
    (quizId?: string) => {
      clearPendingSync();
      if (!quizId) return;
      clearLocalExamSession(quizId);
      if (PublicAuthService.isLoggedIn()) {
        void QuizApiService.clearExamSession(quizId).catch(() => {});
      }
    },
    [clearPendingSync],
  );

  const scheduleServerDraftSync = useCallback(
    (
      quizId: string,
      nextAnswers: Record<string, UserQuizAnswer>,
      nextTouched: ReadonlySet<string>,
      currentQuestions: QuizQuestion[],
    ) => {
      if (!PublicAuthService.isLoggedIn()) return;
      clearPendingSync();
      syncTimerRef.current = setTimeout(() => {
        void QuizApiService.saveExamDraft(quizId, {
          answers: nextAnswers,
          touchedIds: Array.from(nextTouched),
          questionOrder: currentQuestions.map((q) => q.id),
        }).catch(() => {});
      }, SERVER_DRAFT_SYNC_DEBOUNCE_MS);
    },
    [clearPendingSync],
  );

  const persistLocalSnapshot = useCallback(
    (
      quizId: string,
      nextAnswers: Record<string, UserQuizAnswer>,
      nextTouched: ReadonlySet<string>,
      nextFlagged: ReadonlySet<string>,
      currentQuestions: QuizQuestion[],
    ) => {
      if (!expiresAtRef.current) return;
      writeLocalExamSession({
        quizId,
        startedAt: startedAtRef.current,
        expiresAt: expiresAtRef.current,
        answers: nextAnswers,
        touchedIds: Array.from(nextTouched),
        flaggedIds: Array.from(nextFlagged),
        sessionQuestions: currentQuestions,
        updatedAt: Date.now(),
      });
    },
    [],
  );

  const reset = useCallback(
    (clearCache = true) => {
      stopTimer();
      clearPendingSync();
      if (clearCache && quiz?.id) {
        clearPersistedSession(quiz.id);
      }
      startedAtRef.current = 0;
      expiresAtRef.current = 0;
      const emptyFlagged = new Set<string>();
      flaggedIdsRef.current = emptyFlagged;
      setExamStarted(false);
      setTimeLeft(timeLimitSecondsOf(quiz));
      setAnswers({});
      setTouchedIds(new Set());
      setFlaggedIds(emptyFlagged);
      setSessionQuestions(null);
      setResult(null);
      setSubmitError(null);
      setShowWrongOnly(false);
    },
    [clearPendingSync, clearPersistedSession, quiz, stopTimer],
  );

  const start = useCallback(() => {
    const limitSec = timeLimitSecondsOf(quiz);
    const now = Date.now();
    const expiresAt = now + limitSec * 1000;
    startedAtRef.current = now;
    expiresAtRef.current = expiresAt;
    clockOffsetRef.current = 0;

    const { preparedQuiz, initialAnswers } = prepareQuizSessionForLearner({
      questions: briefingRef.current,
    });
    const emptyTouched = new Set<string>();
    const emptyFlagged = new Set<string>();
    flaggedIdsRef.current = emptyFlagged;
    setTimeLeft(limitSec);
    setExamStarted(true);
    setResult(null);
    setSessionQuestions(preparedQuiz.questions);
    setAnswers(initialAnswers);
    setTouchedIds(emptyTouched);
    setFlaggedIds(emptyFlagged);

    if (!quiz?.id) return;
    writeLocalExamSession({
      quizId: quiz.id,
      startedAt: now,
      expiresAt,
      answers: initialAnswers,
      touchedIds: [],
      flaggedIds: [],
      sessionQuestions: preparedQuiz.questions,
      updatedAt: now,
    });

    if (PublicAuthService.isLoggedIn()) {
      const order = preparedQuiz.questions.map((q) => q.id);
      void QuizApiService.startExamSession(quiz.id, order)
        .then((res) => {
          if (!res.session) return;
          const offset = res.serverNow - Date.now();
          clockOffsetRef.current = offset;
          startedAtRef.current = res.session.startedAt;
          expiresAtRef.current = res.session.expiresAt;
          setTimeLeft(computeRemainingSeconds(res.session.expiresAt, offset));
          writeLocalExamSession({
            quizId: quiz.id,
            startedAt: res.session.startedAt,
            expiresAt: res.session.expiresAt,
            answers: initialAnswers,
            touchedIds: [],
            flaggedIds: Array.from(flaggedIdsRef.current),
            sessionQuestions: preparedQuiz.questions,
            updatedAt: Date.now(),
          });
        })
        .catch(() => {});
    }
  }, [quiz]);

  const submit = async () => {
    if (!quiz) return;
    setSubmitting(true);
    setSubmitError(null);
    stopTimer();
    clearPendingSync();
    const elapsedSeconds = startedAtRef.current
      ? Math.max(
          1,
          Math.min(
            timeLimitSecondsOf(quiz),
            Math.round((Date.now() + clockOffsetRef.current - startedAtRef.current) / 1000),
          ),
        )
      : Math.max(1, timeLimitSecondsOf(quiz) - timeLeft);

    try {
      const graded = await appToast.promise(
        QuizApiService.submitQuizAttempt(quiz.id, {
          learnerName: guestLearnerName,
          timeSpentSeconds: elapsedSeconds,
          answers: pickAnsweredAnswers(answers, touchedIds),
        }),
        {
          loading: 'Đang chấm bài thi...',
          success: (res) => ({
            title: res.isPassed ? 'Chúc mừng! Bạn đã đạt chuẩn' : 'Đã hoàn thành bài thi',
            message: `Điểm số: ${res.scorePercent}% (${res.correctCount}/${res.totalQuestions} câu đúng)`,
          }),
          error: (err) => ({
            title: 'Nộp bài không thành công',
            message: extractErrorMessage(err, 'Vui lòng thử lại.'),
          }),
        },
      );
      clearPersistedSession(quiz.id);
      setResult(graded);
      setSessionQuestions(revealAnswers(questions, graded.questions));
      refreshLessonProgress();
      emitGamificationRefresh();
    } catch (err) {
      setSubmitError(extractErrorMessage(err, 'Nộp bài không thành công. Vui lòng thử lại.'));
    } finally {
      setSubmitting(false);
    }
  };

  // Khôi phục phiên thi đang làm dở (Hybrid: localStorage tức thì -> đối chiếu Redis chống gian lận giờ)
  useEffect(() => {
    const quizId = quiz?.id;
    if (!quizId) return;
    let alive = true;

    const local = readLocalExamSession(quizId);
    if (local) {
      startedAtRef.current = local.startedAt;
      expiresAtRef.current = local.expiresAt;
      clockOffsetRef.current = 0;
      const restoredFlags = new Set(local.flaggedIds ?? []);
      flaggedIdsRef.current = restoredFlags;
      setSessionQuestions(
        local.sessionQuestions.length > 0 ? local.sessionQuestions : briefingRef.current,
      );
      setAnswers(local.answers);
      setTouchedIds(new Set(local.touchedIds));
      setFlaggedIds(restoredFlags);
      setTimeLeft(computeRemainingSeconds(local.expiresAt));
      setResult(null);
      setExamStarted(true);
    }

    if (!PublicAuthService.isLoggedIn()) return;

    void QuizApiService.getActiveExamSession(quizId)
      .then((res) => {
        if (!alive || !res.session) return;
        const srv = res.session;
        const offset = res.serverNow - Date.now();
        clockOffsetRef.current = offset;
        startedAtRef.current = srv.startedAt;
        expiresAtRef.current = srv.expiresAt;

        const useLocalAnswers = Boolean(local && local.updatedAt > srv.updatedAt);
        const mergedAnswers = useLocalAnswers ? local!.answers : srv.answers;
        const mergedTouched = useLocalAnswers ? local!.touchedIds : srv.touchedIds;
        const mergedQuestions =
          local && local.sessionQuestions.length > 0
            ? local.sessionQuestions
            : reorderQuestionsByIds(briefingRef.current, srv.questionOrder);

        setSessionQuestions(mergedQuestions);
        setAnswers(mergedAnswers);
        setTouchedIds(new Set(mergedTouched));
        setResult(null);
        setExamStarted(true);

        const remaining = computeRemainingSeconds(srv.expiresAt, offset);
        setTimeLeft(remaining);
        writeLocalExamSession({
          quizId,
          startedAt: srv.startedAt,
          expiresAt: srv.expiresAt,
          answers: mergedAnswers,
          touchedIds: mergedTouched,
          flaggedIds: Array.from(flaggedIdsRef.current),
          sessionQuestions: mergedQuestions,
          updatedAt: Math.max(local?.updatedAt ?? 0, srv.updatedAt),
        });
      })
      .catch(() => {});

    return () => {
      alive = false;
    };
  }, [quiz?.id]);

  const closeDialog = () => setDialog(null);

  const requestSubmit = () => {
    if (unansweredCount === 0) {
      void submit();
      return;
    }
    setDialog({
      title: 'Nộp bài khi chưa làm hết?',
      message: `Bạn còn ${unansweredCount}/${questions.length} câu chưa làm. Câu bỏ trống sẽ tính là sai.`,
      confirmLabel: 'Vẫn nộp bài',
      cancelLabel: 'Làm tiếp',
      tone: 'warning',
      onConfirm: () => void submit(),
    });
  };

  /** Chạy `action` ngay nếu không làm dở; đang làm thì hỏi trước vì bài làm sẽ mất. */
  const confirmDiscard = useCallback(
    (action: () => void, confirmLabel = 'Bỏ bài đang làm') => {
      if (!inProgress) {
        action();
        return;
      }
      setDialog({
        title: 'Bỏ bài đang làm?',
        message: 'Bài đang làm dở sẽ không được lưu và không được chấm điểm.',
        confirmLabel,
        cancelLabel: 'Ở lại làm tiếp',
        tone: 'danger',
        onConfirm: () => {
          if (quiz?.id) clearPersistedSession(quiz.id);
          action();
        },
      });
    },
    [clearPersistedSession, inProgress, quiz],
  );

  const setAnswer = (questionId: string, answer: UserQuizAnswer) => {
    if (submitted) return;
    if (!examStarted) start();
    const nextAnswers = { ...answers, [questionId]: answer };
    const nextTouched = touchedIds.has(questionId)
      ? touchedIds
      : new Set(touchedIds).add(questionId);
    setAnswers(nextAnswers);
    setTouchedIds(nextTouched);
    if (quiz?.id) {
      persistLocalSnapshot(quiz.id, nextAnswers, nextTouched, flaggedIdsRef.current, questions);
      scheduleServerDraftSync(quiz.id, nextAnswers, nextTouched, questions);
    }
  };

  const toggleFlag = useCallback(
    (questionId: string) => {
      if (submitted) return;
      const nextFlagged = new Set(flaggedIdsRef.current);
      if (nextFlagged.has(questionId)) {
        nextFlagged.delete(questionId);
      } else {
        nextFlagged.add(questionId);
      }
      flaggedIdsRef.current = nextFlagged;
      setFlaggedIds(nextFlagged);
      if (quiz?.id) {
        persistLocalSnapshot(quiz.id, answers, touchedIds, nextFlagged, questions);
      }
    },
    [answers, persistLocalSnapshot, questions, quiz, submitted, touchedIds],
  );

  const moveOrderingItem = (questionId: string, fromIdx: number, direction: 'UP' | 'DOWN') => {
    const question = questions.find((q) => q.id === questionId);
    if (submitted || !question || question.type !== QuizQuestionType.ORDERING) return;
    const current = answers[questionId];
    const order = Array.isArray(current) ? [...current] : question.items.map((item) => item.id);
    const targetIdx = direction === MoveDirection.UP ? fromIdx - 1 : fromIdx + 1;
    if (targetIdx < 0 || targetIdx >= order.length) return;
    const [moved] = order.splice(fromIdx, 1);
    order.splice(targetIdx, 0, moved);
    setAnswer(questionId, order);
  };

  useEffect(() => {
    onTimeUpRef.current = () => {
      void submit();
      setDialog({
        title: 'Hết giờ làm bài',
        message: 'Hệ thống đã tự thu bài và chấm điểm. Câu chưa làm được tính là sai.',
        confirmLabel: 'Xem kết quả',
        tone: 'warning',
        onConfirm: () => {},
      });
    };
  });

  useEffect(() => {
    if (!inProgress) return;
    const syncClock = () => {
      if (!expiresAtRef.current) return;
      const remaining = computeRemainingSeconds(expiresAtRef.current, clockOffsetRef.current);
      setTimeLeft(remaining);
      if (remaining <= 0) {
        stopTimer();
        onTimeUpRef.current();
      }
    };
    syncClock();
    timerRef.current = setInterval(syncClock, TICK_MS);
    return stopTimer;
  }, [inProgress, stopTimer]);

  useEffect(() => () => clearPendingSync(), [clearPendingSync]);

  useEffect(() => {
    if (!inProgress) return;
    const guardLinkClick = (event: MouseEvent) => {
      const href = internalLinkOf(event);
      if (!href) return;
      event.preventDefault();
      event.stopPropagation();
      confirmDiscard(() => router.push(href), 'Rời trang');
    };
    document.addEventListener('click', guardLinkClick, true);
    return () => {
      document.removeEventListener('click', guardLinkClick, true);
    };
  }, [inProgress, confirmDiscard, router]);

  return {
    examStarted,
    timeLeft,
    questions,
    answers,
    answered,
    flaggedIds,
    result,
    submitted,
    submitting,
    submitError,
    showWrongOnly,
    dialog,
    inProgress,
    unansweredCount,
    wrongCount,
    setShowWrongOnly,
    start,
    reset,
    requestSubmit,
    confirmDiscard,
    closeDialog,
    setAnswer,
    toggleFlag,
    moveOrderingItem,
  };
}

export type PracticeExam = ReturnType<typeof usePracticeExam>;
