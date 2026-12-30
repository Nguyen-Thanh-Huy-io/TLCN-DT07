'use client';

import React from 'react';
import { X } from 'lucide-react';
import { IconName, KeyboardKey } from '@/constants/enums';
import { Icon } from '@/components/icons/Icon';
import type { ChapterItem } from '@/services/entities/learner.service';
import type { LessonItem } from '@/types/models';
import {
  TopicPicker,
  type PickedTopic,
} from '@/features/topics/components/TopicEditor';
import { StatusPill } from '@/features/articles/components/ArticleList';
import {
  CANCEL_BTN_CLASS,
  CHECKBOX_CLASS,
  MODAL_BACKDROP_CLASS,
  MODAL_CLOSE_BTN_CLASS,
  MODAL_HEADER_CLASS,
  SUBMIT_BTN_CLASS,
  SelectedLessonSequence,
} from './StudioModalShared';

interface AddLessonsToChapterModalProps {
  isOpen: boolean;
  chapter: ChapterItem | null;
  onClose: () => void;

  quickCreateTitle: string;
  onQuickCreateTitleChange: (value: string) => void;
  quickCreateTopic: PickedTopic | null;
  onQuickCreateTopicChange: (topic: PickedTopic | null) => void;
  onQuickCreate: () => void;
  isQuickCreating: boolean;

  allLessons: LessonItem[];
  searchTerm: string;
  onSearchChange: (value: string) => void;
  filteredLessons: LessonItem[];
  existingLessonIds?: ReadonlySet<string>;
  otherChapterTitleByLessonId?: ReadonlyMap<string, string>;
  selectedLessonIds: string[];
  onToggleLesson: (lessonId: string) => void;
  onMoveSelectedLesson: (lessonId: string, direction: 'UP' | 'DOWN') => void;

  onConfirm: () => void;
  actionLoading: boolean;
}

/** Modal "Quản lý & Sắp xếp Lesson trong chương". */
export function AddLessonsToChapterModal({
  isOpen,
  chapter,
  onClose,
  quickCreateTitle,
  onQuickCreateTitleChange,
  quickCreateTopic,
  onQuickCreateTopicChange,
  onQuickCreate,
  isQuickCreating,
  allLessons,
  searchTerm,
  onSearchChange,
  filteredLessons,
  existingLessonIds,
  otherChapterTitleByLessonId,
  selectedLessonIds,
  onToggleLesson,
  onMoveSelectedLesson,
  onConfirm,
  actionLoading,
}: AddLessonsToChapterModalProps) {
  if (!isOpen || !chapter) return null;

  const selectedLessons = selectedLessonIds
    .map((id) => allLessons.find((l) => l.id === id))
    .filter((l): l is LessonItem => Boolean(l));

  return (
    <div
      className={MODAL_BACKDROP_CLASS}
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className={MODAL_HEADER_CLASS}>
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Thêm bài học vào chương
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Chương: <strong className="text-slate-700">{chapter.title}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className={MODAL_CLOSE_BTN_CLASS}
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
          <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="flex items-center gap-2">
              <input
                type="text"
                placeholder="Nhập tên bài học mới rồi nhấn Enter để tạo nhanh..."
                value={quickCreateTitle}
                onChange={(e) => onQuickCreateTitleChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === KeyboardKey.ENTER) {
                    e.preventDefault();
                    onQuickCreate();
                  }
                }}
                disabled={isQuickCreating}
                className="form-input !h-9 flex-1 !text-sm"
              />
              <button
                type="button"
                onClick={onQuickCreate}
                disabled={
                  isQuickCreating ||
                  !quickCreateTitle.trim() ||
                  !quickCreateTopic
                }
                className="primary-button shrink-0 !h-9 !px-3.5 !text-xs font-semibold"
              >
                <Icon name={IconName.PLUS} size={13} />
                <span>{isQuickCreating ? 'Đang tạo...' : 'Tạo nhanh'}</span>
              </button>
            </div>
            <TopicPicker
              value={quickCreateTopic}
              onChange={onQuickCreateTopicChange}
              placeholder="Bài học mới thuộc chủ đề nào (bắt buộc)..."
            />
            <p className="text-xs text-slate-500">
              Bài học tạo nhanh ở dạng bản nháp — mở lại trong &quot;Thư viện bài học&quot; để soạn nội dung chi tiết.
            </p>
          </div>

          {selectedLessons.length > 0 && (
            <div className="max-h-44 space-y-2 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/40 p-3">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Bài học mới sẽ thêm ({selectedLessons.length} bài)
              </div>
              <SelectedLessonSequence
                selectedLessons={selectedLessons}
                onMoveSelectedLesson={onMoveSelectedLesson}
                onToggleLesson={onToggleLesson}
              />
            </div>
          )}

          <div className="space-y-2">
            <div className="relative">
              <input
                type="text"
                placeholder="Tìm bài học có sẵn trong thư viện..."
                value={searchTerm}
                onChange={(e) => onSearchChange(e.target.value)}
                className="form-input !h-9 !pl-9 !text-sm"
              />
              <span className="pointer-events-none absolute left-3 top-2.5 text-slate-400">
                <Icon name={IconName.SEARCH} size={14} />
              </span>
            </div>

            <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200">
              {filteredLessons.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400">
                  Không có bài học nào trong thư viện.
                </div>
              ) : (
                filteredLessons.map((lesson) => {
                  const isAlreadyInChapter = Boolean(existingLessonIds?.has(lesson.id));
                  const otherChapterTitle = otherChapterTitleByLessonId?.get(lesson.id);
                  const isLocked = isAlreadyInChapter || Boolean(otherChapterTitle);
                  const isChecked = isAlreadyInChapter || selectedLessonIds.includes(lesson.id);
                  return (
                    <label
                      key={lesson.id}
                      className={`flex items-center justify-between gap-2 px-3.5 py-2.5 transition-colors ${
                        isLocked
                          ? 'cursor-not-allowed bg-slate-50/80 opacity-75'
                          : isChecked
                            ? 'cursor-pointer bg-slate-100/70 hover:bg-slate-100'
                            : 'cursor-pointer hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          disabled={isLocked}
                          onChange={() => {
                            if (!isLocked) onToggleLesson(lesson.id);
                          }}
                          className={`${CHECKBOX_CLASS} disabled:cursor-not-allowed disabled:opacity-60`}
                        />
                        <div className="min-w-0">
                          <span className="line-clamp-1 text-sm font-medium text-slate-900">
                            {lesson.title}
                          </span>
                          {otherChapterTitle && !isAlreadyInChapter && (
                            <span className="mt-0.5 block truncate text-[11px] font-medium text-amber-700">
                              Đã có ở {otherChapterTitle}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        {isAlreadyInChapter && (
                          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                            Đã thêm
                          </span>
                        )}
                        <StatusPill status={lesson.status} />
                      </div>
                    </label>
                  );
                })
              )}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center justify-between border-t border-slate-200 bg-slate-50/70 px-6 py-3.5">
          <span className="text-xs text-slate-600">
            Chọn thêm:{' '}
            <strong className="font-semibold text-slate-900">
              {selectedLessonIds.length}
            </strong>{' '}
            bài học mới
          </span>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className={CANCEL_BTN_CLASS}
            >
              Hủy
            </button>
            <button
              type="button"
              id="btn-confirm-add-lessons"
              disabled={actionLoading || selectedLessonIds.length === 0}
              onClick={onConfirm}
              className={`${SUBMIT_BTN_CLASS} disabled:cursor-not-allowed disabled:opacity-50`}
            >
              {actionLoading ? 'Đang lưu...' : 'Xác nhận thêm vào chương'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
