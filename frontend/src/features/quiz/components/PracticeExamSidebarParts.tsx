'use client';

import React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  Clock,
  Trophy,
  ShieldCheck,
  Play,
  Info,
  Filter,
  Loader2,
  BarChart3,
  RotateCcw,
} from 'lucide-react';
import { formatExamTime } from '../utils/practice-quiz.helper';
import type { ExamDialog } from '../facades/usePracticeExam';
import { KeyboardKey } from '@/constants/enums';

export const EXAM_TIME_WARNING_SECONDS = 60;

export enum ExamQuestionFilter {
  ALL = 'all',
  UNANSWERED = 'unanswered',
  FLAGGED = 'flagged',
}

export interface CurriculumReturnContext {
  readonly href: string;
  readonly backLabel: string;
  readonly passCtaLabel: string;
  readonly failCtaLabel: string;
  readonly mobileLabel: string;
}

export function ExamReturnBanner({
  returnContext,
  scorePercent,
  passingScorePercent,
  correctCount,
  totalQuestions,
}: {
  readonly returnContext: CurriculumReturnContext;
  readonly scorePercent: number;
  readonly passingScorePercent: number;
  readonly correctCount: number;
  readonly totalQuestions: number;
}) {
  const passed = scorePercent >= passingScorePercent;
  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 ${
        passed ? 'border-emerald-300 bg-emerald-50/80' : 'border-[#E2D5B8] bg-[#FAF6EA]'
      }`}
    >
      <div className="flex items-start gap-2.5 text-xs">
        {passed ? (
          <Trophy size={18} className="mt-0.5 shrink-0 text-emerald-700" />
        ) : (
          <BookOpen size={18} className="mt-0.5 shrink-0 text-[#7A1F24]" />
        )}
        <div>
          <strong className={passed ? 'font-bold text-emerald-900' : 'font-bold text-[#7A1F24]'}>
            {passed
              ? `Chúc mừng! Bạn đã đạt ${scorePercent}% (${correctCount}/${totalQuestions} câu đúng)`
              : `Bạn đạt ${scorePercent}% (cần tối thiểu ${passingScorePercent}% để qua bài)`}
          </strong>
          <p className={passed ? 'mt-0.5 text-emerald-800/90' : 'mt-0.5 text-[#5C4E3C]'}>
            {passed
              ? 'Tiến độ và quyền mở khóa trên lộ trình đã được tự động cập nhật.'
              : 'Bạn có thể xem lại câu sai bên dưới rồi làm lại, hoặc quay về ôn lại nội dung bài học.'}
          </p>
        </div>
      </div>

      <Link
        href={returnContext.href}
        className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold shadow-2xs transition ${
          passed
            ? 'bg-emerald-700 text-white hover:bg-emerald-800'
            : 'bg-[#7A1F24] text-[#FFF8EC] hover:bg-[#5E161A]'
        }`}
      >
        <span>{passed ? returnContext.passCtaLabel : returnContext.failCtaLabel}</span>
        <ArrowRight size={14} />
      </Link>
    </div>
  );
}

interface PracticeExamSidebarProps {
  timeLeft: number;
  totalTimeMinutes: number;
  examStarted: boolean;
  submitted: boolean;
  submitting: boolean;
  submitError: string | null;
  onStartExam: () => void;
  onSubmitExam: () => void;
  onResetExam: () => void;
  answered: boolean[];
  questionIds: string[];
  flaggedIds: ReadonlySet<string>;
  activeFilter: ExamQuestionFilter;
  onFilterChange: (filter: ExamQuestionFilter) => void;
  currentPageQuestionIndices?: ReadonlySet<number>;
  correctness: boolean[] | null;
  scorePercent: number;
  correctCount: number;
  wrongCount: number;
  showWrongOnly: boolean;
  onToggleWrongOnly: () => void;
  onJumpToQuestion: (index: number) => void;
  isStaff: boolean;
  onOpenStatistics: () => void;
  returnHref?: string | null;
  returnLabel?: string;
  passed?: boolean;
  pastAttemptsSlot?: React.ReactNode;
}

function resolveNavigatorCellClass(
  isAnswered: boolean,
  isFlagged: boolean,
  isCorrect: boolean | undefined,
  isOnCurrentPage: boolean,
): string {
  const pageRing = isOnCurrentPage ? 'ring-2 ring-offset-1 ring-[#8B261E]/40' : '';
  if (isCorrect === true) return `bg-emerald-600 text-white border-emerald-600 ${pageRing}`;
  if (isCorrect === false) return `bg-rose-600 text-white border-rose-600 ${pageRing}`;
  if (isAnswered) {
    return isFlagged
      ? 'bg-[#8B261E] text-white border-amber-400 ring-2 ring-amber-400/80'
      : `bg-[#8B261E] text-white border-[#8B261E] ${pageRing}`;
  }
  if (isFlagged) {
    return 'bg-amber-50 text-amber-900 border-amber-400 ring-1 ring-amber-400/70 hover:border-amber-500';
  }
  return `bg-stone-50 text-stone-600 border-stone-200 hover:border-stone-300 ${pageRing}`;
}

