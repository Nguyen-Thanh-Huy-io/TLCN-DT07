'use client';

import React from 'react';
import { X } from 'lucide-react';
import {
  KeyboardKey,
  IconName,
  LearningPathType,
} from '@/constants/enums';
import { Icon } from '@/components/icons/Icon';
import {
  ChapterItem,
  ChapterQuizInputDto,
  CurriculumTrackItem,
  LearningPathItem,
  type LearningPathTypeValue,
} from '@/services/entities/learner.service';
import type { StandaloneQuizItem } from '@/services/entities/quiz.service';
import { LessonItem } from '@/types/models';
import { TopicPicker, type PickedTopic } from '@/features/topics/components/TopicEditor';
import { TopicCoverImagePicker } from '@/features/topics/components/TopicCoverImagePicker';
import { StatusPill } from '@/features/articles/components/ArticleList';
import { ChapterQuizSelectionEditor } from './ChapterQuizzesModal';
import {
  SingleTreePickerField,
  buildPrerequisitePathTreeNodes,
  buildStageExamTreeNodes,
  buildTrackPickerNodes,
} from './LearningPathPickers';

const DISABLED_ARROW_CLASS = 'opacity-30 cursor-not-allowed';
const MODAL_BACKDROP_CLASS =
  'fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]';
const MODAL_HEADER_CLASS =
  'flex items-center justify-between border-b border-slate-200 px-6 py-4 shrink-0';
const MODAL_CLOSE_BTN_CLASS =
  'flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 cursor-pointer';
const MODAL_FOOTER_CLASS =
  'flex items-center justify-end gap-2.5 border-t border-slate-200 bg-slate-50/70 px-6 py-3.5 shrink-0';
const FIELD_LABEL_CLASS = 'mb-1.5 block text-xs font-semibold text-slate-700';
const INPUT_MD_CLASS = 'form-input !h-10 !text-sm';
const HELPER_TEXT_CLASS = 'mt-1.5 text-xs text-slate-500';
const PATH_TYPE_BTN_BASE =
  'rounded-lg border px-3 py-2 text-left text-xs font-semibold transition-colors cursor-pointer';
const PATH_TYPE_BTN_ACTIVE = 'border-slate-900 bg-slate-900 text-white';
const PATH_TYPE_BTN_IDLE =
  'border-slate-200 bg-slate-50/70 text-slate-700 hover:border-slate-300 hover:bg-white';
const CANCEL_BTN_CLASS = 'secondary-button !h-9 !px-4 !text-sm';
const SUBMIT_BTN_CLASS = 'primary-button !h-9 !px-5 !text-sm font-semibold';
const CHECKBOX_CLASS = 'h-4 w-4 rounded border-slate-300 accent-slate-900 shrink-0';

