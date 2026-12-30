'use client';

import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ExternalLink,
  HelpCircle,
  Lock,
  Play,
  RotateCcw,
  Sparkles,
  VideoOff,
  XCircle,
} from 'lucide-react';
import { getSafeExternalHref } from '@/utils/common';
import { normalizeVideoEmbedUrl } from '@/features/lessons/plugins/block-plugin.registry';
import { isPublicExternalMediaUrl } from '@/features/lessons/plugins/media-block-html.util';
import { QuestionBody } from './HubLessonQuiz';
import { MoveDirection } from '@/features/lessons/components/quiz/QuizQuestionEditors';
import {
  prepareQuizSessionForLearner,
  type UserQuizAnswer,
} from '../../strategies/public-curriculum.strategies';
import {
  QUIZ_QUESTION_TYPE_META,
  QuizQuestionType,
  type QuizQuestion,
} from '@/types/quiz.types';
import {
  VideoCheckpointKind,
  type VideoBlockData,
  type VideoCheckpointItem,
} from '@/features/lessons/types/block-builder.types';
import { isLessonAnswerCorrect } from '@/features/lessons/utils/lesson-quiz.util';
import {
  formatMediaTimestamp,
  sortVideoCheckpoints,
} from '@/features/lessons/utils/interactive-media.strategy';

