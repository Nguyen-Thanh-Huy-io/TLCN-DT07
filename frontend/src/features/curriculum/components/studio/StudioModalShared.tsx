'use client';

import React from 'react';
import type { LessonItem } from '@/types/models';

const DISABLED_ARROW_CLASS = 'opacity-30 cursor-not-allowed';
export const MODAL_BACKDROP_CLASS =
  'fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]';
export const MODAL_HEADER_CLASS =
  'flex items-center justify-between border-b border-slate-200 px-6 py-4 shrink-0';
export const MODAL_CLOSE_BTN_CLASS =
  'flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 cursor-pointer';
export const MODAL_FOOTER_CLASS =
  'flex items-center justify-end gap-2.5 border-t border-slate-200 bg-slate-50/70 px-6 py-3.5 shrink-0';
export const FIELD_LABEL_CLASS =
  'mb-1.5 block text-xs font-semibold text-slate-700';
export const INPUT_MD_CLASS = 'form-input !h-10 !text-sm';
export const CANCEL_BTN_CLASS = 'secondary-button !h-9 !px-4 !text-sm';
export const SUBMIT_BTN_CLASS = 'primary-button !h-9 !px-5 !text-sm font-semibold';
export const CHECKBOX_CLASS =
  'h-4 w-4 rounded border-slate-300 accent-slate-900 shrink-0';

export function SelectedLessonSequence({
  selectedLessons,
  onMoveSelectedLesson,
  onToggleLesson,
}: {
  selectedLessons: LessonItem[];
  onMoveSelectedLesson: (lessonId: string, direction: 'UP' | 'DOWN') => void;
  onToggleLesson: (lessonId: string) => void;
}) {
  return (
    <div className="space-y-1.5">
      {selectedLessons.map((lesson, idx) => (
        <div
          key={lesson.id}
          className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-2"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="w-5 shrink-0 text-center font-mono text-xs font-bold text-slate-700">
              {idx + 1}
            </span>
            <span className="truncate text-sm font-medium text-slate-900">
              {lesson.title}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              disabled={idx === 0}
              onClick={() => onMoveSelectedLesson(lesson.id, 'UP')}
              className={`rounded p-1 text-slate-500 hover:bg-white ${
                idx === 0 ? DISABLED_ARROW_CLASS : 'cursor-pointer'
              }`}
              title="Chuyển lên"
            >
              ▲
            </button>
            <button
              type="button"
              disabled={idx === selectedLessons.length - 1}
              onClick={() => onMoveSelectedLesson(lesson.id, 'DOWN')}
              className={`rounded p-1 text-slate-500 hover:bg-white ${
                idx === selectedLessons.length - 1
                  ? DISABLED_ARROW_CLASS
                  : 'cursor-pointer'
              }`}
              title="Chuyển xuống"
            >
              ▼
            </button>
            <button
              type="button"
              onClick={() => onToggleLesson(lesson.id)}
              className="rounded p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
              title="Bỏ khỏi chương"
            >
              ✕
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
