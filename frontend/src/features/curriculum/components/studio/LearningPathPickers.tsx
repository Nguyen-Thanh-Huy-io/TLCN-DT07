'use client';

import React, { useState } from 'react';
import { ChevronRight, X } from 'lucide-react';
import { LearningPathType, QuizScope } from '@/constants/enums';
import {
  TreeSelectModal,
  type TreeSelectNode,
} from '@/components/common/TreeSelectModal';
import type {
  CurriculumTrackItem,
  LearningPathItem,
} from '@/services/entities/learner.service';
import type { StandaloneQuizItem } from '@/services/entities/quiz.service';

const FIELD_LABEL_CLASS = 'mb-1.5 block text-xs font-semibold text-slate-700';
const ACTIVATE_KEYS = new Set(['Enter', ' ']);

function sortChronoStages(
  stages: readonly LearningPathItem[],
): LearningPathItem[] {
  return [...stages].sort(
    (a, b) =>
      (a.stageOrder || 0) - (b.stageOrder || 0) ||
      (a.displayOrder || 0) - (b.displayOrder || 0) ||
      a.title.localeCompare(b.title, 'vi'),
  );
}

/** Dựng danh sách nút Mạch tiến trình để chọn trong TreeSelectModal. */
export function buildTrackPickerNodes(
  tracks: readonly CurriculumTrackItem[],
): TreeSelectNode[] {
  return tracks.map((track) => ({
    id: track.id,
    label: track.title,
    selectable: true,
  }));
}

/**
 * Thu thập ID của chính lộ trình đang xét cùng toàn bộ hậu duệ phụ thuộc
 * trực tiếp hoặc gián tiếp vào nó (A <- B <- C), dùng để chặn sớm vòng lặp trên UI.
 */
export function collectDependentPathIds(
  paths: readonly LearningPathItem[],
  targetPathId?: string | null,
): Set<string> {
  const blocked = new Set<string>();
  if (!targetPathId) return blocked;

  const childrenMap = new Map<string, string[]>();
  for (const p of paths) {
    if (!p.prerequisitePathId) continue;
    const list = childrenMap.get(p.prerequisitePathId) ?? [];
    list.push(p.id);
    childrenMap.set(p.prerequisitePathId, list);
  }

  const queue: string[] = [targetPathId];
  while (queue.length > 0) {
    const currentId = queue.shift()!;
    if (blocked.has(currentId)) continue;
    blocked.add(currentId);
    for (const childId of childrenMap.get(currentId) ?? []) {
      queue.push(childId);
    }
  }
  return blocked;
}

/**
 * Dựng cây chọn Lộ trình tiên quyết gom theo từng Mạch tiến trình (2 tầng),
 * ưu tiên đưa Mạch đang chọn lên đầu danh sách và loại bỏ mọi chặng có nguy cơ tạo vòng lặp.
 */
export function buildPrerequisitePathTreeNodes(
  paths: readonly LearningPathItem[],
  tracks: readonly CurriculumTrackItem[],
  preferredTrackId?: string,
  excludePathId?: string | null,
): TreeSelectNode[] {
  const blockedIds = collectDependentPathIds(paths, excludePathId);
  const chronoPaths = paths.filter(
    (p) =>
      p.pathType !== LearningPathType.THEMATIC && !blockedIds.has(p.id),
  );
  const trackIndexEntries = tracks.map((track, idx) => ({
    track,
    originalIndex: idx,
  }));
  const orderedTracks = preferredTrackId
    ? [
        ...trackIndexEntries.filter((e) => e.track.id === preferredTrackId),
        ...trackIndexEntries.filter((e) => e.track.id !== preferredTrackId),
      ]
    : trackIndexEntries;

  const nodes: TreeSelectNode[] = [];
  for (const { track } of orderedTracks) {
    const stages = sortChronoStages(
      chronoPaths.filter((p) => p.trackId === track.id),
    );
    if (stages.length === 0) continue;
    nodes.push({
      id: `track:${track.id}`,
      label: track.title,
      selectable: false,
      children: stages.map((stage, sIdx) => ({
        id: stage.id,
        label: `${sIdx + 1}. ${stage.title}`,
        selectable: true,
      })),
    });
  }

  const assignedIds = new Set(tracks.map((t) => t.id));
  const unassigned = sortChronoStages(
    chronoPaths.filter((p) => !p.trackId || !assignedIds.has(p.trackId)),
  );
  if (unassigned.length > 0) {
    nodes.push({
      id: 'track:__unassigned__',
      label: 'Chưa gắn mạch',
      selectable: false,
      children: unassigned.map((stage, sIdx) => ({
        id: stage.id,
        label: `${sIdx + 1}. ${stage.title}`,
        selectable: true,
      })),
    });
  }

  return nodes;
}

