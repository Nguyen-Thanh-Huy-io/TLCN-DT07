'use client';

import React from 'react';
import { ArrowDown, ArrowUp, Check, X } from 'lucide-react';
import {
  QuizQuestion,
  QuizQuestionType,
  SingleChoiceQuestion,
  MultipleChoiceQuestion,
  TrueFalseQuestion,
  OrderingQuestion,
  MatchingQuestion,
  FillInBlankQuestion,
  PassageGroupQuestion,
} from '@/features/lessons/types/editor.types';
import type { UserQuizAnswer } from '../../strategies/public-curriculum.strategies';
import { HubButton } from './HubReaderParts';

interface QuestionProps {
  question: QuizQuestion;
  answer: UserQuizAnswer | undefined;
  submitted: boolean;
  startNumber?: number;
  setAnswer: (questionId: string, answer: UserQuizAnswer) => void;
  moveOrderingItem: (questionId: string, fromIdx: number, direction: 'UP' | 'DOWN') => void;
}

interface FlexibleLabelEntity {
  label?: string;
  text?: string;
  content?: string;
  name?: string;
}

function resolveEntityLabel(item: unknown, fallback = ''): string {
  if (!item || typeof item !== 'object') return fallback;
  const target = item as FlexibleLabelEntity;
  return target.label || target.text || target.content || target.name || fallback;
}

const OPTION_BASE = 'flex w-full items-center gap-3 rounded-xl border p-4 text-left text-sm font-medium transition';
const OPTION_CORRECT_STYLE = 'border-lh-brand bg-lh-brand-soft text-lh-brand font-semibold';
const OPTION_WRONG_STYLE = 'border-lh-red bg-lh-red-soft text-lh-red';
const OPTION_UNSELECTED_SUBMITTED = 'border-lh-line text-lh-muted opacity-70';

function resolveChoiceStateClass(selected: boolean, isCorrect: boolean, submitted: boolean): string {
  if (!submitted) {
    return selected
      ? 'border-lh-brand bg-lh-brand-soft/60 text-lh-ink font-semibold'
      : 'border-lh-line text-lh-ink hover:border-lh-brand/30 hover:bg-lh-surface-2';
  }
  if (isCorrect) return OPTION_CORRECT_STYLE;
  if (selected) return OPTION_WRONG_STYLE;
  return OPTION_UNSELECTED_SUBMITTED;
}

function resolveOptionBadgeClass(selected: boolean, isCorrect: boolean, submitted: boolean): string {
  if (!submitted) {
    return selected ? 'border-lh-brand bg-lh-brand text-white' : 'border-lh-line bg-white';
  }
  if (isCorrect) return 'border-lh-brand bg-lh-brand text-white';
  if (selected) return 'border-lh-red bg-lh-red text-white';
  return 'border-lh-line bg-white';
}

function renderOptionIconOrLetter(
  idx: number,
  isMulti: boolean,
  selected: boolean,
  isCorrect: boolean,
  submitted: boolean,
) {
  if (submitted) {
    if (isCorrect) return <Check className="size-4" />;
    if (selected) return <X className="size-4" />;
    return String.fromCharCode(65 + idx);
  }
  if (isMulti && selected) {
    return <Check className="size-3.5" />;
  }
  return String.fromCharCode(65 + idx);
}

