'use client';

import React, { useMemo } from 'react';
import { Eye, GitBranch, ListOrdered } from 'lucide-react';
import { Badge } from '@/components/common/CommonUi';
import { STATUS_LABEL_MAP, STATUS_TONE_MAP } from '@/constants/ui-theme';
import type {
  AuthorDirectoryChapter,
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

  if (!hasPrereq && !showFreeStart && !isSequential) {
    return null;
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
      {hasPrereq && (
        <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-800">
          <GitBranch size={11} className="shrink-0" />
          {AUTHOR_DIRECTORY_LABELS.PREREQUISITE_PREFIX}{' '}
          {item.prerequisitePathTitle}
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

export function StageChaptersPanel({
  chapters,
  onOpenLessonPreview,
}: {
  readonly chapters?: readonly AuthorDirectoryChapter[];
  readonly onOpenLessonPreview: (lessonId: string) => void;
}) {
  const sortedChapters = useMemo(() => {
    if (!chapters || chapters.length === 0) return [];
    return [...chapters].sort((a, b) => a.displayOrder - b.displayOrder);
  }, [chapters]);

  if (sortedChapters.length === 0) {
    return (
      <div className="mt-3 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs text-slate-500">
        {AUTHOR_DIRECTORY_LABELS.EMPTY_CHAPTERS}
      </div>
    );
  }

  return (
    <div className="mt-3 space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
      {sortedChapters.map((chapter, index) => (
        <div
          key={chapter.id}
          className="rounded-lg border border-slate-200/80 bg-white overflow-hidden"
        >
          <div className="border-b border-slate-100 bg-slate-50/70 px-3 py-2 text-xs font-semibold text-slate-800">
            Chương {index + 1}: {chapter.title}
          </div>
          {chapter.lessons.length === 0 ? (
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
                        {AUTHOR_DIRECTORY_LABELS.PREVIEW_ACTION}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ))}
    </div>
  );
}
