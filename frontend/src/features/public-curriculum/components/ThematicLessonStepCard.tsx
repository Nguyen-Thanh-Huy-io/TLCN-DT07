'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, BookOpen, CheckCircle2, Lock } from 'lucide-react';
import { LessonProgressionStateEnum } from '@/constants/enums';
import { RemoteImage } from '@/components/common/CommonUi';
import {
  DEFAULT_COVER_IMAGES,
  PUBLIC_CURRICULUM_ROUTES,
} from '../facades/usePublicCurriculumFacade';
import type { EvaluatedJourneyLesson } from '../utils/chapter-progression.util';

export interface ThematicLessonEntry {
  readonly lesson: {
    readonly id: string;
    readonly title: string;
    readonly slug: string;
    readonly thumbnailUrl?: string | null;
  };
  readonly chapterTitle: string;
  readonly chapterQuizId: string | null;
  readonly status: EvaluatedJourneyLesson;
}

function LessonStatusPill({
  isCompleted,
  isLocked,
}: {
  readonly isCompleted: boolean;
  readonly isLocked: boolean;
}) {
  if (isCompleted) {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-200">
        <CheckCircle2 size={12} />
        <span>Hoàn thành</span>
      </span>
    );
  }
  if (isLocked) {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#EFE8DA] px-3 py-1 text-[11px] font-bold text-[#7A6B57]">
        <Lock size={11} />
        <span>Chưa mở</span>
      </span>
    );
  }
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#7A1F24] px-3 py-1 text-[11px] font-bold text-[#FFF8EC]">
      <span>Đang học</span>
    </span>
  );
}

export function ThematicLessonStepCard({
  entry,
  index,
  pathId,
  coverFallback,
}: {
  readonly entry: ThematicLessonEntry;
  readonly index: number;
  readonly pathId: string;
  readonly coverFallback?: string | null;
}) {
  const numLabel = String(index + 1).padStart(2, '0');
  const isCompleted = entry.status.state === LessonProgressionStateEnum.COMPLETED;
  const isLocked = entry.status.state === LessonProgressionStateEnum.LOCKED_PREREQUISITE;
  const lessonHref = PUBLIC_CURRICULUM_ROUTES.LESSON_DETAIL(entry.lesson.slug, pathId);
  const thumbSrc =
    entry.lesson.thumbnailUrl ||
    coverFallback ||
    DEFAULT_COVER_IMAGES[index % DEFAULT_COVER_IMAGES.length];

  const cardTone = isLocked
    ? 'border-[#E6DAC4] bg-[#FAF6EC]/75 opacity-85'
    : isCompleted
      ? 'border-emerald-300/80 bg-white shadow-2xs hover:border-emerald-400'
      : 'border-[#7A1F24]/30 bg-white shadow-xs hover:border-[#7A1F24] hover:shadow-md';

  const content = (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 flex-1 items-center gap-4">
        <div className="relative h-20 w-28 shrink-0 overflow-hidden rounded-xl border border-[#E6DAC2] bg-[#F3E9D4] sm:h-22 sm:w-32">
          <RemoteImage
            src={thumbSrc}
            alt={entry.lesson.title}
            loading="lazy"
            className={`h-full w-full object-cover transition duration-300 ${
              isLocked ? 'grayscale-[60%] opacity-75' : 'group-hover:scale-105'
            }`}
          />
          {isCompleted && (
            <span className="absolute top-1.5 left-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-emerald-600 text-white shadow-sm">
              <CheckCircle2 size={14} />
            </span>
          )}
          {isLocked && (
            <span className="absolute inset-0 flex items-center justify-center bg-[#2D1A10]/25">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#FFFDF8]/90 text-[#6E5D4C] shadow-xs">
                <Lock size={13} />
              </span>
            </span>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-extrabold tabular-nums text-[#7A1F24]">
              Bài {numLabel}
            </span>
            <span className="line-clamp-1 text-[11px] font-medium text-[#6E5D4C]">
              · {entry.chapterTitle}
            </span>
          </div>
          <h4 className="mt-1 line-clamp-2 font-[family-name:var(--font-heading)] text-base font-bold text-[#2D1A10] transition group-hover:text-[#7A1F24]">
            {entry.lesson.title}
          </h4>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <LessonStatusPill isCompleted={isCompleted} isLocked={isLocked} />
            {isLocked && (
              <span className="text-[11px] text-[#7A6B57]">Hoàn thành bài trước để mở</span>
            )}
          </div>
        </div>
      </div>

      {!isLocked && (
        <span
          className={`inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
            isCompleted
              ? 'border border-emerald-200 bg-emerald-50 text-emerald-800 group-hover:bg-emerald-100'
              : 'bg-[#7A1F24] text-[#FFF8EC] shadow-2xs group-hover:bg-[#5E161A]'
          }`}
        >
          <BookOpen size={14} />
          <span>{isCompleted ? 'Xem lại bài' : 'Đọc bài học'}</span>
          <ArrowRight size={13} />
        </span>
      )}
    </div>
  );

  if (isLocked) {
    return (
      <article className={`rounded-2xl border p-4 transition sm:p-5 ${cardTone}`}>
        {content}
      </article>
    );
  }

  return (
    <Link
      href={lessonHref}
      className={`group block rounded-2xl border p-4 transition sm:p-5 ${cardTone}`}
    >
      {content}
    </Link>
  );
}