function stripPlainText(raw?: string | null): string {
  if (!raw) return '';
  return raw
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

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

export interface CheckpointDialogCardProps {
  checkpoint: VideoCheckpointItem;
  onComplete: (checkpointId: string) => void;
  onDismissOptional: () => void;
}

export function CheckpointDialogCard({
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
          <p className="mt-2 mb-0 whitespace-pre-line text-sm leading-relaxed text-stone-700">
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

export function VideoLoadFallback({ sourceUrl }: { sourceUrl?: string | null }) {
  const safeHref = isPublicExternalMediaUrl(sourceUrl) ? getSafeExternalHref(sourceUrl) : null;
  return (
    <div
      role="status"
      data-testid="video-load-fallback"
      className="flex aspect-video w-full flex-col items-center justify-center gap-2.5 bg-[#FAF5E8] px-6 py-8 text-center text-[#5C4A3A]"
    >
      <span className="grid size-12 place-items-center rounded-full border border-[#DECFA8] bg-white text-[#7A1F24] shadow-2xs">
        <VideoOff size={22} aria-hidden="true" />
      </span>
      <p className="m-0 text-sm font-bold text-[#2D1A10]">Không thể tải nguồn video</p>
      {safeHref ? (
        <a
          href={safeHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#DECFA8] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#7A1F24] transition hover:border-[#7A1F24] hover:bg-[#FFFBF2]"
        >
          <ExternalLink size={13} aria-hidden="true" /> Mở nguồn video gốc
        </a>
      ) : (
        <p className="m-0 max-w-sm text-xs text-[#6B5A48]">
          Video tạm thời không khả dụng. Vui lòng thử tải lại trang.
        </p>
      )}
    </div>
  );
}

function resolveCheckpointOutlinePreview(cp: VideoCheckpointItem): {
  title: string;
  body: string;
  typeTag?: string;
} {
  if (cp.kind === VideoCheckpointKind.NOTE) {
    return {
      title: stripPlainText(cp.noteTitle) || 'Điểm nhấn lịch sử',
      body: stripPlainText(cp.noteBody),
    };
  }
  const q = cp.question;
  if (!q) {
    return { title: 'Câu hỏi kiểm tra', body: '' };
  }
  const typeTag = q.type ? QUIZ_QUESTION_TYPE_META[q.type]?.shortLabel : undefined;
  let body = '';
  if (
    (q.type === QuizQuestionType.SINGLE_CHOICE || q.type === QuizQuestionType.MULTIPLE_CHOICE) &&
    Array.isArray(q.options)
  ) {
    body = q.options
      .map((opt) => stripPlainText(opt.text))
      .filter(Boolean)
      .join(' · ');
  } else if (q.type === QuizQuestionType.TRUE_FALSE) {
    body = 'Lựa chọn: Đúng / Sai';
  } else if (q.type === QuizQuestionType.ORDERING && Array.isArray(q.items)) {
    body = q.items
      .map((it) => stripPlainText(it.label))
      .filter(Boolean)
      .join(' → ');
  } else if (q.type === QuizQuestionType.FILL_IN_BLANK) {
    body = 'Điền đáp án ngắn';
  }
  return {
    title: stripPlainText(q.prompt) || 'Câu hỏi kiểm tra',
    body,
    typeTag,
  };
}

export interface VideoInteractiveOutlineProps {
  checkpoints: readonly VideoCheckpointItem[];
  completedIds?: ReadonlySet<string>;
  playable?: boolean;
  onSelectCheckpoint?: (checkpoint: VideoCheckpointItem) => void;
}

/** Danh sách tóm tắt các mốc tương tác ngay dưới player để xem nhanh trong Preview và Diff trực quan. */
export function VideoInteractiveOutline({
  checkpoints,
  completedIds,
  playable = false,
  onSelectCheckpoint,
}: VideoInteractiveOutlineProps) {
  if (checkpoints.length === 0) return null;

  return (
    <section
      data-testid="video-interactive-outline"
      aria-label="Danh sách mốc tương tác trong video"
      className="border-t border-[#EDE3CE] bg-[#FAF6EC]/65 px-4 py-3"
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <h4 className="m-0 !text-[11.5px] font-bold uppercase tracking-wide text-[#5C4A3A]">
          Mốc tương tác trong video ({checkpoints.length})
        </h4>
      </div>

      <ul className="m-0 list-none space-y-2 p-0">
        {checkpoints.map((cp) => {
          const isQuiz = cp.kind === VideoCheckpointKind.QUIZ;
          const isDone = Boolean(completedIds?.has(cp.id));
          const preview = resolveCheckpointOutlinePreview(cp);
          const timeLabel = formatMediaTimestamp(cp.atSeconds);

          return (
            <li
              key={cp.id}
              data-testid={`video-outline-item-${cp.id}`}
              className="flex flex-col gap-1.5 rounded-xl border border-[#E6DAC1] bg-[#FFFCF5] px-3 py-2 sm:flex-row sm:items-start sm:justify-between sm:gap-3"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex shrink-0 items-center rounded-md bg-stone-800 px-1.5 py-0.5 font-mono !text-[11px] font-bold tabular-nums text-[#FFFCF5]">
                    {timeLabel}
                  </span>
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 !text-[10.5px] font-bold ${
                      isQuiz
                        ? 'bg-[#7A1F24]/10 text-[#7A1F24]'
                        : 'bg-amber-100 text-amber-900'
                    }`}
                  >
                    {isQuiz ? <HelpCircle size={11} /> : <BookOpen size={11} />}
                    {isQuiz ? 'Câu hỏi' : 'Chú giải'}
                  </span>
                  {preview.typeTag && (
                    <span className="rounded-full border border-[#DECFA8] bg-white px-1.5 py-0.5 !text-[10px] font-semibold text-stone-600">
                      {preview.typeTag}
                    </span>
                  )}
                  {cp.requiredToContinue && (
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-rose-100 px-1.5 py-0.5 !text-[10px] font-bold text-rose-800">
                      <Lock size={10} /> Bắt buộc
                    </span>
                  )}
                  {isDone && (
                    <CheckCircle2
                      size={13}
                      aria-label="Đã hoàn thành"
                      className="shrink-0 text-emerald-600"
                    />
                  )}
                </div>

                <p className="m-0 !text-[12.5px] font-bold !leading-snug text-[#2D1A10]">
                  {preview.title}
                </p>
                {preview.body && (
                  <p className="m-0 line-clamp-2 !text-[11.5px] !leading-relaxed text-stone-600">
                    {preview.body}
                  </p>
                )}
              </div>

              {playable && onSelectCheckpoint && (
                <button
                  type="button"
                  onClick={() => onSelectCheckpoint(cp)}
                  aria-label={`Tua tới mốc ${timeLabel}`}
                  className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-1 self-start rounded-lg border border-[#DECFA8] bg-white px-2.5 py-1 !text-[11px] font-bold text-[#7A1F24] transition hover:border-[#7A1F24] hover:bg-[#FCF3F3]"
                >
                  <Play size={11} /> {timeLabel}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function ExternalEmbedVideoView({ block }: { block: VideoBlockData }) {
  const embedUrl = normalizeVideoEmbedUrl(block.src);
  const safeEmbedUrl = getSafeExternalHref(embedUrl);
  const caption = block.caption?.trim();
  const checkpoints = useMemo(() => sortVideoCheckpoints(block.checkpoints), [block.checkpoints]);

  return (
    <div
      data-interactive-video=""
      data-testid={`interactive-video-island-${block.id}`}
      className="not-prose my-6 overflow-hidden rounded-2xl border border-[#DFD1B4] bg-[#FFFCF5] font-sans shadow-xs"
    >
      {caption && (
        <div className="flex items-center gap-2 border-b border-[#EDE3CE] bg-[#FAF5E8]/85 px-4 py-2.5">
          <Sparkles size={14} className="shrink-0 text-[#7A1F24]" />
          <span className="truncate !text-[13px] font-bold !leading-snug text-[#2D1A10]">
            {caption}
          </span>
        </div>
      )}
      {safeEmbedUrl ? (
        <div className="aspect-video w-full bg-black">
          <iframe
            src={safeEmbedUrl}
            title={caption || 'Video tư liệu lịch sử'}
            className="h-full w-full border-0"
            allowFullScreen
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          />
        </div>
      ) : (
        <VideoLoadFallback sourceUrl={block.src} />
      )}
      {checkpoints.length > 0 && <VideoInteractiveOutline checkpoints={checkpoints} />}
    </div>
  );
}
