'use client';

import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Database,
  Lock,
  Play,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  QuizQuestionType,
  createDefaultQuestion,
  generateQuizId,
  type FillInBlankQuestion,
  type SingleChoiceQuestion,
  type TrueFalseQuestion,
} from '../../types/editor.types';
import {
  VideoCheckpointKind,
  type LessonQuizQuestion,
  type VideoCheckpointItem,
} from '../../types/block-builder.types';
import {
  formatMediaTimestamp,
  parseMediaTimestamp,
} from '../../utils/interactive-media.strategy';

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'] as const;

export enum CheckpointModeValue {
  SINGLE_CHOICE = 'SINGLE_CHOICE',
  TRUE_FALSE = 'TRUE_FALSE',
  FILL_IN_BLANK = 'FILL_IN_BLANK',
  NOTE = 'NOTE',
}

const CHECKPOINT_MODE_OPTIONS: ReadonlyArray<{
  value: CheckpointModeValue;
  label: string;
}> = [
  { value: CheckpointModeValue.SINGLE_CHOICE, label: 'Trắc nghiệm 1 đáp án' },
  { value: CheckpointModeValue.TRUE_FALSE, label: 'Đúng / Sai' },
  { value: CheckpointModeValue.FILL_IN_BLANK, label: 'Điền khuyết' },
  { value: CheckpointModeValue.NOTE, label: 'Thẻ chú giải sử liệu' },
];

const MODE_TO_QUIZ_TYPE: Partial<Record<CheckpointModeValue, QuizQuestionType>> = {
  [CheckpointModeValue.SINGLE_CHOICE]: QuizQuestionType.SINGLE_CHOICE,
  [CheckpointModeValue.TRUE_FALSE]: QuizQuestionType.TRUE_FALSE,
  [CheckpointModeValue.FILL_IN_BLANK]: QuizQuestionType.FILL_IN_BLANK,
};

function resolveCheckpointMode(item: VideoCheckpointItem): CheckpointModeValue {
  if (item.kind === VideoCheckpointKind.NOTE) return CheckpointModeValue.NOTE;
  const qType = item.question?.type;
  if (qType === QuizQuestionType.TRUE_FALSE) return CheckpointModeValue.TRUE_FALSE;
  if (qType === QuizQuestionType.FILL_IN_BLANK) return CheckpointModeValue.FILL_IN_BLANK;
  return CheckpointModeValue.SINGLE_CHOICE;
}

function summarizeCheckpoint(item: VideoCheckpointItem): string {
  if (item.kind === VideoCheckpointKind.NOTE) {
    return item.noteTitle?.trim() || item.noteBody?.trim() || 'Chú giải chưa có nội dung';
  }
  return item.question?.prompt?.trim() || 'Câu hỏi chưa có nội dung';
}

function TimestampInput({
  seconds,
  onChangeSeconds,
  ariaLabel,
}: {
  seconds: number;
  onChangeSeconds: (next: number) => void;
  ariaLabel: string;
}) {
  const [draft, setDraft] = useState(() => formatMediaTimestamp(seconds));

  return (
    <input
      type="text"
      value={draft}
      aria-label={ariaLabel}
      onClick={(e) => e.stopPropagation()}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        const parsed = parseMediaTimestamp(draft);
        if (parsed !== null) {
          onChangeSeconds(parsed);
          setDraft(formatMediaTimestamp(parsed));
        } else {
          setDraft(formatMediaTimestamp(seconds));
        }
      }}
      placeholder="MM:SS"
      className="w-16 rounded-md border border-slate-200 bg-white px-1.5 py-1 text-center font-mono text-xs font-bold text-slate-800 focus:border-amber-600 focus:outline-none"
    />
  );
}

