'use client';

import React from 'react';
import { X } from 'lucide-react';
import { IconName } from '@/constants/enums';
import { Icon } from '@/components/icons/Icon';
import type { ChapterQuizInputDto } from '@/services/entities/learner.service';
import type { StandaloneQuizItem } from '@/services/entities/quiz.service';
import type { LessonItem } from '@/types/models';
import { StatusPill } from '@/features/articles/components/ArticleList';
import { ChapterQuizSelectionEditor } from './ChapterQuizzesModal';
import {
  CANCEL_BTN_CLASS,
  CHECKBOX_CLASS,
  FIELD_LABEL_CLASS,
  INPUT_MD_CLASS,
  MODAL_BACKDROP_CLASS,
  MODAL_CLOSE_BTN_CLASS,
  MODAL_FOOTER_CLASS,
  MODAL_HEADER_CLASS,
  SUBMIT_BTN_CLASS,
  SelectedLessonSequence,
} from './StudioModalShared';

interface CreateChapterModalProps {
  isOpen: boolean;
  pathTitle?: string;
  title: string;
  onTitleChange: (value: string) => void;
  description: string;
  onDescriptionChange: (value: string) => void;
  onClose: () => void;
  onSubmit: () => void;
  loading: boolean;

  searchTerm: string;
  onSearchChange: (value: string) => void;
  allLessons: LessonItem[];
  filteredLessons: LessonItem[];
  existingPathLessonTitleById?: ReadonlyMap<string, string>;
  selectedLessonIds: string[];
  onToggleLesson: (lessonId: string) => void;
  onMoveSelectedLesson: (lessonId: string, direction: 'UP' | 'DOWN') => void;
  availableQuizzes?: StandaloneQuizItem[];
  selectedQuizItems?: ChapterQuizInputDto[];
  usedQuizLabels?: ReadonlyMap<string, string>;
  onChangeQuizItems?: (items: ChapterQuizInputDto[]) => void;
}

/** Form "Thêm Chương mới". */
export function CreateChapterModal({
  isOpen,
  pathTitle,
  title,
  onTitleChange,
  description,
  onDescriptionChange,
  onClose,
  onSubmit,
  loading,
  searchTerm,
  onSearchChange,
  allLessons,
  filteredLessons,
  existingPathLessonTitleById,
  selectedLessonIds,
  onToggleLesson,
  onMoveSelectedLesson,
  availableQuizzes,
  selectedQuizItems,
  usedQuizLabels,
  onChangeQuizItems,
}: CreateChapterModalProps) {
  if (!isOpen) return null;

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
              Thêm Chương mới
            </h3>
            {pathTitle && (
              <p className="mt-0.5 text-xs text-slate-500">
                Lộ trình: <strong className="text-slate-700">{pathTitle}</strong>
              </p>
            )}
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
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={FIELD_LABEL_CLASS}>Tên chương *</label>
              <input
                type="text"
                placeholder="Ví dụ: Chương 1. Việt Nam sau năm 1945"
                value={title}
                onChange={(e) => onTitleChange(e.target.value)}
                className={INPUT_MD_CLASS}
              />
            </div>
            <div>
              <label className={FIELD_LABEL_CLASS}>Mô tả ngắn</label>
              <input
                type="text"
                placeholder="Tóm tắt trọng tâm kiến thức của chương..."
                value={description}
                onChange={(e) => onDescriptionChange(e.target.value)}
                className={INPUT_MD_CLASS}
              />
            </div>
          </div>

          <div>
            <label className={FIELD_LABEL_CLASS}>
              Bài học trong chương (theo đúng thứ tự này)
            </label>
            {selectedLessons.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-3 text-xs italic text-slate-500">
                Chưa chọn bài học nào — tick chọn ở danh sách thư viện bên dưới.
              </div>
            ) : (
              <SelectedLessonSequence
                selectedLessons={selectedLessons}
                onMoveSelectedLesson={onMoveSelectedLesson}
                onToggleLesson={onToggleLesson}
              />
            )}
          </div>

          <div>
            <label className={FIELD_LABEL_CLASS}>Chọn bài học từ thư viện</label>
            <div className="relative mb-2">
              <input
                type="text"
                placeholder="Tìm bài học..."
                value={searchTerm}
                onChange={(e) => onSearchChange(e.target.value)}
                className="form-input !h-9 !pl-9 !text-sm"
              />
              <span className="pointer-events-none absolute left-3 top-2.5 text-slate-400">
                <Icon name={IconName.SEARCH} size={14} />
              </span>
            </div>
            <div className="max-h-56 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200">
              {filteredLessons.length === 0 ? (
                <div className="p-5 text-center text-xs text-slate-400">
                  Không có bài học nào trong thư viện.
                </div>
              ) : (
                filteredLessons.map((lesson) => {
                  const existingChapterTitle = existingPathLessonTitleById?.get(lesson.id);
                  const isLocked = Boolean(existingChapterTitle);
                  const isChecked = selectedLessonIds.includes(lesson.id);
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
                      <div className="flex min-w-0 items-center gap-2.5">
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
                          <span className="block truncate text-sm font-medium text-slate-900">
                            {lesson.title}
                          </span>
                          {existingChapterTitle && (
                            <span className="mt-0.5 block truncate text-[11px] font-medium text-amber-700">
                              Đã có ở {existingChapterTitle}
                            </span>
                          )}
                        </div>
                      </div>
                      <StatusPill status={lesson.status} />
                    </label>
                  );
                })
              )}
            </div>
          </div>

          {availableQuizzes && onChangeQuizItems && (
            <ChapterQuizSelectionEditor
              availableQuizzes={availableQuizzes}
              selectedItems={selectedQuizItems ?? []}
              usedQuizLabels={usedQuizLabels}
              onChange={onChangeQuizItems}
            />
          )}
        </div>

        <div className={MODAL_FOOTER_CLASS}>
          <button type="button" onClick={onClose} className={CANCEL_BTN_CLASS}>
            Hủy
          </button>
          <button
            type="button"
            id="btn-confirm-create-chapter"
            disabled={loading}
            onClick={onSubmit}
            className={SUBMIT_BTN_CLASS}
          >
            {loading
              ? 'Đang tạo...'
              : `Tạo chương${selectedLessons.length > 0 ? ` (${selectedLessons.length} bài)` : ''}`}
          </button>
        </div>
      </div>
    </div>
  );
}