function ChoiceQuestionBody({
  question: q,
  answer,
  submitted,
  setAnswer,
}: Omit<QuestionProps, 'moveOrderingItem' | 'question'> & {
  question: SingleChoiceQuestion | MultipleChoiceQuestion;
}) {
  const isMulti = q.type === QuizQuestionType.MULTIPLE_CHOICE;
  const selectedIds = Array.isArray(answer)
    ? (answer as string[])
    : typeof answer === 'string' && answer
      ? [answer]
      : [];

  const handleSelectOption = (optId: string) => {
    if (!isMulti) {
      setAnswer(q.id, optId);
      return;
    }
    const next = selectedIds.includes(optId)
      ? selectedIds.filter((id) => id !== optId)
      : [...selectedIds, optId];
    setAnswer(q.id, next);
  };

  return (
    <div className="mt-5 space-y-3">
      {isMulti && (
        <p className="text-xs font-medium text-lh-muted italic">
          (Có thể chọn nhiều đáp án đúng)
        </p>
      )}
      {q.options
        .filter((opt) => Boolean(opt.text && opt.text.trim()))
        .map((opt, idx) => {
        const selected = selectedIds.includes(opt.id);
        const isCorrect = Boolean(opt.isCorrect);
        const state = resolveChoiceStateClass(selected, isCorrect, submitted);
        const badgeBg = resolveOptionBadgeClass(selected, isCorrect, submitted);

        return (
          <button
            key={opt.id}
            type="button"
            disabled={submitted}
            onClick={() => handleSelectOption(opt.id)}
            className={`${OPTION_BASE} cursor-pointer ${state}`}
          >
            <span
              className={`grid size-7 shrink-0 place-items-center ${
                isMulti ? 'rounded-md' : 'rounded-full'
              } border text-xs font-bold ${badgeBg}`}
            >
              {renderOptionIconOrLetter(idx, isMulti, selected, isCorrect, submitted)}
            </span>
            <span className="flex-1 text-left">
              {resolveEntityLabel(opt)}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function TrueFalseQuestionBody({
  question: q,
  answer,
  submitted,
  setAnswer,
}: Omit<QuestionProps, 'moveOrderingItem' | 'question'> & {
  question: TrueFalseQuestion;
}) {
  const choices = [
    { value: true, label: 'Đúng' },
    { value: false, label: 'Sai' },
  ];

  return (
    <div className="mt-5 grid max-w-md grid-cols-2 gap-3">
      {choices.map((choice) => {
        const selected = answer === choice.value;
        const isRightChoice = q.correctAnswer === choice.value;
        const state = submitted
          ? isRightChoice
            ? OPTION_CORRECT_STYLE
            : selected
              ? 'border-lh-red bg-lh-red-soft text-lh-red font-semibold'
              : OPTION_UNSELECTED_SUBMITTED
          : selected
            ? 'border-lh-brand bg-lh-brand text-white font-semibold'
            : 'border-lh-line text-lh-ink hover:bg-lh-surface-2';

        return (
          <button
            key={choice.label}
            type="button"
            disabled={submitted}
            onClick={() => setAnswer(q.id, choice.value)}
            className={`${OPTION_BASE} cursor-pointer justify-center ${state}`}
          >
            {submitted && isRightChoice && <Check className="size-4 shrink-0" />}
            {submitted && selected && !isRightChoice && <X className="size-4 shrink-0" />}
            <span>{choice.label}</span>
          </button>
        );
      })}
    </div>
  );
}

function FillBlankQuestionBody({
  question: q,
  answer,
  submitted,
  setAnswer,
}: Omit<QuestionProps, 'moveOrderingItem' | 'question'> & {
  question: FillInBlankQuestion;
}) {
  return (
    <input
      type="text"
      disabled={submitted}
      value={typeof answer === 'string' ? answer : ''}
      onChange={(e) => setAnswer(q.id, e.target.value)}
      placeholder="Nhập câu trả lời của bạn..."
      className="mt-5 h-11 w-full max-w-md rounded-xl border border-lh-line bg-lh-surface px-4 text-sm text-lh-ink outline-none focus:border-lh-brand/50 focus:ring-2 focus:ring-lh-brand/10"
    />
  );
}

function OrderingQuestionBody({
  question: q,
  answer,
  submitted,
  setAnswer,
  moveOrderingItem,
}: Omit<QuestionProps, 'question'> & {
  question: OrderingQuestion;
}) {
  const order = Array.isArray(answer) ? (answer as string[]) : q.items.map((i) => i.id);

  const handleReorderDragDrop = (fromIdx: number, toIdx: number) => {
    if (submitted || fromIdx === toIdx || toIdx < 0 || toIdx >= order.length) return;
    const next = [...order];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    setAnswer(q.id, next);
  };

  return (
    <div className="mt-5 space-y-2">
      <p className="text-xs font-medium text-lh-muted italic">
        (Kéo thả hoặc dùng mũi tên để xếp từ sớm đến muộn)
      </p>
      {order.map((itemId, idx) => {
        const isPositionCorrect = submitted && q.correctOrder[idx] === itemId;
        const rowState = submitted
          ? isPositionCorrect
            ? OPTION_CORRECT_STYLE
            : OPTION_WRONG_STYLE
          : 'border-lh-line bg-lh-surface text-lh-ink cursor-grab active:cursor-grabbing hover:border-lh-brand/40';

        const item = q.items.find((i) => i.id === itemId);

        return (
          <div
            key={itemId}
            draggable={!submitted}
            onDragStart={(e) => {
              e.dataTransfer.setData('text/plain', String(idx));
            }}
            onDragOver={(e) => {
              if (!submitted) e.preventDefault();
            }}
            onDrop={(e) => {
              e.preventDefault();
              const fromIdx = Number(e.dataTransfer.getData('text/plain'));
              if (!Number.isNaN(fromIdx)) {
                handleReorderDragDrop(fromIdx, idx);
              }
            }}
            className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm transition ${rowState}`}
          >
            <span className="flex items-center gap-3">
              <span
                className={`grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold ${
                  submitted
                    ? isPositionCorrect
                      ? 'bg-lh-brand text-white'
                      : 'bg-lh-red text-white'
                    : 'bg-lh-surface-2 text-lh-brand'
                }`}
              >
                {submitted ? (
                  isPositionCorrect ? (
                    <Check className="size-4" />
                  ) : (
                    <X className="size-4" />
                  )
                ) : (
                  idx + 1
                )}
              </span>
              <span>
                {resolveEntityLabel(item, itemId)}
              </span>
            </span>
            {!submitted && (
              <span className="flex gap-1 shrink-0">
                <HubButton
                  variant="outline"
                  className="size-8 p-0"
                  disabled={idx === 0}
                  onClick={() => moveOrderingItem(q.id, idx, 'UP')}
                  aria-label="Đưa lên"
                >
                  <ArrowUp className="size-4" />
                </HubButton>
                <HubButton
                  variant="outline"
                  className="size-8 p-0"
                  disabled={idx === order.length - 1}
                  onClick={() => moveOrderingItem(q.id, idx, 'DOWN')}
                  aria-label="Đưa xuống"
                >
                  <ArrowDown className="size-4" />
                </HubButton>
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

function MatchingQuestionBody({
  question: q,
  answer,
  submitted,
  setAnswer,
}: Omit<QuestionProps, 'moveOrderingItem' | 'question'> & {
  question: MatchingQuestion;
}) {
  const pairs =
    answer && typeof answer === 'object' && !Array.isArray(answer)
      ? (answer as Record<string, string>)
      : {};
  const correctPairMap = new Map(q.correctPairs.map((p) => [p.leftId, p.rightId]));

  return (
    <div className="mt-5 space-y-2.5">
      <p className="text-xs font-medium text-lh-muted italic">
        (Chọn vế bên phải ghép với từng mục bên trái)
      </p>
      {q.leftItems.map((left, idx) => {
        const selectedRightId = pairs[left.id] || '';
        const isPairCorrect =
          submitted && Boolean(selectedRightId) && correctPairMap.get(left.id) === selectedRightId;
        const rowState = submitted
          ? isPairCorrect
            ? 'border-lh-brand bg-lh-brand-soft/60 text-lh-brand'
            : 'border-lh-red bg-lh-red-soft/60 text-lh-red'
          : 'border-lh-line bg-lh-surface';

        return (
          <div
            key={left.id}
            className={`grid grid-cols-[minmax(0,1fr)] gap-2 rounded-xl border p-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:items-center transition ${rowState}`}
          >
            <span className="flex min-w-0 items-center gap-2.5 text-sm font-medium text-lh-ink">
              <span
                className={`grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold ${
                  submitted
                    ? isPairCorrect
                      ? 'bg-lh-brand text-white'
                      : 'bg-lh-red text-white'
                    : 'bg-lh-surface-2 text-lh-brand'
                }`}
              >
                {submitted ? (
                  isPairCorrect ? (
                    <Check className="size-3.5" />
                  ) : (
                    <X className="size-3.5" />
                  )
                ) : (
                  idx + 1
                )}
              </span>
              <span>{resolveEntityLabel(left, left.id)}</span>
            </span>
            <span className="hidden text-lh-muted sm:inline">↔</span>
            <select
              disabled={submitted}
              value={selectedRightId}
              onChange={(e) => setAnswer(q.id, { ...pairs, [left.id]: e.target.value })}
              className="h-10 w-full min-w-0 truncate rounded-xl border border-lh-line bg-lh-surface-2 px-3 text-sm text-lh-ink outline-none"
            >
              <option value="">— Chọn vế ghép —</option>
              {q.rightItems.map((right) => (
                <option key={right.id} value={right.id}>
                  {resolveEntityLabel(right, right.id)}
                </option>
              ))}
            </select>
          </div>
        );
      })}
    </div>
  );
}

function PassageGroupQuestionBody({
  question: q,
  answer,
  submitted,
  startNumber,
  setAnswer,
}: Omit<QuestionProps, 'moveOrderingItem' | 'question'> & {
  question: PassageGroupQuestion;
}) {
  const ansMap: Record<string, string | boolean> =
    answer && typeof answer === 'object' && !Array.isArray(answer)
      ? (answer as Record<string, string | boolean>)
      : {};

  const updateSubAnswer = (subId: string, val: string | boolean) => {
    setAnswer(q.id, { ...ansMap, [subId]: val });
  };

  return (
    <div className="mt-4 space-y-4">
      {q.passageSource && (
        <div className="rounded-lg border-l-4 border-[#B8893F] bg-[#FAF6EA] px-3.5 py-2 text-xs font-medium text-[#6B4E25]">
          Nguồn tư liệu: <strong>{q.passageSource}</strong>
        </div>
      )}

      <div className="space-y-3.5 border-t border-stone-200/80 pt-3.5">
        {q.subQuestions.map((sub, idx) => {
          const subAns = ansMap[sub.id];
          const isSubCorrect = submitted
            ? sub.type === QuizQuestionType.SINGLE_CHOICE
              ? sub.options.some((opt) => opt.isCorrect && opt.id === subAns)
              : subAns === sub.correctAnswer
            : undefined;
          const letter = String.fromCharCode(97 + idx);
          const numbered = startNumber !== undefined;

          return (
            <div
              key={sub.id}
              id={`question-sub-${sub.id}`}
              className="scroll-mt-24 rounded-xl border border-stone-200/90 bg-white p-4 shadow-2xs"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-semibold text-stone-900 leading-snug">
                  <span
                    className={`mr-1.5 inline-flex items-center justify-center rounded-md text-xs font-bold ${
                      numbered
                        ? 'h-6 min-w-6 bg-[#8B261E] px-1.5 text-white'
                        : 'bg-amber-100 px-1.5 py-0.5 text-amber-900'
                    }`}
                  >
                    {numbered ? startNumber + idx : `${letter})`}
                  </span>
                  {sub.prompt}
                </p>
                {submitted && isSubCorrect !== undefined && (
                  <span
                    className={`shrink-0 inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-bold ${
                      isSubCorrect
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-rose-100 text-rose-800'
                    }`}
                  >
                    {isSubCorrect ? <Check className="size-3" /> : <X className="size-3" />}
                    {isSubCorrect ? 'Đúng' : 'Sai'}
                  </span>
                )}
              </div>

              {sub.type === QuizQuestionType.SINGLE_CHOICE ? (
                <div className="mt-3 space-y-2">
                  {sub.options
                    .filter((opt) => Boolean(opt.text && opt.text.trim()))
                    .map((opt, optIdx) => {
                      const selected = subAns === opt.id;
                      const isRight = Boolean(opt.isCorrect);
                      const state = resolveChoiceStateClass(selected, isRight, submitted);
                      const badgeBg = resolveOptionBadgeClass(selected, isRight, submitted);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={submitted}
                          onClick={() => updateSubAnswer(sub.id, opt.id)}
                          className={`flex w-full items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-left text-xs sm:text-sm font-medium transition cursor-pointer ${state}`}
                        >
                          <span
                            className={`grid size-6 shrink-0 place-items-center rounded-full border text-[11px] font-bold ${badgeBg}`}
                          >
                            {renderOptionIconOrLetter(optIdx, false, selected, isRight, submitted)}
                          </span>
                          <span className="flex-1 text-left">{resolveEntityLabel(opt)}</span>
                        </button>
                      );
                    })}
                </div>
              ) : (
                <div className="mt-3 grid max-w-sm grid-cols-2 gap-2.5">
                  {[
                    { value: true, label: 'Đúng' },
                    { value: false, label: 'Sai' },
                  ].map((choice) => {
                    const selected = subAns === choice.value;
                    const isRightChoice = sub.correctAnswer === choice.value;
                    const state = submitted
                      ? isRightChoice
                        ? OPTION_CORRECT_STYLE
                        : selected
                          ? 'border-lh-red bg-lh-red-soft text-lh-red font-semibold'
                          : OPTION_UNSELECTED_SUBMITTED
                      : selected
                        ? 'border-lh-brand bg-lh-brand text-white font-semibold'
                        : 'border-lh-line text-lh-ink hover:bg-lh-surface-2';
                    return (
                      <button
                        key={choice.label}
                        type="button"
                        disabled={submitted}
                        onClick={() => updateSubAnswer(sub.id, choice.value)}
                        className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs sm:text-sm font-medium transition cursor-pointer ${state}`}
                      >
                        {submitted && isRightChoice && <Check className="size-3.5 shrink-0" />}
                        {submitted && selected && !isRightChoice && <X className="size-3.5 shrink-0" />}
                        <span>{choice.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {submitted && sub.explanation && (
                <p className="mt-2.5 rounded-lg bg-amber-50/70 border border-amber-200/70 p-2.5 text-xs text-stone-700">
                  {sub.explanation}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function QuestionBody({
  question: q,
  answer,
  submitted,
  startNumber,
  setAnswer,
  moveOrderingItem,
}: QuestionProps) {
  switch (q.type) {
    case QuizQuestionType.SINGLE_CHOICE:
    case QuizQuestionType.MULTIPLE_CHOICE:
      return <ChoiceQuestionBody question={q} answer={answer} submitted={submitted} setAnswer={setAnswer} />;
    case QuizQuestionType.TRUE_FALSE:
      return <TrueFalseQuestionBody question={q} answer={answer} submitted={submitted} setAnswer={setAnswer} />;
    case QuizQuestionType.FILL_IN_BLANK:
      return <FillBlankQuestionBody question={q} answer={answer} submitted={submitted} setAnswer={setAnswer} />;
    case QuizQuestionType.ORDERING:
      return <OrderingQuestionBody question={q} answer={answer} submitted={submitted} setAnswer={setAnswer} moveOrderingItem={moveOrderingItem} />;
    case QuizQuestionType.MATCHING:
      return <MatchingQuestionBody question={q} answer={answer} submitted={submitted} setAnswer={setAnswer} />;
    case QuizQuestionType.PASSAGE_GROUP:
      return (
        <PassageGroupQuestionBody
          question={q}
          answer={answer}
          submitted={submitted}
          startNumber={startNumber}
          setAnswer={setAnswer}
        />
      );
    default:
      return null;
  }
}