function CompactVideoQuizForm({
  question,
  onChange,
}: {
  question: LessonQuizQuestion;
  onChange: (next: LessonQuizQuestion) => void;
}) {
  if (question.type === QuizQuestionType.TRUE_FALSE) {
    const tf = question as TrueFalseQuestion;
    return (
      <div className="space-y-2">
        <textarea
          rows={2}
          value={tf.prompt ?? ''}
          onChange={(e) => onChange({ ...tf, prompt: e.target.value })}
          placeholder="Nhập nhận định..."
          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-slate-900 focus:outline-none"
        />
        <div className="flex items-center gap-2 text-xs">
          <span className="font-semibold text-slate-500">Đáp án đúng:</span>
          {[true, false].map((val) => (
            <button
              key={String(val)}
              type="button"
              onClick={() => onChange({ ...tf, correctAnswer: val })}
              className={`cursor-pointer rounded-lg border px-3 py-1 font-bold transition ${
                Boolean(tf.correctAnswer) === val
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {val ? 'Đúng' : 'Sai'}
            </button>
          ))}
        </div>
        <input
          type="text"
          value={tf.explanation ?? ''}
          onChange={(e) => onChange({ ...tf, explanation: e.target.value })}
          placeholder="Giải thích đáp án (tùy chọn)"
          className="w-full rounded-lg border border-dashed border-slate-200 bg-white px-2.5 py-1.5 text-[11px] text-slate-600 focus:border-amber-600 focus:outline-none"
        />
      </div>
    );
  }

  if (question.type === QuizQuestionType.FILL_IN_BLANK) {
    const fib = question as FillInBlankQuestion;
    return (
      <div className="space-y-2">
        <textarea
          rows={2}
          value={fib.prompt ?? ''}
          onChange={(e) => onChange({ ...fib, prompt: e.target.value })}
          placeholder="Câu hỏi điền khuyết (dùng ____)"
          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-slate-900 focus:outline-none"
        />
        <input
          type="text"
          value={(fib.acceptedAnswers || []).join(', ')}
          onChange={(e) =>
            onChange({
              ...fib,
              acceptedAnswers: e.target.value
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean),
            })
          }
          placeholder="Đáp án đúng (cách bởi dấu phẩy)"
          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-slate-900 focus:outline-none"
        />
        <input
          type="text"
          value={fib.explanation ?? ''}
          onChange={(e) => onChange({ ...fib, explanation: e.target.value })}
          placeholder="Giải thích đáp án (tùy chọn)"
          className="w-full rounded-lg border border-dashed border-slate-200 bg-white px-2.5 py-1.5 text-[11px] text-slate-600 focus:border-amber-600 focus:outline-none"
        />
      </div>
    );
  }

  const sc = question as SingleChoiceQuestion;
  const options = sc.options || [];

  const selectCorrect = (optionId: string) => {
    onChange({
      ...sc,
      options: options.map((opt) => ({ ...opt, isCorrect: opt.id === optionId })),
    });
  };

  const updateOptionText = (optionId: string, text: string) => {
    onChange({
      ...sc,
      options: options.map((opt) => (opt.id === optionId ? { ...opt, text } : opt)),
    });
  };

  const addOption = () => {
    if (options.length >= OPTION_LETTERS.length) return;
    onChange({
      ...sc,
      options: [...options, { id: generateQuizId('opt'), text: '', isCorrect: false }],
    });
  };

  const removeOption = (optionId: string) => {
    if (options.length <= 2) return;
    const remaining = options.filter((o) => o.id !== optionId);
    if (!remaining.some((o) => Boolean(o.isCorrect)) && remaining[0]) {
      remaining[0] = { ...remaining[0], isCorrect: true };
    }
    onChange({ ...sc, options: remaining });
  };

  return (
    <div className="space-y-2">
      <textarea
        rows={2}
        value={sc.prompt ?? ''}
        onChange={(e) => onChange({ ...sc, prompt: e.target.value })}
        placeholder="Nhập câu hỏi..."
        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-slate-900 focus:outline-none"
      />
      <div className="space-y-1.5">
        {options.map((opt, i) => {
          const isOptionCorrect = Boolean(opt.isCorrect);
          return (
            <div key={opt.id || `opt-${i}`} className="flex items-center gap-1.5">
              <input
                type="radio"
                name={`vid-q-${sc.id}`}
                checked={isOptionCorrect}
                onChange={() => selectCorrect(opt.id)}
                aria-label={`Chọn phương án ${OPTION_LETTERS[i] ?? i + 1} là đáp án đúng`}
                className="h-3.5 w-3.5 shrink-0 cursor-pointer accent-emerald-600"
              />
              <span className="w-4 shrink-0 text-[11px] font-bold text-slate-500">
                {OPTION_LETTERS[i] ?? i + 1}.
              </span>
              <input
                type="text"
                value={opt.text ?? ''}
                onChange={(e) => updateOptionText(opt.id, e.target.value)}
                placeholder={`Phương án ${OPTION_LETTERS[i] ?? i + 1}`}
                className={`min-w-0 flex-1 rounded-lg border px-2.5 py-1 text-xs focus:outline-none ${
                  isOptionCorrect
                    ? 'border-emerald-300 bg-emerald-50/40 font-medium text-slate-900 focus:border-emerald-600'
                    : 'border-slate-200 bg-white text-slate-800 focus:border-slate-900'
                }`}
              />
              {options.length > 2 && (
                <button
                  type="button"
                  onClick={() => removeOption(opt.id)}
                  aria-label="Xóa phương án"
                  className="cursor-pointer p-1 text-slate-400 hover:text-rose-600"
                >
                  <X size={12} />
                </button>
              )}
            </div>
          );
        })}
        {options.length < OPTION_LETTERS.length && (
          <button
            type="button"
            onClick={addOption}
            className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-blue-700 hover:underline"
          >
            <Plus size={11} /> Thêm phương án
          </button>
        )}
      </div>
      <input
        type="text"
        value={sc.explanation ?? ''}
        onChange={(e) => onChange({ ...sc, explanation: e.target.value })}
        placeholder="Giải thích đáp án (tùy chọn)"
        className="w-full rounded-lg border border-dashed border-slate-200 bg-white px-2.5 py-1.5 text-[11px] text-slate-600 focus:border-amber-600 focus:outline-none"
      />
    </div>
  );
}

export function VideoCheckpointAccordionRow({
  item,
  index,
  isExpanded,
  onToggleExpand,
  onUpdate,
  onRemove,
  onSeekPreview,
  onOpenBank,
}: {
  item: VideoCheckpointItem;
  index: number;
  isExpanded: boolean;
  onToggleExpand: () => void;
  onUpdate: (updates: Partial<VideoCheckpointItem>) => void;
  onRemove: () => void;
  onSeekPreview: (sec: number) => void;
  onOpenBank: () => void;
}) {
  const modeValue = resolveCheckpointMode(item);
  const activeQuestion =
    item.question ?? createDefaultQuestion(QuizQuestionType.SINGLE_CHOICE);
  const isQuiz = item.kind === VideoCheckpointKind.QUIZ;

  const handleModeChange = (nextMode: CheckpointModeValue) => {
    if (nextMode === CheckpointModeValue.NOTE) {
      onUpdate({ kind: VideoCheckpointKind.NOTE });
      return;
    }
    const targetType = MODE_TO_QUIZ_TYPE[nextMode] ?? QuizQuestionType.SINGLE_CHOICE;
    if (item.kind === VideoCheckpointKind.QUIZ && activeQuestion.type === targetType) return;
    const fresh = createDefaultQuestion(targetType);
    onUpdate({
      kind: VideoCheckpointKind.QUIZ,
      question: { ...fresh, prompt: activeQuestion.prompt },
    });
  };

  return (
    <div
      data-testid={`video-checkpoint-editor-${index}`}
      className={`rounded-xl border transition ${
        isExpanded
          ? 'border-amber-300 bg-[#FFFCF7] shadow-2xs'
          : 'border-slate-200 bg-white hover:border-slate-300'
      }`}
    >
      <div
        onClick={onToggleExpand}
        className="flex cursor-pointer items-center gap-2 px-3 py-2 text-xs"
      >
        <span className="text-slate-400">
          {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
        </span>
        <span className="shrink-0 rounded-md bg-stone-900 px-1.5 py-0.5 font-mono text-[11px] font-bold text-white">
          {formatMediaTimestamp(item.atSeconds)}
        </span>
        <span
          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
            isQuiz ? 'bg-[#7A1F24]/10 text-[#7A1F24]' : 'bg-amber-100 text-amber-900'
          }`}
        >
          {isQuiz ? 'Câu hỏi' : 'Chú giải'}
        </span>
        <span className="min-w-0 flex-1 truncate font-medium text-slate-700">
          {summarizeCheckpoint(item)}
        </span>
        {isQuiz && item.requiredToContinue && (
          <Lock size={12} className="shrink-0 text-amber-700" aria-label="Bắt buộc trả lời đúng" />
        )}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSeekPreview(item.atSeconds);
          }}
          title="Tua video tới mốc này"
          className="cursor-pointer rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-800"
        >
          <Play size={12} />
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          aria-label={`Xóa mốc ${index + 1}`}
          className="cursor-pointer rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
        >
          <Trash2 size={13} />
        </button>
      </div>

      {isExpanded && (
        <div className="space-y-2.5 border-t border-amber-200/70 px-3 py-2.5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <TimestampInput
                key={`${item.id}-${item.atSeconds}`}
                seconds={item.atSeconds}
                ariaLabel={`Thời điểm mốc ${index + 1}`}
                onChangeSeconds={(atSeconds) => onUpdate({ atSeconds })}
              />
              <div
                role="group"
                aria-label={`Loại mốc ${index + 1}`}
                className="flex flex-wrap gap-1.5"
              >
                {CHECKPOINT_MODE_OPTIONS.map((opt) => {
                  const isActive = modeValue === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => handleModeChange(opt.value)}
                      className={`cursor-pointer rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                        isActive
                          ? 'border-[#7A1F24] bg-[#7A1F24] text-white shadow-2xs'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
              {isQuiz && (
                <button
                  type="button"
                  onClick={onOpenBank}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Database size={12} /> Ngân hàng
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={onToggleExpand}
              className="shrink-0 cursor-pointer rounded-md px-2 py-1 text-[11px] font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-800"
            >
              Thu gọn
            </button>
          </div>

          {isQuiz ? (
            <>
              <CompactVideoQuizForm
                question={activeQuestion}
                onChange={(nextQ) => onUpdate({ question: nextQ })}
              />
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11.5px] font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={Boolean(item.requiredToContinue)}
                  onChange={(e) => onUpdate({ requiredToContinue: e.target.checked })}
                  className="rounded border-slate-300 accent-[#7A1F24]"
                />
                <Lock size={12} className="text-amber-700" />
                <span>Bắt buộc trả lời đúng để xem tiếp</span>
              </label>
            </>
          ) : (
            <div className="space-y-2">
              <input
                type="text"
                value={item.noteTitle || ''}
                onChange={(e) => onUpdate({ noteTitle: e.target.value })}
                placeholder="Tiêu đề chú giải"
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 focus:border-slate-900 focus:outline-none"
              />
              <textarea
                rows={2}
                value={item.noteBody || ''}
                onChange={(e) => onUpdate({ noteBody: e.target.value })}
                placeholder="Nội dung chú giải ngắn..."
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-slate-900 focus:outline-none"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
