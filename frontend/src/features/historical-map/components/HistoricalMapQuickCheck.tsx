'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  HelpCircle,
  Loader2,
  PanelRightClose,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import {
  checkHistoricalMapQuestionClient,
  type PublicMapQuickCheckOption,
  type PublicMapQuickCheckQuestion,
  type PublicMapQuickCheckResult,
} from '@/services/public/public-content.service';
import { QuizQuestionType } from '@/types/quiz.types';
import { sanitizeRichHtml } from '@/utils/common';

export interface HistoricalMapQuickCheckProps {
  readonly questions: readonly PublicMapQuickCheckQuestion[];
  readonly onBack: () => void;
  readonly onClosePanel?: () => void;
}

type QuestionSelection = string | readonly string[] | boolean | null;

const QUESTION_TYPE_HINTS: Readonly<Record<string, string>> = {
  [QuizQuestionType.SINGLE_CHOICE]: 'Chọn 1 đáp án đúng',
  [QuizQuestionType.MULTIPLE_CHOICE]: 'Chọn tất cả đáp án đúng',
  [QuizQuestionType.TRUE_FALSE]: 'Chọn Đúng hoặc Sai',
};

const PROMPT_HTML_CLASS =
  'text-[14px] font-semibold leading-relaxed text-[#3B2A1E] [&_p]:m-0 [&_p+p]:mt-1.5';

const EXPLANATION_HTML_CLASS =
  'text-xs leading-relaxed text-[#4F3B2C] [&_p]:m-0 [&_p+p]:mt-1';

function getInitialSelection(type: PublicMapQuickCheckQuestion['type']): QuestionSelection {
  if (type === QuizQuestionType.MULTIPLE_CHOICE) return [];
  return null;
}

function hasSelectedAnswer(
  type: PublicMapQuickCheckQuestion['type'],
  selection: QuestionSelection,
): boolean {
  if (type === QuizQuestionType.SINGLE_CHOICE) {
    return typeof selection === 'string' && selection.length > 0;
  }
  if (type === QuizQuestionType.MULTIPLE_CHOICE) {
    return Array.isArray(selection) && selection.length > 0;
  }
  if (type === QuizQuestionType.TRUE_FALSE) {
    return typeof selection === 'boolean';
  }
  return false;
}

function toggleMultipleSelection(
  current: QuestionSelection,
  optionId: string,
): string[] {
  const list = Array.isArray(current) ? [...current] : [];
  const idx = list.indexOf(optionId);
  if (idx >= 0) {
    list.splice(idx, 1);
  } else {
    list.push(optionId);
  }
  return list;
}

function isOptionSelected(
  type: PublicMapQuickCheckQuestion['type'],
  selection: QuestionSelection,
  optionId: string,
): boolean {
  if (type === QuizQuestionType.SINGLE_CHOICE) {
    return selection === optionId;
  }
  return Array.isArray(selection) && selection.includes(optionId);
}

const OptionReviewState = {
  IDLE_UNSELECTED: 'IDLE_UNSELECTED',
  IDLE_SELECTED: 'IDLE_SELECTED',
  CORRECT_SELECTED: 'CORRECT_SELECTED',
  CORRECT_MISSED: 'CORRECT_MISSED',
  WRONG_SELECTED: 'WRONG_SELECTED',
  NEUTRAL_UNSELECTED: 'NEUTRAL_UNSELECTED',
} as const;

type OptionReviewState =
  (typeof OptionReviewState)[keyof typeof OptionReviewState];

const OPTION_CARD_CLASSES: Readonly<Record<OptionReviewState, string>> = {
  [OptionReviewState.IDLE_UNSELECTED]:
    'border-[#B8893F]/30 bg-white text-[#3D2B1F] hover:border-[#B8893F]/60 hover:bg-[#FAF4E6]',
  [OptionReviewState.IDLE_SELECTED]:
    'border-[#7A1F24] bg-[#FBECEB]/80 text-[#5C191C]',
  [OptionReviewState.CORRECT_SELECTED]:
    'border-emerald-400 bg-emerald-50/90 text-emerald-950',
  [OptionReviewState.CORRECT_MISSED]:
    'border-amber-400 bg-amber-50/90 text-amber-950',
  [OptionReviewState.WRONG_SELECTED]:
    'border-red-400 bg-red-50/90 text-red-950',
  [OptionReviewState.NEUTRAL_UNSELECTED]:
    'border-[#B8893F]/20 bg-white/60 text-[#6E5846] opacity-80',
};

