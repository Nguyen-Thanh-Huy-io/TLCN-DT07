'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Clock,
  HelpCircle,
  Lock,
  Play,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { resolveBackendAssetUrl } from '@/constants/api-url';
import { QuestionBody } from '@/features/public-curriculum/components/hub/HubLessonQuiz';
import { MoveDirection } from '@/features/lessons/components/quiz/QuizQuestionEditors';
import {
  prepareQuizSessionForLearner,
  type UserQuizAnswer,
} from '@/features/public-curriculum/strategies/public-curriculum.strategies';
import { QuizQuestionType, type QuizQuestion } from '../../types/editor.types';
import {
  VideoCheckpointKind,
  type VideoBlockData,
  type VideoCheckpointItem,
} from '../../types/block-builder.types';
import { isLessonAnswerCorrect } from '../../utils/lesson-quiz.util';
import {
  clearCompletedVideoCheckpoints,
  findBlockingRequiredCheckpoint,
  findTriggeredCheckpoint,
  formatMediaTimestamp,
  readCompletedVideoCheckpoints,
  saveCompletedVideoCheckpoint,
  sortVideoChapters,
  sortVideoCheckpoints,
} from '../../utils/interactive-media.strategy';

function moveOrderingItemHelper(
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

interface CheckpointDialogCardProps {
  checkpoint: VideoCheckpointItem;
  onComplete: (checkpointId: string) => void;
  onDismissOptional: () => void;
}

function CheckpointDialogCard({
  checkpoint,
  onComplete,
  onDismissOptional,
}: CheckpointDialogCardProps) {
  const isRequired = Boolean(checkpoint.requiredToContinue);
  const prepared = useMemo(() => {
    if (checkpoint.kind !== VideoCheckpointKind.QUIZ || !checkpoint.question) return null;
    const { preparedQuiz, initialAnswers } = prepareQuizSessionForLearner({
      questions: [checkpoint.question],
    });
    return {
      question: preparedQuiz.questions[0] as QuizQuestion | undefined,
      initialAnswer: initialAnswers[checkpoint.question.id],
    };
  }, [checkpoint]);

  const [answer, setAnswer] = useState<UserQuizAnswer | undefined>(() => prepared?.initialAnswer);
  const [submitted, setSubmitted] = useState(false);

  const question = prepared?.question;
  const isCorrect = question && submitted ? isLessonAnswerCorrect(question, answer) : false;

  if (checkpoint.kind === VideoCheckpointKind.NOTE || !question) {
    return (
      <div
        role="dialog"
        aria-label="Chú giải sử liệu trên video"
        data-testid={`video-checkpoint-popup-${checkpoint.id}`}
        className="rounded-2xl border border-[#D8C5A0] bg-[#FFFCF5] p-4 text-stone-800 shadow-xl sm:p-5"
      >
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-amber-900">
            <BookOpen size={12} /> Chú giải tại {formatMediaTimestamp(checkpoint.atSeconds)}
          </span>
        </div>
        <h4 className="m-0 font-serif text-base font-bold text-[#2D1A10]">
          {checkpoint.noteTitle?.trim() || 'Điểm nhấn lịch sử'}
        </h4>
        {checkpoint.noteBody?.trim() && (
          <p className="mt-2 mb-0 text-sm leading-relaxed text-stone-700 whitespace-pre-line">
            {checkpoint.noteBody}
          </p>
        )}
        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={() => onComplete(checkpoint.id)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#7A1F24] px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#5E161A]"
          >
            <Play size={13} /> Đã xem · Tiếp tục phát
          </button>
        </div>
      </div>
    );
  }

  const handleMoveOrdering = (_qId: string, fromIdx: number, direction: 'UP' | 'DOWN') => {
    if (submitted || question.type !== QuizQuestionType.ORDERING) return;
    const cur = Array.isArray(answer) ? answer : question.items.map((item) => item.id);
    setAnswer(moveOrderingItemHelper(cur, fromIdx, direction));
  };

  const canProceed = submitted && (isCorrect || !isRequired);

  return (
    <div
      role="dialog"
      aria-label="Câu hỏi tương tác trên video"
      data-testid={`video-checkpoint-popup-${checkpoint.id}`}
      className="rounded-2xl border border-[#D8C5A0] bg-[#FFFCF5] p-4 text-stone-800 shadow-xl sm:p-5"
    >
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#7A1F24]/10 px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-[#7A1F24]">
          <HelpCircle size={12} /> Câu hỏi mốc {formatMediaTimestamp(checkpoint.atSeconds)}
        </span>
        {isRequired && (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[10.5px] font-bold text-amber-900">
            <Lock size={11} /> Bắt buộc trả lời đúng để xem tiếp
          </span>
        )}
      </div>

      <p className="m-0 mb-3 text-sm font-bold text-[#2D1A10]">{question.prompt}</p>

      <QuestionBody
        question={question}
        answer={answer}
        submitted={submitted}
        setAnswer={(_id, val) => {
          if (!submitted) setAnswer(val);
        }}
        moveOrderingItem={handleMoveOrdering}
      />

      {submitted && (
        <div
          className={`mt-3 flex items-start gap-2 rounded-xl border p-3 text-xs ${
            isCorrect
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-rose-200 bg-rose-50 text-rose-900'
          }`}
        >
          {isCorrect ? (
            <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-emerald-700" />
          ) : (
            <XCircle size={15} className="mt-0.5 shrink-0 text-rose-700" />
          )}
          <div>
            <strong className="block font-bold">
              {isCorrect
                ? 'Chính xác! Bạn có thể tiếp tục theo dõi tư liệu.'
                : isRequired
                  ? 'Chưa chính xác. Hãy thử lại để mở khoá đoạn video tiếp theo.'
                  : 'Chưa chính xác. Xem gợi ý giải thích bên dưới trước khi tiếp tục nhé.'}
            </strong>
            {question.explanation && (
              <p className="mt-1 mb-0 text-stone-700">{question.explanation}</p>
            )}
          </div>
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
        {!isRequired && !submitted && (
          <button
            type="button"
            onClick={onDismissOptional}
            className="cursor-pointer rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-100"
          >
            Bỏ qua &amp; xem tiếp
          </button>
        )}

        {submitted && !isCorrect && (
          <button
            type="button"
            onClick={() => {
              setSubmitted(false);
              setAnswer(prepared?.initialAnswer);
            }}
            className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-bold text-stone-700 hover:bg-stone-100"
          >
            <RotateCcw size={13} /> Thử lại câu này
          </button>
        )}

        {!submitted ? (
          <button
            type="button"
            onClick={() => setSubmitted(true)}
            className="cursor-pointer rounded-xl bg-[#7A1F24] px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#5E161A]"
          >
            Kiểm tra đáp án
          </button>
        ) : (
          canProceed && (
            <button
              type="button"
              onClick={() => onComplete(checkpoint.id)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-800"
            >
              <Play size={13} /> Tiếp tục phát video
            </button>
          )
        )}
      </div>
    </div>
  );
}

export interface InteractiveVideoBlockViewProps {
  block: VideoBlockData;
  sessionScopeKey: string;
}

export function InteractiveVideoBlockView({
  block,
  sessionScopeKey,
}: InteractiveVideoBlockViewProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const lastTimeRef = useRef<number>(block.startSeconds ?? 0);
  const dismissedOptionalRef = useRef<Set<string>>(new Set());

  const checkpoints = useMemo(() => sortVideoCheckpoints(block.checkpoints), [block.checkpoints]);
  const chapters = useMemo(() => sortVideoChapters(block.chapters), [block.chapters]);
  const resolvedSrc = resolveBackendAssetUrl(block.src) || block.src;
  const resolvedPoster = block.posterUrl ? resolveBackendAssetUrl(block.posterUrl) || block.posterUrl : undefined;

  const [completedIds, setCompletedIds] = useState<Set<string>>(() =>
    readCompletedVideoCheckpoints(sessionScopeKey, block.id),
  );
  const [activeCheckpoint, setActiveCheckpoint] = useState<VideoCheckpointItem | null>(null);
  const [lockNotice, setLockNotice] = useState<string | null>(null);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      setCompletedIds(readCompletedVideoCheckpoints(sessionScopeKey, block.id));
    });
    return () => window.cancelAnimationFrame(frame);
  }, [sessionScopeKey, block.id]);

  const resumePlayback = useCallback(() => {
    const el = videoRef.current;
    if (!el) return;
    void el.play().catch(() => {});
  }, []);

  const handleCompleteCheckpoint = useCallback(
    (checkpointId: string) => {
      const updated = saveCompletedVideoCheckpoint(sessionScopeKey, block.id, checkpointId);
      setCompletedIds(new Set(updated));
      setActiveCheckpoint(null);
      setLockNotice(null);
      resumePlayback();
    },
    [block.id, resumePlayback, sessionScopeKey],
  );

  const handleDismissOptional = useCallback(() => {
    if (activeCheckpoint) {
      dismissedOptionalRef.current.add(activeCheckpoint.id);
    }
    setActiveCheckpoint(null);
    resumePlayback();
  }, [activeCheckpoint, resumePlayback]);

  const jumpToSeconds = (targetSec: number) => {
    const el = videoRef.current;
    if (!el) return;
    const blocking = findBlockingRequiredCheckpoint(targetSec, checkpoints, completedIds);
    if (blocking) {
      el.currentTime = blocking.atSeconds;
      el.pause();
      setLockNotice(
        `Hãy hoàn thành mốc bắt buộc tại ${formatMediaTimestamp(blocking.atSeconds)} trước khi chuyển tới đoạn sau.`,
      );
      setActiveCheckpoint(blocking);
      return;
    }
    setLockNotice(null);
    el.currentTime = targetSec;
    lastTimeRef.current = targetSec;
  };

  const handleTimeUpdate = () => {
    const el = videoRef.current;
    if (!el || activeCheckpoint) return;
    const nowSec = el.currentTime;

    if (typeof block.endSeconds === 'number' && block.endSeconds > 0 && nowSec >= block.endSeconds) {
      el.pause();
      el.currentTime = block.endSeconds;
      lastTimeRef.current = block.endSeconds;
      return;
    }

    const effectiveCompleted = new Set([...completedIds, ...dismissedOptionalRef.current]);
    const hit = findTriggeredCheckpoint(nowSec, lastTimeRef.current, checkpoints, effectiveCompleted);
    lastTimeRef.current = nowSec;

    if (hit) {
      el.pause();
      setActiveCheckpoint(hit);
    }
  };

  const handleSeeking = () => {
    const el = videoRef.current;
    if (!el) return;
    const blocking = findBlockingRequiredCheckpoint(el.currentTime, checkpoints, completedIds);
    if (blocking) {
      el.currentTime = blocking.atSeconds;
      el.pause();
      lastTimeRef.current = blocking.atSeconds;
      setLockNotice(
        `Cần trả lời đúng câu hỏi bắt buộc tại ${formatMediaTimestamp(blocking.atSeconds)} trước khi tua tiếp.`,
      );
      setActiveCheckpoint(blocking);
    }
  };

  const handleResetProgress = () => {
    clearCompletedVideoCheckpoints(sessionScopeKey, block.id);
    dismissedOptionalRef.current.clear();
    setCompletedIds(new Set());
    setActiveCheckpoint(null);
    setLockNotice(null);
    if (videoRef.current) {
      const start = block.startSeconds ?? 0;
      videoRef.current.currentTime = start;
      lastTimeRef.current = start;
    }
  };

  const hasTrim =
    (typeof block.startSeconds === 'number' && block.startSeconds > 0) ||
    (typeof block.endSeconds === 'number' && block.endSeconds > 0);

  return (
    <div
      data-testid={`interactive-video-island-${block.id}`}
      className="not-prose my-6 space-y-3 rounded-2xl border border-[#E2D5B8] bg-[#FAF6EA] p-3.5 font-sans shadow-xs sm:p-4"
    >
      {(checkpoints.length > 0 || hasTrim) && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            {checkpoints.length > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#7A1F24]/10 px-2.5 py-1 font-bold text-[#7A1F24]">
                <Sparkles size={13} /> Video tương tác · Đã qua {completedIds.size}/
                {checkpoints.length} mốc
              </span>
            )}
            {hasTrim && (
              <span className="inline-flex items-center gap-1 rounded-full border border-[#D8C5A0] bg-white px-2.5 py-1 font-semibold text-stone-700">
                <Clock size={12} className="text-amber-700" /> Trích đoạn:{' '}
                {formatMediaTimestamp(block.startSeconds ?? 0)}
                {block.endSeconds ? ` – ${formatMediaTimestamp(block.endSeconds)}` : ' → hết'}
              </span>
            )}
          </div>
          {completedIds.size > 0 && (
            <button
              type="button"
              onClick={handleResetProgress}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-stone-600 hover:bg-stone-200/70 hover:text-[#7A1F24]"
            >
              <RotateCcw size={12} /> Làm lại các mốc
            </button>
          )}
        </div>
      )}

      <div className="overflow-hidden rounded-xl bg-black shadow-sm">
        <video
          ref={videoRef}
          controls
          playsInline
          preload="metadata"
          src={resolvedSrc}
          poster={resolvedPoster}
          onLoadedMetadata={() => {
            if (videoRef.current && block.startSeconds && block.startSeconds > 0) {
              videoRef.current.currentTime = block.startSeconds;
              lastTimeRef.current = block.startSeconds;
            }
          }}
          onTimeUpdate={handleTimeUpdate}
          onSeeking={handleSeeking}
          className="aspect-video w-full bg-black object-contain"
        />
      </div>

      {lockNotice && (
        <p className="m-0 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">
          {lockNotice}
        </p>
      )}

      {activeCheckpoint && (
        <CheckpointDialogCard
          key={activeCheckpoint.id}
          checkpoint={activeCheckpoint}
          onComplete={handleCompleteCheckpoint}
          onDismissOptional={handleDismissOptional}
        />
      )}

      {(chapters.length > 0 || checkpoints.length > 0) && (
        <div className="space-y-2 pt-1">
          {chapters.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
                Phân đoạn:
              </span>
              {chapters.map((ch) => (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => jumpToSeconds(ch.atSeconds)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#DECFA8] bg-white px-2.5 py-1 text-xs font-semibold text-[#2D1A10] transition hover:border-[#7A1F24] hover:text-[#7A1F24]"
                >
                  <span className="font-mono text-[11px] font-bold text-[#7A1F24]">
                    {formatMediaTimestamp(ch.atSeconds)}
                  </span>
                  <span>{ch.title}</span>
                </button>
              ))}
            </div>
          )}

          {checkpoints.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
                Mốc tương tác:
              </span>
              {checkpoints.map((cp, idx) => {
                const done = completedIds.has(cp.id);
                return (
                  <button
                    key={cp.id}
                    type="button"
                    onClick={() => {
                      jumpToSeconds(cp.atSeconds);
                      if (videoRef.current) videoRef.current.pause();
                      setActiveCheckpoint(cp);
                    }}
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11.5px] font-bold transition ${
                      done
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                        : 'border-[#D8C5A0] bg-white text-[#5C2A1E] hover:border-[#7A1F24]'
                    }`}
                  >
                    {done ? (
                      <CheckCircle2 size={12} className="text-emerald-600" />
                    ) : cp.kind === VideoCheckpointKind.QUIZ ? (
                      <HelpCircle size={12} className="text-[#7A1F24]" />
                    ) : (
                      <BookOpen size={12} className="text-amber-700" />
                    )}
                    <span>
                      Mốc {idx + 1} · {formatMediaTimestamp(cp.atSeconds)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {block.caption?.trim() && (
        <p className="m-0 text-center font-serif text-xs italic text-stone-600">{block.caption}</p>
      )}
    </div>
  );
}
