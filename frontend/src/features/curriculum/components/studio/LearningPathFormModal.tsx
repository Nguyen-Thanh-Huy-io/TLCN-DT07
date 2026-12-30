'use client';

import React, { useState } from 'react';
import { ChevronDown, X } from 'lucide-react';
import { LearningPathType } from '@/constants/enums';
import type {
  CurriculumTrackItem,
  LearningPathItem,
  LearningPathTypeValue,
} from '@/services/entities/learner.service';
import type { StandaloneQuizItem } from '@/services/entities/quiz.service';
import { TopicCoverImagePicker } from '@/features/topics/components/TopicCoverImagePicker';
import {
  SingleTreePickerField,
  buildPrerequisitePathTreeNodes,
  buildStageExamTreeNodes,
  buildTrackPickerNodes,
} from './LearningPathPickers';
import { collectUsedQuizzesInScope } from './curriculum-quiz-scope.util';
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
} from './StudioModalShared';

const DEFAULT_PASS_SCORE = 70;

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
  allPathsForQuizScope?: LearningPathItem[];
  isSequential?: boolean;
  onIsSequentialChange?: (value: boolean) => void;
  onClose: () => void;
  onSubmit: () => void;
  submitLabel: string;
  submitLoadingLabel: string;
  loading: boolean;
  submitId?: string;
}

interface StageExamFieldsProps {
  stageExamQuizId: string;
  onStageExamQuizIdChange: (value: string) => void;
  stageExamPassScore?: number;
  onStageExamPassScoreChange?: (value: number) => void;
  availableQuizzes: StandaloneQuizItem[];
  selectedExamLabel: string | null;
  stageExamNodes: ReturnType<typeof buildStageExamTreeNodes>;
}

function StageExamFields({
  stageExamQuizId,
  onStageExamQuizIdChange,
  stageExamPassScore,
  onStageExamPassScoreChange,
  availableQuizzes,
  selectedExamLabel,
  stageExamNodes,
}: StageExamFieldsProps) {
  return (
    <div className="space-y-3">
      <SingleTreePickerField
        label="Bài kiểm tra cuối chặng (thi vượt cấp)"
        placeholder="Không yêu cầu"
        selectedId={stageExamQuizId || ''}
        selectedLabel={selectedExamLabel}
        modalTitle="Chọn bài kiểm tra cuối chặng"
        modalSubtitle="Chọn đề kiểm tra cần vượt qua để hoàn thành hoặc vượt cấp chặng"
        searchPlaceholder="Tìm nhanh tên đề kiểm tra..."
        unitLabel="đề kiểm tra"
        emptyText="Chưa có đề kiểm tra nào."
        helperText="Mỗi đề chỉ gắn 1 lần trong cùng mạch để tránh tự động tính đạt chéo."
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
          <label className={FIELD_LABEL_CLASS}>Điểm đạt tối thiểu (%)</label>
          <input
            type="number"
            min={0}
            max={100}
            value={stageExamPassScore ?? DEFAULT_PASS_SCORE}
            onChange={(e) =>
              onStageExamPassScoreChange(
                Math.max(0, Math.min(100, Number(e.target.value) || 0)),
              )
            }
            className="form-input !h-9 !w-32 !text-sm"
          />
        </div>
      )}
    </div>
  );
}

interface LearningPathAdvancedFieldsProps {
  isChronological: boolean;
  prerequisitePathId?: string;
  onPrerequisitePathIdChange?: (value: string) => void;
  availablePrerequisitePaths?: LearningPathItem[];
  selectedPrereqLabel: string | null;
  prerequisiteNodes: ReturnType<typeof buildPrerequisitePathTreeNodes>;
  isSequential?: boolean;
  onIsSequentialChange?: (value: boolean) => void;
  coverImageUrl?: string;
  onCoverImageUrlChange?: (url: string) => void;
  loading: boolean;
}