const OPTION_INDICATOR_CLASSES: Readonly<Record<OptionReviewState, string>> = {
  [OptionReviewState.IDLE_UNSELECTED]:
    'border-[#B8893F]/50 bg-white text-transparent',
  [OptionReviewState.IDLE_SELECTED]:
    'border-[#7A1F24] bg-[#7A1F24] text-white',
  [OptionReviewState.CORRECT_SELECTED]:
    'border-emerald-600 bg-emerald-600 text-white',
  [OptionReviewState.CORRECT_MISSED]:
    'border-amber-500 bg-white text-transparent',
  [OptionReviewState.WRONG_SELECTED]:
    'border-red-600 bg-red-600 text-white',
  [OptionReviewState.NEUTRAL_UNSELECTED]:
    'border-[#B8893F]/35 bg-white text-transparent',
};

const MISSED_CORRECT_BADGE_LABEL = 'Đáp án đúng (bạn bỏ sót)';

function resolveOptionReviewState(
  selected: boolean,
  checked: boolean,
  isCorrectOption: boolean,
): OptionReviewState {
  if (!checked) {
    return selected
      ? OptionReviewState.IDLE_SELECTED
      : OptionReviewState.IDLE_UNSELECTED;
  }
  if (selected && isCorrectOption) return OptionReviewState.CORRECT_SELECTED;
  if (!selected && isCorrectOption) return OptionReviewState.CORRECT_MISSED;
  if (selected && !isCorrectOption) return OptionReviewState.WRONG_SELECTED;
  return OptionReviewState.NEUTRAL_UNSELECTED;
}

function OptionMarkerIcon({ reviewState }: { reviewState: OptionReviewState }) {
  if (reviewState === OptionReviewState.CORRECT_SELECTED) {
    return <CheckCircle2 size={15} className="shrink-0 text-emerald-600" aria-hidden="true" />;
  }
  if (reviewState === OptionReviewState.WRONG_SELECTED) {
    return <XCircle size={15} className="shrink-0 text-red-600" aria-hidden="true" />;
  }
  return null;
}

function MissedCorrectBadge({ reviewState }: { reviewState: OptionReviewState }) {
  if (reviewState !== OptionReviewState.CORRECT_MISSED) return null;
  return (
    <span className="mt-1 inline-flex w-fit items-center rounded-full border border-amber-400/80 bg-amber-100 px-2 py-0.5 text-[10px] font-bold leading-tight text-amber-900">
      {MISSED_CORRECT_BADGE_LABEL}
    </span>
  );
}

