'use client';

import Link from 'next/link';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Lock,
} from 'lucide-react';
import { ChapterQuizProgressionStateEnum } from '@/constants/enums';
import type { EvaluatedJourneyQuiz } from '../utils/chapter-progression.util';
import { buildPracticeExamHref } from './journey/LearningJourneyRoadmapParts';

interface ZigZagChapterQuizNodeProps {
  readonly quiz: EvaluatedJourneyQuiz;
  readonly chapterTitle: string;
  readonly index: number;
  readonly isLast: boolean;
  readonly pathId: string;
  readonly stageLocked: boolean;
  readonly unlockedBySkipExam: boolean;
}

function QuizCircleBadge({ isPassed, isLocked }: { readonly isPassed: boolean; readonly isLocked: boolean }) {
  const toneClass = isPassed
    ? 'border-emerald-600 bg-emerald-50 text-emerald-700 shadow-xs'
    : isLocked
      ? 'border-[#D8CBB3] bg-[#F5EFE2] text-[#7A6B57]'
      : 'border-amber-600 bg-amber-50 text-amber-800 shadow-[0_6px_18px_rgba(217,119,6,0.2)] ring-4 ring-amber-500/15';

  return (
    <div
      className={`relative z-10 flex h-[74px] w-[74px] shrink-0 flex-col items-center justify-center rounded-full border-2 transition sm:h-[82px] sm:w-[82px] ${toneClass}`}
    >
      {isPassed ? (
        <>
          <CheckCircle2 size={20} className="text-emerald-600" />
          <span className="mt-0.5 text-[9.5px] font-extrabold tracking-wider uppercase">ĐẠT</span>
        </>
      ) : isLocked ? (
        <>
          <Lock size={18} className="text-[#8A7864]" />
          <span className="mt-0.5 text-[9.5px] font-bold tracking-wider uppercase text-[#8A7864]">KHÓA</span>
        </>
      ) : (
        <>
          <ClipboardCheck size={20} className="text-amber-700" />
          <span className="mt-0.5 text-[9.5px] font-extrabold tracking-wider uppercase">ĐỀ</span>
        </>
      )}
    </div>
  );
}

function QuizActionButton({
  isLocked,
  isPassed,
  examHref,
}: {
  readonly isLocked: boolean;
  readonly isPassed: boolean;
  readonly examHref: string;
}) {
  if (isLocked) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#EFE8DA] px-3.5 py-2 text-xs font-bold text-[#7A6B57]">
        <Lock size={13} /> Chưa mở
      </span>
    );
  }
  const btnClass = isPassed
    ? 'border border-emerald-300 bg-white text-emerald-800 hover:bg-emerald-50'
    : 'bg-amber-600 text-white shadow-xs hover:bg-amber-700';
  return (
    <Link
      href={examHref}
      className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold transition ${btnClass}`}
    >
      <span>{isPassed ? 'Thi lại' : 'Làm đề kiểm tra'}</span>
      <ArrowRight size={14} />
    </Link>
  );
}

export function ZigZagChapterQuizNode({
  quiz,
  chapterTitle,
  index,
  isLast,
  pathId,
  stageLocked,
  unlockedBySkipExam,
}: ZigZagChapterQuizNodeProps) {
  const isLeftCircle = index % 2 === 0;
  const isPassed = quiz.state === ChapterQuizProgressionStateEnum.PASSED;
  const isLocked =
    stageLocked ||
    (!unlockedBySkipExam &&
      !isPassed &&
      quiz.state === ChapterQuizProgressionStateEnum.LOCKED);
  const examHref = buildPracticeExamHref(quiz.quizId, pathId);
  const cardClass = isPassed
    ? 'border-emerald-300/80 bg-emerald-50/45'
    : isLocked
      ? 'border-[#E6DAC4] bg-[#FAF6EC]/85 opacity-85'
      : 'border-amber-400/90 bg-gradient-to-r from-amber-50 via-[#FFFBF0] to-white shadow-xs';
  const lockNote = stageLocked
    ? 'Hoàn thành chặng trước để mở khóa đề kiểm tra này.'
    : quiz.lockedReason || 'Hoàn thành các bài học trong chương để mở đề kiểm tra này.';

  return (
    <div className="relative">
      <div
        className={`relative z-10 flex items-center gap-3 md:gap-0 ${
          isLeftCircle ? 'flex-row' : 'flex-row md:flex-row-reverse'
        }`}
      >
        <div className="flex shrink-0 items-center justify-center md:w-[116px]">
          <QuizCircleBadge isPassed={isPassed} isLocked={isLocked} />
        </div>
        <div aria-hidden="true" className="hidden w-14 shrink-0 items-center md:flex">
          <div className="h-px w-full border-t-2 border-dashed border-[#CBB997]" />
        </div>
        <div className="min-w-0 flex-1">
          <div className={`flex w-full flex-col justify-between gap-4 rounded-2xl border p-4 transition sm:flex-row sm:items-center sm:p-5 ${cardClass}`}>
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-extrabold tracking-[0.08em] text-amber-800 uppercase">
                  Trạm kiểm tra · {chapterTitle}
                </span>
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${quiz.isRequired ? 'bg-amber-100 text-amber-900' : 'bg-[#EFE8DA] text-[#6E5D4C]'}`}>
                  {quiz.isRequired ? 'Bắt buộc mở chương sau' : 'Luyện tập mở rộng'}
                </span>
              </div>
              <h4 className="font-[family-name:var(--font-heading)] text-base font-bold leading-snug text-[#2D1A10] sm:text-lg">
                {quiz.title}
              </h4>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6E5D4C]">
                <span className="inline-flex items-center gap-1">
                  <Clock size={12} /> {quiz.timeLimitMinutes ?? 15} phút · Đạt &ge; {quiz.effectivePassScore}%
                </span>
                {quiz.bestScorePercent !== null && (
                  <span className={`font-bold ${isPassed ? 'text-emerald-700' : 'text-rose-700'}`}>
                    Điểm cao nhất: {quiz.bestScorePercent}%
                  </span>
                )}
              </div>
              {isLocked && (
                <p className="flex items-center gap-1.5 text-xs font-medium text-amber-800">
                  <AlertCircle size={13} className="shrink-0" />
                  <span>{lockNote}</span>
                </p>
              )}
            </div>
            <div className="shrink-0">
              <QuizActionButton isLocked={isLocked} isPassed={isPassed} examHref={examHref} />
            </div>
          </div>
        </div>
      </div>

      {!isLast && (
        <div
          aria-hidden="true"
          className={`hidden h-11 md:flex ${isLeftCircle ? 'justify-end pr-[58px]' : 'justify-start pl-[58px]'}`}
        >
          <div className="h-full w-px border-r-2 border-dashed border-[#CBB997]" />
        </div>
      )}
    </div>
  );
}