function toQuizTreeNode(
  quiz: StandaloneQuizItem,
  usedQuizLabels?: ReadonlyMap<string, string>,
): TreeSelectNode {
  const count = quiz.questionCount ?? 0;
  const passScore = quiz.passingScorePercent ?? 70;
  const usedLabel = usedQuizLabels?.get(quiz.id);
  return {
    id: quiz.id,
    label: `${quiz.title} (${count} câu · đạt ${passScore}%)`,
    selectable: !usedLabel,
    ...(usedLabel
      ? { disabled: true, hint: `Đã dùng ở ${usedLabel}` }
      : {}),
  };
}

/** Dựng cây chọn Bài kiểm tra cuối chặng chia theo phạm vi đề (Chương trình / Luyện tập). */
export function buildStageExamTreeNodes(
  quizzes: readonly StandaloneQuizItem[],
  usedQuizLabels?: ReadonlyMap<string, string>,
): TreeSelectNode[] {
  const curriculumQuizzes = quizzes.filter(
    (q) => (q.scope ?? QuizScope.PRACTICE) === QuizScope.CURRICULUM,
  );
  const practiceQuizzes = quizzes.filter(
    (q) => (q.scope ?? QuizScope.PRACTICE) !== QuizScope.CURRICULUM,
  );

  const nodes: TreeSelectNode[] = [];
  if (curriculumQuizzes.length > 0) {
    nodes.push({
      id: 'scope:curriculum',
      label: 'Đề kiểm tra chương trình học',
      selectable: false,
      children: curriculumQuizzes.map((q) => toQuizTreeNode(q, usedQuizLabels)),
    });
  }
  if (practiceQuizzes.length > 0) {
    nodes.push({
      id: 'scope:practice',
      label: 'Đề luyện tập',
      selectable: false,
      children: practiceQuizzes.map((q) => toQuizTreeNode(q, usedQuizLabels)),
    });
  }
  return nodes;
}

export interface SingleTreePickerFieldProps {
  readonly label: string;
  readonly placeholder: string;
  readonly selectedId: string;
  readonly selectedLabel: string | null;
  readonly modalTitle: string;
  readonly modalSubtitle?: string;
  readonly searchPlaceholder?: string;
  readonly unitLabel?: string;
  readonly emptyText?: string;
  readonly helperText?: string;
  readonly ariaLabel?: string;
  readonly nodes: TreeSelectNode[];
  readonly onChange: (nextId: string) => void;
}

/** Trường chọn 1 mục dạng hộp bấm mở TreeSelectModal (thay cho select phẳng dài). */
export function SingleTreePickerField({
  label,
  placeholder,
  selectedId,
  selectedLabel,
  modalTitle,
  modalSubtitle,
  searchPlaceholder = 'Tìm nhanh...',
  unitLabel = 'mục',
  emptyText = 'Chưa có dữ liệu.',
  helperText,
  ariaLabel,
  nodes,
  onChange,
}: SingleTreePickerFieldProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div>
      <label className={FIELD_LABEL_CLASS}>{label}</label>
      <div
        role="button"
        tabIndex={0}
        aria-label={ariaLabel ?? label}
        onClick={() => setIsOpen(true)}
        onKeyDown={(e) => {
          if (ACTIVATE_KEYS.has(e.key)) {
            e.preventDefault();
            setIsOpen(true);
          }
        }}
        className="flex min-h-[40px] w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-left text-sm transition-colors hover:border-slate-400"
      >
        <span
          className={`min-w-0 flex-1 line-clamp-2 leading-snug ${
            selectedLabel ? 'font-medium text-slate-900' : 'text-slate-400'
          }`}
        >
          {selectedLabel ?? placeholder}
        </span>

        <span className="flex shrink-0 items-center gap-1">
          {selectedId && (
            <button
              type="button"
              aria-label="Xóa lựa chọn"
              title="Xóa lựa chọn"
              onClick={(e) => {
                e.stopPropagation();
                onChange('');
              }}
              className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
            >
              <X size={14} />
            </button>
          )}
          <ChevronRight size={15} className="text-slate-400" />
        </span>
      </div>

      {helperText && <p className="mt-1.5 text-xs text-slate-500">{helperText}</p>}

      <TreeSelectModal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        title={modalTitle}
        subtitle={modalSubtitle}
        nodes={nodes}
        selectedIds={selectedId ? [selectedId] : []}
        onChangeSelected={(ids) => onChange(ids[0] ?? '')}
        multiple={false}
        unitLabel={unitLabel}
        searchPlaceholder={searchPlaceholder}
        emptyText={emptyText}
      />
    </div>
  );
}