function QuickCheckHeader({
  currentIndex,
  total,
  onBack,
  onClosePanel,
}: {
  currentIndex: number;
  total: number;
  onBack: () => void;
  onClosePanel?: () => void;
}) {
  const titleText =
    total > 0 ? `Ôn nhanh (${currentIndex + 1}/${total})` : 'Ôn nhanh';

  return (
    <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#B8893F]/25 bg-[#FAF4E6]/95 px-4 py-2.5">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full border border-[#B8893F]/40 bg-white px-2.5 py-1 text-xs font-bold text-[#5C191C] transition hover:bg-[#F3E7CC]"
      >
        <ArrowLeft size={13} aria-hidden="true" />
        <span>Quay lại hồ sơ</span>
      </button>

      <span className="truncate font-mono text-xs font-bold text-[#7A1F24]">
        {titleText}
      </span>

      {onClosePanel && (
        <button
          type="button"
          onClick={onClosePanel}
          title="Thu gọn bảng thông tin"
          aria-label="Thu gọn bảng thông tin"
          className="shrink-0 cursor-pointer rounded-full p-1 text-[#6E5846] hover:bg-[#F3E7CC] hover:text-[#5C191C]"
        >
          <PanelRightClose size={16} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

function ChoiceOptionsList({
  type,
  options,
  selection,
  result,
  disabled,
  onSelect,
}: {
  type: PublicMapQuickCheckQuestion['type'];
  options: readonly PublicMapQuickCheckOption[];
  selection: QuestionSelection;
  result: PublicMapQuickCheckResult | null;
  disabled: boolean;
  onSelect: (optionId: string) => void;
}) {
  const isMulti = type === QuizQuestionType.MULTIPLE_CHOICE;
  const checked = result !== null;
  const correctSet = new Set(result?.correctOptionIds ?? []);

  return (
    <div className="space-y-2">
      {options.map((opt) => {
        const selected = isOptionSelected(type, selection, opt.id);
        const isCorrectOption = checked && correctSet.has(opt.id);
        const reviewState = resolveOptionReviewState(selected, checked, isCorrectOption);
        const cardClass = OPTION_CARD_CLASSES[reviewState];
        const indicatorClass = OPTION_INDICATOR_CLASSES[reviewState];

        return (
          <button
            key={opt.id}
            type="button"
            disabled={disabled}
            onClick={() => onSelect(opt.id)}
            aria-pressed={selected}
            className={`flex w-full items-center justify-between gap-2.5 rounded-xl border px-3 py-2.5 text-left text-xs font-medium transition disabled:cursor-default ${
              disabled ? '' : 'cursor-pointer'
            } ${cardClass}`}
          >
            <span className="flex min-w-0 items-start gap-2.5">
              <span
                aria-hidden="true"
                className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center border text-[10px] font-bold ${
                  isMulti ? 'rounded-[4px]' : 'rounded-full'
                } ${indicatorClass}`}
              >
                {selected ? '✓' : ''}
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="leading-snug">{opt.text}</span>
                <MissedCorrectBadge reviewState={reviewState} />
              </span>
            </span>
            <OptionMarkerIcon reviewState={reviewState} />
          </button>
        );
      })}
    </div>
  );
}

const TRUE_FALSE_CHOICES: readonly { readonly value: boolean; readonly label: string }[] = [
  { value: true, label: 'Đúng' },
  { value: false, label: 'Sai' },
];

function TrueFalseOptions({
  selection,
  result,
  disabled,
  onSelect,
}: {
  selection: QuestionSelection;
  result: PublicMapQuickCheckResult | null;
  disabled: boolean;
  onSelect: (value: boolean) => void;
}) {
  const checked = result !== null;

  return (
    <div className="grid grid-cols-2 gap-2.5">
      {TRUE_FALSE_CHOICES.map((choice) => {
        const selected = selection === choice.value;
        const isCorrectOption = checked && result.correctAnswer === choice.value;
        const reviewState = resolveOptionReviewState(selected, checked, isCorrectOption);
        const cardClass = OPTION_CARD_CLASSES[reviewState];
        const indicatorClass = OPTION_INDICATOR_CLASSES[reviewState];

        return (
          <button
            key={choice.label}
            type="button"
            disabled={disabled}
            onClick={() => onSelect(choice.value)}
            aria-pressed={selected}
            className={`flex flex-col items-center justify-center rounded-xl border px-3 py-3 text-sm font-bold transition disabled:cursor-default ${
              disabled ? '' : 'cursor-pointer'
            } ${cardClass}`}
          >
            <span className="flex items-center justify-center gap-1.5">
              <span
                aria-hidden="true"
                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border text-[10px] font-bold ${indicatorClass}`}
              >
                {selected ? '✓' : ''}
              </span>
              <span>{choice.label}</span>
              <OptionMarkerIcon reviewState={reviewState} />
            </span>
            <MissedCorrectBadge reviewState={reviewState} />
          </button>
        );
      })}
    </div>
  );
}

function QuickCheckFeedback({ result }: { result: PublicMapQuickCheckResult }) {
  const safeExplanation = useMemo(
    () => sanitizeRichHtml(result.explanation ?? ''),
    [result.explanation],
  );
  const boxClass = result.isCorrect
    ? 'border-emerald-300 bg-emerald-50/90 text-emerald-900'
    : 'border-[#9B1B20]/35 bg-[#FBECEB]/90 text-[#7A1F24]';

  return (
    <div className={`space-y-1.5 rounded-xl border px-3 py-2.5 text-xs ${boxClass}`}>
      <div className="flex items-center gap-1.5 font-bold">
        {result.isCorrect ? (
          <CheckCircle2 size={14} className="shrink-0 text-emerald-700" aria-hidden="true" />
        ) : (
          <XCircle size={14} className="shrink-0 text-[#9B1B20]" aria-hidden="true" />
        )}
        <span>{result.isCorrect ? 'Chính xác!' : 'Chưa đúng rồi'}</span>
      </div>
      {safeExplanation && (
        <div
          className={EXPLANATION_HTML_CLASS}
          dangerouslySetInnerHTML={{ __html: safeExplanation }}
        />
      )}
    </div>
  );
}

function QuickCheckFooter({
  canCheck,
  checking,
  hasResult,
  isLast,
  onCheck,
  onNextOrRestart,
}: {
  canCheck: boolean;
  checking: boolean;
  hasResult: boolean;
  isLast: boolean;
  onCheck: () => void;
  onNextOrRestart: () => void;
}) {
  return (
    <div className="shrink-0 border-t border-[#B8893F]/25 bg-[#FAF4E6]/95 px-4 py-2.5">
      {!hasResult ? (
        <button
          type="button"
          disabled={!canCheck || checking}
          onClick={onCheck}
          className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[#7A1F24] px-4 py-2 text-xs font-bold text-[#FFF6E3] transition hover:bg-[#5C191C] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {checking && <Loader2 size={13} className="animate-spin" aria-hidden="true" />}
          <span>{checking ? 'Đang kiểm tra…' : 'Kiểm tra'}</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={onNextOrRestart}
          className="inline-flex w-full cursor-pointer items-center justify-center gap-1 rounded-full bg-[#7A1F24] px-4 py-2 text-xs font-bold text-[#FFF6E3] transition hover:bg-[#5C191C]"
        >
          {isLast ? (
            <>
              <RotateCcw size={13} aria-hidden="true" />
              <span>Hoàn thành &amp; Làm lại</span>
            </>
          ) : (
            <>
              <span>Câu tiếp</span>
              <ChevronRight size={14} aria-hidden="true" />
            </>
          )}
        </button>
      )}
    </div>
  );
}

export function HistoricalMapQuickCheck({
  questions,
  onBack,
  onClosePanel,
}: HistoricalMapQuickCheckProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selection, setSelection] = useState<QuestionSelection>(() =>
    questions[0] ? getInitialSelection(questions[0].type) : null,
  );
  const [result, setResult] = useState<PublicMapQuickCheckResult | null>(null);
  const [checking, setChecking] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [correctCount, setCorrectCount] = useState(0);

  const safeIndex =
    questions.length > 0 ? Math.min(currentIndex, questions.length - 1) : 0;
  const activeQuestion = questions[safeIndex] ?? null;

  const safePromptHtml = useMemo(
    () => sanitizeRichHtml(activeQuestion?.prompt ?? ''),
    [activeQuestion?.prompt],
  );

  if (!activeQuestion) {
    return (
      <div className="flex h-full min-h-0 flex-1 flex-col bg-[#FFFBF2]">
        <QuickCheckHeader currentIndex={0} total={0} onBack={onBack} onClosePanel={onClosePanel} />
        <div className="flex flex-1 flex-col items-center justify-center gap-2 px-6 text-center text-xs text-[#6E5846]">
          <HelpCircle size={24} className="text-[#B8893F]" aria-hidden="true" />
          <p className="m-0">Chủ đề này chưa có câu hỏi ôn nhanh.</p>
          <button
            type="button"
            onClick={onBack}
            className="mt-1 cursor-pointer rounded-full border border-[#B8893F]/45 bg-white px-3.5 py-1.5 text-xs font-bold text-[#5C191C] hover:bg-[#F3E7CC]"
          >
            Quay lại hồ sơ
          </button>
        </div>
      </div>
    );
  }

  const isLast = safeIndex >= questions.length - 1;
  const canCheck = hasSelectedAnswer(activeQuestion.type, selection);
  const hintLabel = QUESTION_TYPE_HINTS[activeQuestion.type] ?? '';

  const handleSelectChoice = (optionId: string) => {
    if (result || checking) return;
    setErrorMsg(null);
    if (activeQuestion.type === QuizQuestionType.MULTIPLE_CHOICE) {
      setSelection((prev) => toggleMultipleSelection(prev, optionId));
    } else {
      setSelection(optionId);
    }
  };

  const handleSelectTrueFalse = (value: boolean) => {
    if (result || checking) return;
    setErrorMsg(null);
    setSelection(value);
  };

  const handleCheck = async () => {
    if (!canCheck || checking || result) return;
    setChecking(true);
    setErrorMsg(null);
    try {
      const checkedResult = await checkHistoricalMapQuestionClient(
        activeQuestion.id,
        selection,
      );
      setResult(checkedResult);
      if (checkedResult.isCorrect) {
        setCorrectCount((prev) => prev + 1);
      }
    } catch {
      setErrorMsg('Không thể kiểm tra đáp án lúc này. Vui lòng thử lại.');
    } finally {
      setChecking(false);
    }
  };

  const handleNextOrRestart = () => {
    const nextIdx = isLast ? 0 : safeIndex + 1;
    const nextQuestion = questions[nextIdx];
    setCurrentIndex(nextIdx);
    setSelection(nextQuestion ? getInitialSelection(nextQuestion.type) : null);
    setResult(null);
    setErrorMsg(null);
    if (isLast) {
      setCorrectCount(0);
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col bg-[#FFFBF2]">
      <QuickCheckHeader
        currentIndex={safeIndex}
        total={questions.length}
        onBack={onBack}
        onClosePanel={onClosePanel}
      />

      <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto px-4 py-3.5 pb-6">
        <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[#8A6D4F]">
          <span>{hintLabel}</span>
          <span className="rounded-full bg-[#B8893F]/15 px-2 py-0.5 font-mono text-[#6B4C1F]">
            Đúng: {correctCount}/{questions.length}
          </span>
        </div>

        <div className="rounded-xl border border-[#B8893F]/30 bg-[#FAF4E6]/75 px-3.5 py-3">
          <div
            className={PROMPT_HTML_CLASS}
            dangerouslySetInnerHTML={{ __html: safePromptHtml }}
          />
        </div>

        {activeQuestion.type === QuizQuestionType.TRUE_FALSE ? (
          <TrueFalseOptions
            selection={selection}
            result={result}
            disabled={result !== null || checking}
            onSelect={handleSelectTrueFalse}
          />
        ) : (
          <ChoiceOptionsList
            type={activeQuestion.type}
            options={activeQuestion.options ?? []}
            selection={selection}
            result={result}
            disabled={result !== null || checking}
            onSelect={handleSelectChoice}
          />
        )}

        {errorMsg && (
          <div className="flex items-center gap-1.5 rounded-xl border border-[#9B1B20]/30 bg-[#FBECEB] px-3 py-2 text-xs text-[#7A1F24]">
            <AlertCircle size={13} className="shrink-0" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        {result && <QuickCheckFeedback result={result} />}

        {result && isLast && (
          <div className="rounded-xl border border-[#B8893F]/40 bg-[#FAF4E6] px-3 py-2.5 text-center text-xs font-semibold text-[#5C191C]">
            Bạn đã trả lời đúng{' '}
            <span className="font-mono font-bold text-[#7A1F24]">
              {correctCount}/{questions.length}
            </span>{' '}
            câu.
          </div>
        )}
      </div>

      <QuickCheckFooter
        canCheck={canCheck}
        checking={checking}
        hasResult={result !== null}
        isLast={isLast}
        onCheck={() => void handleCheck()}
        onNextOrRestart={handleNextOrRestart}
      />
    </div>
  );
}