function buildNavigatorAriaLabel(
  index: number,
  isAnswered: boolean,
  isFlagged: boolean,
  submitted: boolean,
): string {
  const parts = [`Câu ${index + 1}`];
  if (isFlagged) parts.push('đã ghim');
  if (!submitted) parts.push(isAnswered ? 'đã làm' : 'chưa làm');
  return parts.join(', ');
}

function NavigatorFilterStrip({
  activeFilter,
  totalCount,
  unansweredCount,
  flaggedCount,
  onFilterChange,
}: {
  readonly activeFilter: ExamQuestionFilter;
  readonly totalCount: number;
  readonly unansweredCount: number;
  readonly flaggedCount: number;
  readonly onFilterChange: (filter: ExamQuestionFilter) => void;
}) {
  const options: ReadonlyArray<{
    readonly key: ExamQuestionFilter;
    readonly label: string;
    readonly count: number;
    readonly activeClass: string;
  }> = [
    { key: ExamQuestionFilter.ALL, label: 'Tất cả', count: totalCount, activeClass: 'bg-[#8B261E] text-white border-[#8B261E]' },
    { key: ExamQuestionFilter.UNANSWERED, label: 'Chưa làm', count: unansweredCount, activeClass: 'bg-[#8B261E] text-white border-[#8B261E]' },
    { key: ExamQuestionFilter.FLAGGED, label: 'Đã ghim', count: flaggedCount, activeClass: 'bg-amber-500 text-white border-amber-500' },
  ];

  return (
    <div role="group" aria-label="Lọc câu hỏi trong bài thi" className="grid grid-cols-3 gap-1.5 mb-3">
      {options.map((opt) => {
        const isActive = activeFilter === opt.key;
        return (
          <button
            key={opt.key}
            type="button"
            onClick={() => onFilterChange(opt.key)}
            aria-pressed={isActive}
            className={`rounded-lg border px-1.5 py-1.5 text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
              isActive ? opt.activeClass : 'border-stone-200 bg-stone-50 text-stone-600 hover:bg-stone-100'
            }`}
          >
            {opt.label} ({opt.count})
          </button>
        );
      })}
    </div>
  );
}

function ExamTimerCard({
  displaySeconds,
  examStarted,
  submitted,
  isTimeRunningOut,
  onStartExam,
}: {
  readonly displaySeconds: number;
  readonly examStarted: boolean;
  readonly submitted: boolean;
  readonly isTimeRunningOut: boolean;
  readonly onStartExam: () => void;
}) {
  return (
    <div className="hidden lg:block p-5 rounded-2xl bg-white border border-stone-200/90 shadow-sm text-center">
      <div className="text-[11px] font-bold uppercase tracking-wider text-stone-500 mb-1 flex items-center justify-center gap-1.5">
        <Clock size={14} className="text-[#8B261E]" /> Thời gian làm bài
      </div>
      <div
        className={`text-4xl font-mono font-bold my-2 tracking-tight ${
          isTimeRunningOut ? 'text-rose-600 animate-pulse' : 'text-stone-900'
        }`}
      >
        {formatExamTime(displaySeconds)}
      </div>
      {!examStarted && !submitted && (
        <button
          type="button"
          onClick={onStartExam}
          className="w-full py-2.5 px-4 rounded-xl bg-emerald-700 text-white font-bold text-sm hover:bg-emerald-800 transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-xs"
        >
          <Play size={16} /> Bắt đầu tính giờ làm bài
        </button>
      )}
      {examStarted && !submitted && (
        <div className="text-xs text-emerald-700 font-medium flex items-center justify-center gap-1">
          <span className="w-2 h-2 rounded-full bg-emerald-600 animate-ping" />
          Đang tính giờ thi trực tiếp
        </div>
      )}
      {submitted && <div className="text-xs text-stone-500 font-medium">Bài thi đã nộp thành công</div>}
    </div>
  );
}

