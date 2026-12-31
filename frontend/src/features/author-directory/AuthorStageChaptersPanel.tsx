'use client';

import React, { useMemo } from 'react';
import { ClipboardCheck, Eye, GitBranch, KeyRound, ListOrdered } from 'lucide-react';
import { Badge } from '@/components/common/CommonUi';
import { STATUS_LABEL_MAP, STATUS_TONE_MAP } from '@/constants/ui-theme';
import type {
  AuthorDirectoryChapter,
  AuthorDirectoryChapterQuiz,
  AuthorDirectoryItem,
} from '@/services/entities/dashboard.service';
import { AUTHOR_DIRECTORY_LABELS } from './author-directory.constants';

export function StageMetaBadges({
  item,
  isStandalone,
}: {
  readonly item: AuthorDirectoryItem;
  readonly isStandalone: boolean;
}) {
  const hasPrereq = Boolean(item.prerequisitePathTitle);
  const showFreeStart = !hasPrereq && !isStandalone;
  const isSequential = item.isSequential === true;
  const deps = item.dependentPaths ?? [];

  if (!hasPrereq && !showFreeStart && !isSequential && deps.length === 0) {
    return null;
  }

  const depLabel =
    deps.length === 1
      ? `${AUTHOR_DIRECTORY_LABELS.PREREQUISITE_FOR_PREFIX} ${deps[0].title}`
      : `${AUTHOR_DIRECTORY_LABELS.PREREQUISITE_FOR_COUNT_PREFIX} ${deps.length} ${AUTHOR_DIRECTORY_LABELS.PREREQUISITE_FOR_COUNT_SUFFIX}`;
  const depTooltip = deps.map((dep) => dep.title).join(', ');

  return (
    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
      {hasPrereq && (
        <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-800">
          <GitBranch size={11} className="shrink-0" />
          {AUTHOR_DIRECTORY_LABELS.PREREQUISITE_PREFIX}{' '}
          {item.prerequisitePathTitle}
        </span>
      )}
      {deps.length > 0 && (
        <span
          title={depTooltip}
          className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-900"
        >
          <KeyRound size={11} className="shrink-0" />
          {depLabel}
        </span>
      )}
      {showFreeStart && (
        <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800">
          {AUTHOR_DIRECTORY_LABELS.FREE_START_BADGE}
        </span>
      )}
      {isSequential && (
        <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
          <ListOrdered size={11} className="shrink-0" />
          {AUTHOR_DIRECTORY_LABELS.SEQUENTIAL_BADGE}
        </span>
      )}
    </div>
  );
}

function ChapterQuizRow({
  quiz,
  onOpenQuizPreview,
}: {
  readonly quiz: AuthorDirectoryChapterQuiz;
  readonly onOpenQuizPreview: (quizId: string) => void;
}) {
  const tone = STATUS_TONE_MAP[quiz.status] ?? 'gray';
  const label = STATUS_LABEL_MAP[quiz.status] ?? quiz.status;
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 bg-rose-50/35 px-3 py-2 text-xs">
      <div className="min-w-0 flex-1 flex flex-wrap items-center gap-1.5">
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700">
          <ClipboardCheck size={11} />
          {AUTHOR_DIRECTORY_LABELS.CHAPTER_QUIZ_LABEL}
        </span>
        <span className="truncate font-medium text-slate-800">{quiz.title}</span>
        {quiz.isRequired && (
          <span className="shrink-0 rounded-full border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
            {AUTHOR_DIRECTORY_LABELS.REQUIRED_BADGE}
          </span>
        )}
        <span className="shrink-0 text-[11px] text-slate-500">
          {quiz.questionCount} câu hỏi
          {typeof quiz.passScore === 'number' ? ` · Đạt ${quiz.passScore}%` : ''}
        </span>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Badge tone={tone}>{label}</Badge>
        <button
          type="button"
          onClick={() => onOpenQuizPreview(quiz.id)}
          className="secondary-button !h-7 !px-2 !text-[11px] inline-flex items-center gap-1 cursor-pointer"
        >
          <Eye size={12} />
          {AUTHOR_DIRECTORY_LABELS.DETAIL_ACTION}
        </button>
      </div>
    </li>
  );
}