function SelectedLessonSequence({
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
                idx === selectedLessons.length - 1 ? DISABLED_ARROW_CLASS : 'cursor-pointer'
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

// --- AddLessonsToChapterModal.tsx ---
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
    <div className={MODAL_BACKDROP_CLASS} role="dialog" aria-modal="true" onClick={onClose}>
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
          <button type="button" onClick={onClose} aria-label="Đóng" className={MODAL_CLOSE_BTN_CLASS}>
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
                disabled={isQuickCreating || !quickCreateTitle.trim() || !quickCreateTopic}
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
                Thứ tự bài học trong chương ({selectedLessons.length} bài)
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
                  const isChecked = selectedLessonIds.includes(lesson.id);
                  return (
                    <label
                      key={lesson.id}
                      className={`flex cursor-pointer items-center justify-between px-3.5 py-2.5 transition-colors hover:bg-slate-50 ${
                        isChecked ? 'bg-slate-100/70' : ''
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => onToggleLesson(lesson.id)}
                          className={CHECKBOX_CLASS}
                        />
                        <span className="line-clamp-1 text-sm font-medium text-slate-900">
                          {lesson.title}
                        </span>
                      </div>
                      <StatusPill status={lesson.status} />
                    </label>
                  );
                })
              )}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center justify-between border-t border-slate-200 bg-slate-50/70 px-6 py-3.5">
          <span className="text-xs text-slate-600">
            Đã chọn: <strong className="font-semibold text-slate-900">{selectedLessonIds.length}</strong> bài học
          </span>
          <div className="flex items-center gap-2.5">
            <button type="button" onClick={onClose} className={CANCEL_BTN_CLASS}>
              Hủy
            </button>
            <button
              type="button"
              id="btn-confirm-add-lessons"
              disabled={actionLoading}
              onClick={onConfirm}
              className={SUBMIT_BTN_CLASS}
            >
              {actionLoading ? 'Đang lưu...' : 'Xác nhận thêm vào chương'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// --- CreateChapterModal.tsx ---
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
  selectedLessonIds: string[];
  onToggleLesson: (lessonId: string) => void;
  onMoveSelectedLesson: (lessonId: string, direction: 'UP' | 'DOWN') => void;
  availableQuizzes?: StandaloneQuizItem[];
  selectedQuizItems?: ChapterQuizInputDto[];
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
  selectedLessonIds,
  onToggleLesson,
  onMoveSelectedLesson,
  availableQuizzes,
  selectedQuizItems,
  onChangeQuizItems,
}: CreateChapterModalProps) {
  if (!isOpen) return null;

  const selectedLessons = selectedLessonIds
    .map((id) => allLessons.find((l) => l.id === id))
    .filter((l): l is LessonItem => Boolean(l));

  return (
    <div className={MODAL_BACKDROP_CLASS} role="dialog" aria-modal="true" onClick={onClose}>
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className={MODAL_HEADER_CLASS}>
          <div>
            <h3 className="text-base font-bold text-slate-900">Thêm Chương mới</h3>
            {pathTitle && (
              <p className="mt-0.5 text-xs text-slate-500">
                Lộ trình: <strong className="text-slate-700">{pathTitle}</strong>
              </p>
            )}
          </div>
          <button type="button" onClick={onClose} aria-label="Đóng" className={MODAL_CLOSE_BTN_CLASS}>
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
                  const isChecked = selectedLessonIds.includes(lesson.id);
                  return (
                    <label
                      key={lesson.id}
                      className={`flex cursor-pointer items-center justify-between px-3.5 py-2.5 transition-colors hover:bg-slate-50 ${
                        isChecked ? 'bg-slate-100/70' : ''
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => onToggleLesson(lesson.id)}
                          className={CHECKBOX_CLASS}
                        />
                        <span className="truncate text-sm font-medium text-slate-900">
                          {lesson.title}
                        </span>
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

// --- LearningPathFormModal.tsx ---
interface LearningPathFormModalProps {
  isOpen: boolean;
  currentPathId?: string;
  heading: string;
  title: string;
  onTitleChange: (value: string) => void;
  titlePlaceholder?: string;
  description: string;
  onDescriptionChange: (value: string) => void;
  coverImageUrl?: string;
  onCoverImageUrlChange?: (url: string) => void;
  pathType?: LearningPathTypeValue;
  onPathTypeChange?: (value: LearningPathTypeValue) => void;
  trackId?: string;
  onTrackIdChange?: (value: string) => void;
  availableTracks?: CurriculumTrackItem[];
  prerequisitePathId?: string;
  onPrerequisitePathIdChange?: (value: string) => void;
  availablePrerequisitePaths?: LearningPathItem[];
  stageExamQuizId?: string;
  onStageExamQuizIdChange?: (value: string) => void;
  stageExamPassScore?: number;
  onStageExamPassScoreChange?: (value: number) => void;
  availableQuizzes?: StandaloneQuizItem[];
  isSequential?: boolean;
  onIsSequentialChange?: (value: boolean) => void;
  onClose: () => void;
  onSubmit: () => void;
  submitLabel: string;
  submitLoadingLabel: string;
  loading: boolean;
  submitId?: string;
}

/** Form Tạo / Sửa lộ trình học. */
export function LearningPathFormModal({
  isOpen,
  currentPathId,
  heading,
  title,
  onTitleChange,
  titlePlaceholder,
  description,
  onDescriptionChange,
  coverImageUrl,
  onCoverImageUrlChange,
  pathType,
  onPathTypeChange,
  trackId,
  onTrackIdChange,
  availableTracks,
  prerequisitePathId,
  onPrerequisitePathIdChange,
  availablePrerequisitePaths,
  stageExamQuizId,
  onStageExamQuizIdChange,
  stageExamPassScore,
  onStageExamPassScoreChange,
  availableQuizzes,
  isSequential,
  onIsSequentialChange,
  onClose,
  onSubmit,
  submitLabel,
  submitLoadingLabel,
  loading,
  submitId,
}: LearningPathFormModalProps) {
  if (!isOpen) return null;

  const isChronological = pathType !== LearningPathType.THEMATIC;
  const showTrackField = Boolean(onTrackIdChange && availableTracks && isChronological);
  const trackNodes = buildTrackPickerNodes(availableTracks ?? []);
  const selectedTrackIndex = (availableTracks ?? []).findIndex((t) => t.id === trackId);
  const selectedTrackLabel =
    selectedTrackIndex >= 0 && availableTracks
      ? `Mạch ${String(selectedTrackIndex + 1).padStart(2, '0')} · ${availableTracks[selectedTrackIndex].title}`
      : null;

  const prerequisiteNodes = buildPrerequisitePathTreeNodes(
    availablePrerequisitePaths ?? [],
    availableTracks ?? [],
    trackId,
    currentPathId,
  );
  const selectedPrereqLabel = prerequisitePathId
    ? availablePrerequisitePaths?.find((p) => p.id === prerequisitePathId)?.title ?? null
    : null;

  const stageExamNodes = buildStageExamTreeNodes(availableQuizzes ?? []);
  const selectedExam = stageExamQuizId
    ? availableQuizzes?.find((q) => q.id === stageExamQuizId)
    : undefined;
  const selectedExamLabel = selectedExam
    ? `${selectedExam.title} (${selectedExam.questionCount ?? 0} câu · đạt ${selectedExam.passingScorePercent ?? 70}%)`
    : null;

  return (
    <div className={MODAL_BACKDROP_CLASS} role="dialog" aria-modal="true" onClick={onClose}>
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className={MODAL_HEADER_CLASS}>
          <h3 className="text-base font-bold text-slate-900">{heading}</h3>
          <button type="button" onClick={onClose} aria-label="Đóng" className={MODAL_CLOSE_BTN_CLASS}>
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
          <div>
            <label className={FIELD_LABEL_CLASS}>Tên lộ trình *</label>
            <input
              type="text"
              placeholder={titlePlaceholder}
              value={title}
              onChange={(e) => onTitleChange(e.target.value)}
              className={INPUT_MD_CLASS}
            />
          </div>

          <div>
            <label className={FIELD_LABEL_CLASS}>Mô tả tóm tắt</label>
            <textarea
              rows={3}
              placeholder="Mô tả mục tiêu và nội dung trọng tâm của lộ trình..."
              value={description}
              onChange={(e) => onDescriptionChange(e.target.value)}
              className="form-input !text-sm"
            />
          </div>

          {onPathTypeChange && (
            <div>
              <label className={FIELD_LABEL_CLASS}>Phân loại lộ trình</label>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2" role="group" aria-label="Phân loại lộ trình">
                <button
                  type="button"
                  onClick={() => onPathTypeChange(LearningPathType.CHRONOLOGICAL)}
                  className={`${PATH_TYPE_BTN_BASE} ${
                    isChronological ? PATH_TYPE_BTN_ACTIVE : PATH_TYPE_BTN_IDLE
                  }`}
                >
                  Tiến trình lịch sử (Mạch niên biểu)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onPathTypeChange(LearningPathType.THEMATIC);
                    if (onPrerequisitePathIdChange) onPrerequisitePathIdChange('');
                  }}
                  className={`${PATH_TYPE_BTN_BASE} ${
                    !isChronological ? PATH_TYPE_BTN_ACTIVE : PATH_TYPE_BTN_IDLE
                  }`}
                >
                  Chuyên đề chuyên sâu
                </button>
              </div>
              <p className={HELPER_TEXT_CLASS}>
                {isChronological
                  ? 'Xếp theo chặng tuần tự trong Tiến trình lịch sử.'
                  : 'Học độc lập theo chủ điểm chuyên sâu.'}
              </p>
            </div>
          )}

          {showTrackField && onTrackIdChange && (
            <SingleTreePickerField
              label="Thuộc mạch tiến trình"
              placeholder="Chưa gắn mạch (tách riêng)"
              selectedId={trackId || ''}
              selectedLabel={selectedTrackLabel}
              modalTitle="Chọn mạch tiến trình"
              modalSubtitle="Chọn mạch mà chặng học này trực thuộc"
              searchPlaceholder="Tìm nhanh mạch tiến trình..."
              unitLabel="mạch"
              emptyText="Chưa có mạch tiến trình nào."
              nodes={trackNodes}
              onChange={onTrackIdChange}
            />
          )}

          {onPrerequisitePathIdChange && availablePrerequisitePaths && isChronological && (
            <SingleTreePickerField
              label="Lộ trình tiên quyết (Điều kiện mở khóa)"
              placeholder="Không có (Bắt đầu tự do / Chặng đầu tiên)"
              selectedId={prerequisitePathId || ''}
              selectedLabel={selectedPrereqLabel}
              modalTitle="Chọn lộ trình tiên quyết"
              modalSubtitle="Gom theo từng mạch tiến trình"
              searchPlaceholder="Tìm nhanh chặng hoặc mạch..."
              unitLabel="lộ trình"
              emptyText="Chưa có lộ trình niên biểu nào."
              helperText={
                prerequisitePathId
                  ? 'Học viên cần hoàn thành lộ trình tiên quyết trước khi mở khóa.'
                  : 'Không bắt buộc lộ trình trước — có thể đăng ký và học ngay.'
              }
              nodes={prerequisiteNodes}
              onChange={onPrerequisitePathIdChange}
            />
          )}

          {onStageExamQuizIdChange && availableQuizzes && (
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <SingleTreePickerField
                label="Bài kiểm tra cuối chặng (tùy chọn)"
                placeholder="Không yêu cầu bài thi cuối chặng"
                selectedId={stageExamQuizId || ''}
                selectedLabel={selectedExamLabel}
                modalTitle="Chọn bài kiểm tra cuối chặng"
                modalSubtitle="Phân nhóm theo đề chương trình học và đề luyện tập"
                searchPlaceholder="Tìm nhanh tên đề kiểm tra..."
                unitLabel="đề kiểm tra"
                emptyText="Chưa có đề kiểm tra nào."
                nodes={stageExamNodes}
                onChange={(nextQuizId) => {
                  onStageExamQuizIdChange(nextQuizId);
                  if (nextQuizId && onStageExamPassScoreChange) {
                    const picked = availableQuizzes.find((q) => q.id === nextQuizId);
                    if (picked?.passingScorePercent != null) {
                      onStageExamPassScoreChange(picked.passingScorePercent);
                    }
                  }
                }}
              />
              {stageExamQuizId && onStageExamPassScoreChange && (
                <div>
                  <label className={FIELD_LABEL_CLASS}>
                    Điểm đạt tối thiểu để mở chặng sau (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={stageExamPassScore ?? 70}
                    onChange={(e) =>
                      onStageExamPassScoreChange(
                        Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                      )
                    }
                    className="form-input !h-9 !w-32 !text-sm"
                  />
                </div>
              )}
              <p className="text-xs text-slate-500">
                {stageExamQuizId
                  ? 'Học viên phải hoàn thành bài học và vượt qua bài kiểm tra này để mở khóa chặng tiếp theo.'
                  : 'Nếu bỏ trống, chỉ cần hoàn thành 100% bài học trong chặng để qua chặng sau.'}
              </p>
            </div>
          )}

          {onCoverImageUrlChange && (
            <TopicCoverImagePicker
              value={coverImageUrl ?? ''}
              onChange={onCoverImageUrlChange}
              disabled={loading}
              title="Ảnh bìa lộ trình"
              compact
            />
          )}

          {onIsSequentialChange && (
            <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm font-medium text-slate-700">
              <input
                type="checkbox"
                checked={Boolean(isSequential)}
                onChange={(e) => onIsSequentialChange(e.target.checked)}
                className={CHECKBOX_CLASS}
              />
              <span>Yêu cầu học tuần tự (mở khóa dần theo từng chương/bài)</span>
            </label>
          )}
        </div>

        <div className={MODAL_FOOTER_CLASS}>
          <button type="button" onClick={onClose} className={CANCEL_BTN_CLASS}>
            Hủy
          </button>
          <button
            type="button"
            id={submitId}
            disabled={loading}
            onClick={onSubmit}
            className={SUBMIT_BTN_CLASS}
          >
            {loading ? submitLoadingLabel : submitLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

interface CurriculumTrackFormModalProps {
  isOpen: boolean;
  heading: string;
  title: string;
  onTitleChange: (value: string) => void;
  description: string;
  onDescriptionChange: (value: string) => void;
  onClose: () => void;
  onSubmit: () => void;
  submitLabel: string;
  loading: boolean;
}

/** Modal tạo / sửa Mạch tiến trình cốt lõi (CurriculumTrack). */
export function CurriculumTrackFormModal({
  isOpen,
  heading,
  title,
  onTitleChange,
  description,
  onDescriptionChange,
  onClose,
  onSubmit,
  submitLabel,
  loading,
}: CurriculumTrackFormModalProps) {
  if (!isOpen) return null;

  return (
    <div className={MODAL_BACKDROP_CLASS} role="dialog" aria-modal="true" onClick={onClose}>
      <div
        className="flex w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className={MODAL_HEADER_CLASS}>
          <h3 className="text-base font-bold text-slate-900">{heading}</h3>
          <button type="button" onClick={onClose} aria-label="Đóng" className={MODAL_CLOSE_BTN_CLASS}>
            <X size={18} />
          </button>
        </div>

        <div className="space-y-4 px-6 py-5">
          <div>
            <label className={FIELD_LABEL_CLASS}>Tên mạch tiến trình *</label>
            <input
              type="text"
              placeholder="Ví dụ: Tiến trình Lịch sử Việt Nam từ Dựng nước đến Đại Việt"
              value={title}
              onChange={(e) => onTitleChange(e.target.value)}
              className={INPUT_MD_CLASS}
            />
          </div>
          <div>
            <label className={FIELD_LABEL_CLASS}>Mô tả tổng quan về mạch</label>
            <textarea
              rows={4}
              placeholder="Tóm tắt mục tiêu và phạm vi kiến thức xuyên suốt các chặng trong mạch..."
              value={description}
              onChange={(e) => onDescriptionChange(e.target.value)}
              className="form-input !text-sm"
            />
          </div>
        </div>

        <div className={MODAL_FOOTER_CLASS}>
          <button
            type="button"
            onClick={onClose}
            className={CANCEL_BTN_CLASS}
            disabled={loading}
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={onSubmit}
            className={SUBMIT_BTN_CLASS}
            disabled={loading || !title.trim()}
          >
            {loading ? 'Đang lưu...' : submitLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