function ExamSubmittedFooter({
  scorePercent,
  correctCount,
  wrongCount,
  totalQuestions,
  showWrongOnly,
  onToggleWrongOnly,
  onResetExam,
  isStaff,
  onOpenStatistics,
  returnHref,
  returnLabel,
  passed,
}: {
  readonly scorePercent: number;
  readonly correctCount: number;
  readonly wrongCount: number;
  readonly totalQuestions: number;
  readonly showWrongOnly: boolean;
  readonly onToggleWrongOnly: () => void;
  readonly onResetExam: () => void;
  readonly isStaff: boolean;
  readonly onOpenStatistics: () => void;
  readonly returnHref?: string | null;
  readonly returnLabel?: string;
  readonly passed?: boolean;
}) {
  return (
    <div className="pt-3 border-t border-stone-100">
      <div className="flex items-center justify-between text-xs text-stone-600 mb-1">
        <span>Điểm số đạt được:</span>
        <strong className="text-base text-stone-900">{scorePercent}%</strong>
      </div>
      <div className="flex items-center justify-between text-xs text-stone-600 mb-3">
        <span>Số câu đúng:</span>
        <strong className="text-emerald-700 font-bold">
          {correctCount}/{totalQuestions} câu
        </strong>
      </div>

      {returnHref && returnLabel && (
        <Link
          href={returnHref}
          className={`w-full py-2.5 px-3 rounded-xl font-bold text-xs transition-colors flex items-center justify-center gap-1.5 mb-2 shadow-2xs ${
            passed ? 'bg-emerald-700 text-white hover:bg-emerald-800' : 'bg-[#7A1F24] text-[#FFF8EC] hover:bg-[#5E161A]'
          }`}
        >
          <span>{returnLabel}</span>
          <ArrowRight size={14} />
        </Link>
      )}

      {wrongCount > 0 && (
        <button
          type="button"
          onClick={onToggleWrongOnly}
          aria-pressed={showWrongOnly}
          className={`w-full py-2.5 rounded-xl font-bold text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer mb-2 border ${
            showWrongOnly
              ? 'bg-rose-600 text-white border-rose-600 hover:bg-rose-700'
              : 'bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100'
          }`}
        >
          <Filter size={14} />
          {showWrongOnly ? 'Xem tất cả câu hỏi' : `Chỉ xem ${wrongCount} câu sai`}
        </button>
      )}

      <button
        type="button"
        onClick={onResetExam}
        className="w-full py-2.5 rounded-xl bg-stone-100 text-stone-800 font-bold text-xs hover:bg-stone-200 transition-colors flex items-center justify-center gap-1.5 cursor-pointer mb-2"
      >
        <RotateCcw size={14} /> Làm lại đề này
      </button>

      {isStaff && (
        <button
          type="button"
          onClick={onOpenStatistics}
          className="w-full py-2 rounded-xl border border-stone-200 bg-white text-stone-700 font-bold text-xs hover:bg-stone-50 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
          title="Chỉ hiển thị cho Ban biên tập & Quản trị viên"
        >
          <BarChart3 size={14} className="text-[#8B261E]" /> Xem Phổ Điểm & Thống Kê (Editor)
        </button>
      )}
    </div>
  );
}

function ExamSubmitButtonFooter({
  submitting,
  submitError,
  onSubmitExam,
}: {
  readonly submitting: boolean;
  readonly submitError: string | null;
  readonly onSubmitExam: () => void;
}) {
  const label = submitting ? 'Đang nộp bài…' : submitError ? 'Thử nộp lại' : 'Nộp bài & Xem điểm';
  return (
    <div>
      {submitError && <p className="mb-2 text-xs font-semibold text-red-600 text-center">{submitError}</p>}
      <button
        type="button"
        onClick={onSubmitExam}
        disabled={submitting}
        className="w-full py-3 rounded-xl bg-[#8B261E] text-white font-bold text-sm hover:bg-[#721F18] transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-sm disabled:opacity-50"
      >
        {submitting ? <Loader2 size={16} className="animate-spin" /> : <ShieldCheck size={16} />} {label}
      </button>
    </div>
  );
}