function StageExamQuizCard({
  quiz,
  onOpenQuizPreview,
}: {
  readonly quiz: AuthorDirectoryChapterQuiz;
  readonly onOpenQuizPreview: (quizId: string) => void;
}) {
  const tone = STATUS_TONE_MAP[quiz.status] ?? 'gray';
  const label = STATUS_LABEL_MAP[quiz.status] ?? quiz.status;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50/60 px-3 py-2.5 text-xs">
      <div className="min-w-0 flex-1 flex flex-wrap items-center gap-1.5">
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-rose-300 bg-white px-2 py-0.5 text-[10px] font-bold text-rose-800">
          <ClipboardCheck size={11} />
          {AUTHOR_DIRECTORY_LABELS.STAGE_EXAM_QUIZ_LABEL}
        </span>
        <span className="truncate font-semibold text-slate-900">{quiz.title}</span>
        <span className="shrink-0 text-[11px] text-slate-600">
          {quiz.questionCount} câu hỏi
          {typeof quiz.passScore === 'number' ? ` · Đạt ${quiz.passScore}%` : ''}
        </span>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Badge tone={tone}>{label}</Badge>
        <button
          type="button"
          onClick={() => onOpenQuizPreview(quiz.id)}
          className="secondary-button !h-7 !px-2 !text-[11px] inline-flex items-center gap-1 cursor-pointer"
        >
          <Eye size={12} />
          {AUTHOR_DIRECTORY_LABELS.DETAIL_ACTION}
        </button>
      </div>
    </div>
  );
}

export function StageChaptersPanel({
  chapters,
  stageExamQuiz,
  onOpenLessonPreview,
  onOpenQuizPreview,
}: {
  readonly chapters?: readonly AuthorDirectoryChapter[];
  readonly stageExamQuiz?: AuthorDirectoryChapterQuiz | null;
  readonly onOpenLessonPreview: (lessonId: string) => void;
  readonly onOpenQuizPreview: (quizId: string) => void;
}) {
  const sortedChapters = useMemo(() => {
    if (!chapters || chapters.length === 0) return [];
    return [...chapters].sort((a, b) => a.displayOrder - b.displayOrder);
  }, [chapters]);

  if (sortedChapters.length === 0 && !stageExamQuiz) {
    return (
      <div className="mt-3 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs text-slate-500">
        {AUTHOR_DIRECTORY_LABELS.EMPTY_CHAPTERS}
      </div>
    );
  }

  return (
    <div className="mt-3 space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
      {sortedChapters.length === 0 ? (
        <p className="px-1 text-xs text-slate-500">
          {AUTHOR_DIRECTORY_LABELS.EMPTY_CHAPTERS}
        </p>
      ) : (
        sortedChapters.map((chapter, index) => {
          const quizzes = chapter.quizzes ?? [];
          const hasItems = chapter.lessons.length > 0 || quizzes.length > 0;
          return (
            <div
              key={chapter.id}
              className="rounded-lg border border-slate-200/80 bg-white overflow-hidden"
            >
              <div className="border-b border-slate-100 bg-slate-50/70 px-3 py-2 text-xs font-semibold text-slate-800">
                Chương {index + 1}: {chapter.title}
              </div>
              {!hasItems ? (
                <p className="px-3 py-2 text-xs text-slate-500">
                  {AUTHOR_DIRECTORY_LABELS.EMPTY_CHAPTER_LESSONS}
                </p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {chapter.lessons.map((lesson) => {
                    const lessonTone = STATUS_TONE_MAP[lesson.status] ?? 'gray';
                    const lessonLabel =
                      STATUS_LABEL_MAP[lesson.status] ?? lesson.status;
                    return (
                      <li
                        key={lesson.id}
                        className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
                      >
                        <span className="min-w-0 flex-1 truncate font-medium text-slate-700">
                          {lesson.title}
                        </span>
                        <div className="flex shrink-0 items-center gap-2">
                          <Badge tone={lessonTone}>{lessonLabel}</Badge>
                          <button
                            type="button"
                            onClick={() => onOpenLessonPreview(lesson.id)}
                            className="secondary-button !h-7 !px-2 !text-[11px] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Eye size={12} />
                            {AUTHOR_DIRECTORY_LABELS.DETAIL_ACTION}
                          </button>
                        </div>
                      </li>
                    );
                  })}
                  {quizzes.map((quiz) => (
                    <ChapterQuizRow
                      key={quiz.id}
                      quiz={quiz}
                      onOpenQuizPreview={onOpenQuizPreview}
                    />
                  ))}
                </ul>
              )}
            </div>
          );
        })
      )}
      {stageExamQuiz && (
        <StageExamQuizCard
          quiz={stageExamQuiz}
          onOpenQuizPreview={onOpenQuizPreview}
        />
      )}
    </div>
  );
}