function LearningPathAdvancedFields({
  isChronological,
  prerequisitePathId,
  onPrerequisitePathIdChange,
  availablePrerequisitePaths,
  selectedPrereqLabel,
  prerequisiteNodes,
  isSequential,
  onIsSequentialChange,
  coverImageUrl,
  onCoverImageUrlChange,
  loading,
}: LearningPathAdvancedFieldsProps) {
  return (
    <div className="space-y-4 border-t border-slate-200 px-4 py-4">
      {onPrerequisitePathIdChange &&
        availablePrerequisitePaths &&
        isChronological && (
          <SingleTreePickerField
            label="Lộ trình tiên quyết"
            placeholder="Không bắt buộc"
            selectedId={prerequisitePathId || ''}
            selectedLabel={selectedPrereqLabel}
            modalTitle="Chọn lộ trình tiên quyết"
            modalSubtitle="Chọn lộ trình cần hoàn thành trước khi mở khóa chặng này"
            searchPlaceholder="Tìm nhanh chặng hoặc mạch..."
            unitLabel="lộ trình"
            emptyText="Chưa có lộ trình nào."
            nodes={prerequisiteNodes}
            onChange={onPrerequisitePathIdChange}
          />
        )}

      {onIsSequentialChange && (
        <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-slate-700">
          <input
            type="checkbox"
            checked={Boolean(isSequential)}
            onChange={(e) => onIsSequentialChange(e.target.checked)}
            className={CHECKBOX_CLASS}
          />
          <span>Yêu cầu học tuần tự</span>
        </label>
      )}

      {onCoverImageUrlChange && (
        <TopicCoverImagePicker
          value={coverImageUrl ?? ''}
          onChange={onCoverImageUrlChange}
          disabled={loading}
          title="Ảnh bìa"
          compact
        />
      )}
    </div>
  );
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
  allPathsForQuizScope,
  isSequential,
  onIsSequentialChange,
  onClose,
  onSubmit,
  submitLabel,
  submitLoadingLabel,
  loading,
  submitId,
}: LearningPathFormModalProps) {
  const configuredAdvancedCount =
    Number(Boolean(prerequisitePathId)) +
    Number(Boolean(isSequential)) +
    Number(Boolean(coverImageUrl?.trim()));
  const [advancedOpen, setAdvancedOpen] = useState(
    () => Boolean(currentPathId) && configuredAdvancedCount > 0,
  );

  if (!isOpen) return null;

  const isChronological = pathType !== LearningPathType.THEMATIC;
  const showTrackField = Boolean(
    onTrackIdChange && availableTracks && isChronological,
  );
  const trackNodes = buildTrackPickerNodes(availableTracks ?? []);
  const selectedTrackLabel = trackId
    ? availableTracks?.find((t) => t.id === trackId)?.title ?? null
    : null;

  const prerequisiteNodes = buildPrerequisitePathTreeNodes(
    availablePrerequisitePaths ?? [],
    availableTracks ?? [],
    trackId,
    currentPathId,
  );
  const selectedPrereqLabel = prerequisitePathId
    ? availablePrerequisitePaths?.find((p) => p.id === prerequisitePathId)
        ?.title ?? null
    : null;

  const usedQuizLabels = collectUsedQuizzesInScope(
    allPathsForQuizScope ?? availablePrerequisitePaths ?? [],
    {
      pathId: currentPathId,
      trackId: trackId || null,
      excludeStageExamPathId: currentPathId,
    },
  );
  const stageExamNodes = buildStageExamTreeNodes(
    availableQuizzes ?? [],
    usedQuizLabels,
  );
  const selectedExam = stageExamQuizId
    ? availableQuizzes?.find((q) => q.id === stageExamQuizId)
    : undefined;
  const selectedExamLabel = selectedExam
    ? `${selectedExam.title} (${selectedExam.questionCount ?? 0} câu · đạt ${selectedExam.passingScorePercent ?? DEFAULT_PASS_SCORE}%)`
    : null;

  const hasAdvancedSection = Boolean(
    (onPrerequisitePathIdChange &&
      availablePrerequisitePaths &&
      isChronological) ||
      onIsSequentialChange ||
      onCoverImageUrlChange,
  );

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
          <h3 className="text-base font-bold text-slate-900">{heading}</h3>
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
          <div>
            <label className={FIELD_LABEL_CLASS}>
              {isChronological ? 'Tên chặng *' : 'Tên chuyên đề *'}
            </label>
            <input
              type="text"
              placeholder={titlePlaceholder}
              value={title}
              onChange={(e) => onTitleChange(e.target.value)}
              className={INPUT_MD_CLASS}
            />
          </div>

          <div>
            <label className={FIELD_LABEL_CLASS}>Mô tả</label>
            <textarea
              rows={3}
              placeholder={
                isChronological
                  ? 'Mô tả ngắn gọn nội dung chặng...'
                  : 'Mô tả ngắn gọn nội dung chuyên đề...'
              }
              value={description}
              onChange={(e) => onDescriptionChange(e.target.value)}
              className="form-input !text-sm"
            />
          </div>

          {showTrackField && onTrackIdChange && (
            <SingleTreePickerField
              label="Mạch tiến trình"
              placeholder="Chưa gắn mạch"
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

          {onStageExamQuizIdChange && availableQuizzes && (
            <StageExamFields
              stageExamQuizId={stageExamQuizId ?? ''}
              onStageExamQuizIdChange={onStageExamQuizIdChange}
              stageExamPassScore={stageExamPassScore}
              onStageExamPassScoreChange={onStageExamPassScoreChange}
              availableQuizzes={availableQuizzes}
              selectedExamLabel={selectedExamLabel}
              stageExamNodes={stageExamNodes}
            />
          )}

          {hasAdvancedSection && (
            <div className="rounded-xl border border-slate-200 bg-slate-50/50">
              <button
                type="button"
                aria-expanded={advancedOpen}
                onClick={() => setAdvancedOpen((prev) => !prev)}
                className="flex w-full cursor-pointer items-center justify-between px-4 py-3 text-left text-xs font-semibold text-slate-700 transition hover:text-slate-900"
              >
                <span className="flex items-center gap-2">
                  <span>Cài đặt nâng cao</span>
                  {configuredAdvancedCount > 0 && (
                    <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-semibold tabular-nums text-slate-700">
                      {configuredAdvancedCount}
                    </span>
                  )}
                </span>
                <ChevronDown
                  size={15}
                  className={`text-slate-400 transition-transform ${advancedOpen ? 'rotate-180' : ''}`}
                />
              </button>

              {advancedOpen && (
                <LearningPathAdvancedFields
                  isChronological={isChronological}
                  prerequisitePathId={prerequisitePathId}
                  onPrerequisitePathIdChange={onPrerequisitePathIdChange}
                  availablePrerequisitePaths={availablePrerequisitePaths}
                  selectedPrereqLabel={selectedPrereqLabel}
                  prerequisiteNodes={prerequisiteNodes}
                  isSequential={isSequential}
                  onIsSequentialChange={onIsSequentialChange}
                  coverImageUrl={coverImageUrl}
                  onCoverImageUrlChange={onCoverImageUrlChange}
                  loading={loading}
                />
              )}
            </div>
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