export function PracticeExamSidebar({
  timeLeft,
  totalTimeMinutes,
  examStarted,
  submitted,
  submitting,
  submitError,
  onStartExam,
  onSubmitExam,
  onResetExam,
  answered,
  questionIds,
  flaggedIds,
  activeFilter,
  onFilterChange,
  currentPageQuestionIndices,
  correctness,
  scorePercent,
  correctCount,
  wrongCount,
  showWrongOnly,
  onToggleWrongOnly,
  onJumpToQuestion,
  isStaff,
  onOpenStatistics,
  returnHref,
  returnLabel,
  passed,
  pastAttemptsSlot,
}: PracticeExamSidebarProps) {
  const displaySeconds = examStarted ? timeLeft : totalTimeMinutes * 60;
  const isTimeRunningOut = timeLeft <= EXAM_TIME_WARNING_SECONDS && examStarted && !submitted;
  const totalQuestions = answered.length;
  const answeredCount = answered.filter(Boolean).length;
  const unansweredCount = totalQuestions - answeredCount;
  const flaggedCount = questionIds.filter((id) => flaggedIds.has(id)).length;

  return (
    <div className="lg:col-span-4 lg:sticky lg:top-24 space-y-4">
      <ExamTimerCard
        displaySeconds={displaySeconds}
        examStarted={examStarted}
        submitted={submitted}
        isTimeRunningOut={isTimeRunningOut}
        onStartExam={onStartExam}
      />

      <div className="p-5 rounded-2xl bg-white border border-stone-200/90 shadow-sm">
        <div className="flex items-center justify-between mb-3 text-xs font-bold text-stone-700">
          <span>Mục lục câu hỏi</span>
          <span>
            {submitted ? `${correctCount} đúng · ${wrongCount} sai` : `${answeredCount}/${totalQuestions} đã làm`}
          </span>
        </div>

        {!submitted && (
          <NavigatorFilterStrip
            activeFilter={activeFilter}
            totalCount={totalQuestions}
            unansweredCount={unansweredCount}
            flaggedCount={flaggedCount}
            onFilterChange={onFilterChange}
          />
        )}

        <div className="grid grid-cols-5 gap-2 mb-3">
          {answered.map((isAnswered, idx) => {
            const qId = questionIds[idx];
            const isFlagged = Boolean(qId && flaggedIds.has(qId));
            const isOnCurrentPage = Boolean(currentPageQuestionIndices?.has(idx));
            return (
              <button
                key={qId ?? idx}
                type="button"
                onClick={() => onJumpToQuestion(idx)}
                aria-label={buildNavigatorAriaLabel(idx, isAnswered, isFlagged, submitted)}
                className={`relative h-9 rounded-lg font-bold text-xs flex items-center justify-center transition-all cursor-pointer border ${resolveNavigatorCellClass(
                  isAnswered,
                  isFlagged,
                  correctness?.[idx],
                  isOnCurrentPage,
                )}`}
              >
                {idx + 1}
                {isFlagged && (
                  <span
                    aria-hidden="true"
                    className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full bg-amber-500 ring-2 ring-white"
                  />
                )}
              </button>
            );
          })}
        </div>

        {!submitted && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-500">
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-xs bg-[#8B261E]" /> Đã làm
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-xs border border-stone-300 bg-stone-50" /> Chưa làm
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Đã ghim
            </span>
          </div>
        )}

        {submitted ? (
          <ExamSubmittedFooter
            scorePercent={scorePercent}
            correctCount={correctCount}
            wrongCount={wrongCount}
            totalQuestions={totalQuestions}
            showWrongOnly={showWrongOnly}
            onToggleWrongOnly={onToggleWrongOnly}
            onResetExam={onResetExam}
            isStaff={isStaff}
            onOpenStatistics={onOpenStatistics}
            returnHref={returnHref}
            returnLabel={returnLabel}
            passed={passed}
          />
        ) : (
          <ExamSubmitButtonFooter
            submitting={submitting}
            submitError={submitError}
            onSubmitExam={onSubmitExam}
          />
        )}
      </div>

      {submitted && pastAttemptsSlot}
    </div>
  );
}

const DIALOG_TONE_CLASS: Record<ExamDialog['tone'], string> = {
  warning: 'bg-[#8B261E] hover:bg-[#731F18]',
  danger: 'bg-rose-600 hover:bg-rose-700',
};

/** Hộp thoại của phòng thi, thay cho alert/confirm của trình duyệt. */
export function PracticeExamDialog({ dialog, onClose }: { dialog: ExamDialog | null; onClose: () => void }) {
  if (!dialog) return null;
  const confirm = () => {
    onClose();
    dialog.onConfirm();
  };
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
      onClick={dialog.cancelLabel ? onClose : undefined}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="practice-exam-dialog-title"
        className="w-full max-w-sm bg-white rounded-2xl shadow-xl border border-stone-200 p-6"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === KeyboardKey.ESCAPE && dialog.cancelLabel) onClose();
        }}
      >
        <div className="flex items-start gap-3">
          <span className="w-9 h-9 shrink-0 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center">
            <Info size={18} />
          </span>
          <div>
            <h3 id="practice-exam-dialog-title" className="text-base font-serif font-bold text-stone-900">
              {dialog.title}
            </h3>
            <p className="mt-1 text-sm text-stone-600 leading-relaxed">{dialog.message}</p>
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          {dialog.cancelLabel && (
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-stone-300 bg-white text-stone-700 text-sm font-bold hover:bg-stone-50 cursor-pointer"
            >
              {dialog.cancelLabel}
            </button>
          )}
          <button
            type="button"
            autoFocus
            onClick={confirm}
            className={`px-4 py-2 rounded-xl text-white text-sm font-bold cursor-pointer ${DIALOG_TONE_CLASS[dialog.tone]}`}
          >
            {dialog.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
