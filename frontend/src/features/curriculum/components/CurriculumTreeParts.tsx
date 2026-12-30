'use client';

import React from 'react';
import {
  Archive,
  FilePlus,
  FolderPlus,
  Pencil,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { ContentStatus, CurriculumTreeFilter } from '@/constants/enums';
import { APP_ROUTES } from '@/constants/routes';
import { PendingRevisionBadge } from '@/features/revisions/PendingRevisionBadge';
import { CurriculumNodeType, type AnyCurriculumNode, type CurriculumLessonNode, type CurriculumTopicNode } from '@/types/models';
import { Icon } from '@/components/icons/Icon';
import { IconName } from '@/constants/enums';
import { useCurriculumTree, childTopicsOf, type CurriculumTreeFacade, type CurriculumTreeProps } from './useCurriculumTree';
import { CurriculumSidePanel } from './CurriculumSidePanel';
import { countRecursiveTopicStats } from '../utils/curriculum-metrics.util';

export const SELECTED_NODE_STYLE = 'bg-slate-900/6 text-slate-900 font-semibold ring-1 ring-slate-300';

export const IDLE_NODE_STYLE = 'hover:bg-slate-100/70 text-slate-700';

export const SELECTED_ICON_CLASS = 'text-slate-900';

export const MUTED_ICON_CLASS = 'text-slate-400';

export const FILTER_BTN_ACTIVE = 'bg-slate-900 text-white';

export const FILTER_BTN_INACTIVE = 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50';

export const CHEVRON_BTN_BASE = 'p-0.5 rounded hover:bg-slate-200 text-slate-500 transition-transform';

export const ACTION_BTN_CLASS = 'tree-node-action p-1 rounded hover:bg-slate-200 text-slate-500 hover:text-slate-900';

export const LESSON_COUNT_LABEL = ' bài';

export function CurriculumTreeHeader({
  facade,
  onAddTopic,
}: {
  facade: CurriculumTreeFacade;
  onAddTopic?: () => void;
}) {
  const { searchTerm, setSearchTerm, activeFilter, setActiveFilter, hasExpanded, expandAll, collapseAll, totalRootTopics, totalSubTopics, totalLessons } = facade;
  return (
    <div className="tree-header mb-3 border-b border-slate-200/80 pb-3">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-sm font-bold tracking-tight text-slate-900">
            Chủ đề
          </div>
          <div className="mt-0.5 text-xs text-slate-500 tabular-nums">
            {totalRootTopics} gốc · {totalSubTopics} nhánh · {totalLessons}{LESSON_COUNT_LABEL}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            className="whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 cursor-pointer"
            onClick={hasExpanded ? collapseAll : expandAll}
            title={hasExpanded ? 'Thu gọn tất cả' : 'Mở rộng tất cả'}
          >
            {hasExpanded ? 'Thu gọn' : 'Mở hết'}
          </button>
          {onAddTopic && (
            <button
              type="button"
              onClick={onAddTopic}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800 cursor-pointer"
              title="Tạo chủ đề mới"
            >
              <Icon name={IconName.PLUS} size={13} />
              <span>Thêm chủ đề</span>
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative min-w-[240px] flex-1 max-w-md">
          <input
            type="text"
            placeholder="Tìm theo chủ đề, bài học..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-8 pr-7 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none"
          />
          <div className="pointer-events-none absolute left-2.5 top-2.5 text-slate-400">
            <Icon name={IconName.SEARCH} size={14} />
          </div>
          {searchTerm ? (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              className="absolute right-2.5 top-2 text-xs text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              ✕
            </button>
          ) : null}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto text-xs">
          <button
            type="button"
            className={`rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer ${
              activeFilter === CurriculumTreeFilter.ALL
                ? FILTER_BTN_ACTIVE
                : FILTER_BTN_INACTIVE
            }`}
            onClick={() => setActiveFilter(CurriculumTreeFilter.ALL)}
          >
            Tất cả
          </button>
          <button
            type="button"
            className={`rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer ${
              activeFilter === CurriculumTreeFilter.ROOT_ONLY
                ? FILTER_BTN_ACTIVE
                : FILTER_BTN_INACTIVE
            }`}
            onClick={() => {
              setActiveFilter(CurriculumTreeFilter.ROOT_ONLY);
              collapseAll();
            }}
          >
            Chủ đề chính
          </button>
          <button
            type="button"
            className={`rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer ${
              activeFilter === CurriculumTreeFilter.HAS_LESSONS
                ? FILTER_BTN_ACTIVE
                : FILTER_BTN_INACTIVE
            }`}
            onClick={() => {
              setActiveFilter(CurriculumTreeFilter.HAS_LESSONS);
              expandAll();
            }}
          >
            Có bài học
          </button>
          <button
            type="button"
            className={`rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer whitespace-nowrap ${
              activeFilter === CurriculumTreeFilter.ARCHIVED
                ? FILTER_BTN_ACTIVE
                : FILTER_BTN_INACTIVE
            }`}
            onClick={() => {
              setActiveFilter(CurriculumTreeFilter.ARCHIVED);
              expandAll();
            }}
          >
            Đã lưu trữ
          </button>
        </div>
      </div>
    </div>
  );
}

type TreeSelectionProps = Pick<
  CurriculumTreeProps,
  | 'selectedNode'
  | 'onSelectNode'
  | 'onAddTopic'
  | 'onAddLesson'
  | 'onEditNode'
  | 'onDeleteNode'
  | 'onChangeTopicStatus'
  | 'topicArchiveBusy'
  | 'isReviewer'
  | 'pendingRevisions'
>;

const isNodeSelected = (selectedNode: AnyCurriculumNode | null, type: CurriculumNodeType, id: string) =>
  selectedNode?.type === type && selectedNode.id === id;

function TopicStatusBadge({ status }: { status?: ContentStatus }) {
  if (status === ContentStatus.ARCHIVED) {
    return (
      <span className="shrink-0 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
        Lưu trữ
      </span>
    );
  }
  if (status === ContentStatus.DRAFT) {
    return (
      <span className="shrink-0 rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
        Nháp
      </span>
    );
  }
  return null;
}

function TopicRowActions({
  topic,
  isReviewer,
  topicArchiveBusy,
  onAddTopic,
  onAddLesson,
  onEditNode,
  onDeleteNode,
  onChangeTopicStatus,
}: {
  topic: CurriculumTopicNode;
} & Pick<
  TreeSelectionProps,
  'isReviewer' | 'topicArchiveBusy' | 'onAddTopic' | 'onAddLesson' | 'onEditNode' | 'onDeleteNode' | 'onChangeTopicStatus'
>) {
  const isArchived = topic.status === ContentStatus.ARCHIVED;
  const canDelete = Boolean(isReviewer && onDeleteNode && topic.status !== ContentStatus.PUBLISHED);
  return (
    <div
      className="flex shrink-0 items-center gap-1 opacity-80 transition-opacity group-hover:opacity-100"
      onClick={(e) => e.stopPropagation()}
    >
      {isReviewer && (
        <button
          type="button"
          title="Thêm chủ đề con"
          aria-label={`Thêm chủ đề con vào ${topic.name}`}
          className={`${ACTION_BTN_CLASS} cursor-pointer`}
          onClick={() => onAddTopic(topic.id)}
        >
          <FolderPlus size={14} />
        </button>
      )}
      <button
        type="button"
        title="Thêm bài học vào chủ đề này"
        aria-label={`Thêm bài học vào ${topic.name}`}
        className={`${ACTION_BTN_CLASS} cursor-pointer`}
        onClick={() => onAddLesson(topic.id)}
      >
        <FilePlus size={14} />
      </button>
      {isReviewer && onEditNode && (
        <button
          type="button"
          title="Sửa chủ đề"
          aria-label={`Sửa chủ đề ${topic.name}`}
          className={`${ACTION_BTN_CLASS} cursor-pointer`}
          onClick={() => onEditNode(topic)}
        >
          <Pencil size={13} />
        </button>
      )}
      {isReviewer && onChangeTopicStatus && (
        <button
          type="button"
          disabled={topicArchiveBusy}
          title={isArchived ? 'Khôi phục về bản nháp' : 'Lưu trữ chủ đề'}
          aria-label={isArchived ? `Khôi phục ${topic.name}` : `Lưu trữ ${topic.name}`}
          className={`${ACTION_BTN_CLASS} cursor-pointer disabled:opacity-40`}
          onClick={() =>
            onChangeTopicStatus(
              topic,
              isArchived ? ContentStatus.DRAFT : ContentStatus.ARCHIVED,
            )
          }
        >
          {isArchived ? <RotateCcw size={13} /> : <Archive size={13} />}
        </button>
      )}
      {canDelete && (
        <button
          type="button"
          title="Xóa chủ đề"
          aria-label={`Xóa chủ đề ${topic.name}`}
          className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
          onClick={() => onDeleteNode?.(topic)}
        >
          <Trash2 size={13} />
        </button>
      )}
    </div>
  );
}

function LessonTreeRow({
  lesson,
  selectedNode,
  onSelectNode,
  onEditNode,
}: { lesson: CurriculumLessonNode } & Pick<TreeSelectionProps, 'selectedNode' | 'onSelectNode' | 'onEditNode'>) {
  const selected = isNodeSelected(selectedNode, CurriculumNodeType.LESSON, lesson.id);
  const label = lesson.name || lesson.title;
  return (
    <div
      className={`tree-node group flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 transition-colors ${selected ? SELECTED_NODE_STYLE : IDLE_NODE_STYLE}`}
      onClick={() => (onEditNode ? onEditNode(lesson) : onSelectNode(lesson))}
    >
      <div className="flex min-w-0 flex-1 items-center gap-2 pl-1">
        <Icon name={IconName.BOOK} size={13} className={selected ? SELECTED_ICON_CLASS : MUTED_ICON_CLASS} />
        <span className="truncate text-[13px]" title={label}>{label}</span>
        <TopicStatusBadge status={lesson.status} />
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {lesson.hasQuiz ? (
          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
            Quiz
          </span>
        ) : null}
        {onEditNode ? (
          <Pencil size={12} className="text-slate-300 transition-colors group-hover:text-slate-600" />
        ) : null}
      </div>
    </div>
  );
}

function TopicTreeBranch({ topic, depth, facade, ...selection }: { topic: CurriculumTopicNode; depth: number; facade: CurriculumTreeFacade } & TreeSelectionProps) {
  const { selectedNode, onSelectNode, isReviewer = true, pendingRevisions } = selection;
  const children = childTopicsOf(topic);
  const lessons = topic.lessons || [];
  const hasChildren = children.length > 0 || lessons.length > 0;
  const isExpanded = !!facade.expanded[topic.id];
  const selected = isNodeSelected(selectedNode, CurriculumNodeType.TOPIC, topic.id);
  const isRoot = depth === 0;
  const stats = countRecursiveTopicStats(topic);
  const countLabel =
    stats.totalLessons > 0
      ? `${stats.totalLessons}${LESSON_COUNT_LABEL}`
      : children.length > 0
        ? `${children.length} nhánh`
        : `0${LESSON_COUNT_LABEL}`;

  return (
    <div className="topic-branch">
      <div
        className={`tree-node group flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 transition-colors ${selected ? SELECTED_NODE_STYLE : IDLE_NODE_STYLE}`}
        onClick={(e) => {
          onSelectNode(topic);
          if (hasChildren) facade.toggleNode(topic.id, e);
        }}
      >
        <div className="flex min-w-0 flex-1 items-center gap-2">
          {hasChildren ? (
            <button type="button" className={`${CHEVRON_BTN_BASE} ${isExpanded ? 'rotate-90' : ''}`} onClick={(e) => facade.toggleNode(topic.id, e)}>
              <Icon name={IconName.CHEVRON} size={12} />
            </button>
          ) : (
            <span className="inline-block w-4" />
          )}
          <Icon name={IconName.FOLDER} size={isRoot ? 16 : 14} className={selected ? SELECTED_ICON_CLASS : MUTED_ICON_CLASS} />
          <span className={`${isRoot ? 'text-sm font-semibold' : 'text-[13px] font-medium'} truncate`} title={topic.name}>{topic.name}</span>
          <TopicStatusBadge status={topic.status} />
          <PendingRevisionBadge
            revision={pendingRevisions?.get(topic.id)}
            editHref={APP_ROUTES.TOPICS.DETAIL(topic.id)}
          />
        </div>
        <div className="ml-2 flex shrink-0 items-center gap-2.5">
          <span className="text-xs tabular-nums text-slate-400">{countLabel}</span>
          <TopicRowActions
            topic={topic}
            isReviewer={isReviewer}
            topicArchiveBusy={selection.topicArchiveBusy}
            onAddTopic={selection.onAddTopic}
            onAddLesson={selection.onAddLesson}
            onEditNode={selection.onEditNode}
            onDeleteNode={selection.onDeleteNode}
            onChangeTopicStatus={selection.onChangeTopicStatus}
          />
        </div>
      </div>

      {isExpanded && hasChildren ? (
        <div className="my-1 ml-4 space-y-0.5 border-l border-slate-200 pl-3">
          {children.map((child) => (
            <TopicTreeBranch key={child.id} topic={child} depth={depth + 1} facade={facade} {...selection} />
          ))}
          {lessons.map((lesson) => (
            <LessonTreeRow
              key={lesson.id}
              lesson={lesson}
              selectedNode={selectedNode}
              onSelectNode={onSelectNode}
              onEditNode={selection.onEditNode}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function CurriculumTreeContent({ facade, ...selection }: { facade: CurriculumTreeFacade } & TreeSelectionProps) {
  return (
    <div className="tree-content custom-scrollbar flex-1 space-y-1 overflow-y-auto pr-1">
      {facade.filteredData.length === 0 ? (
        <div className="p-4 text-center text-xs text-slate-500">Không tìm thấy chủ đề nào phù hợp.</div>
      ) : (
        facade.filteredData.map((rootTopic) => (
          <TopicTreeBranch key={rootTopic.id} topic={rootTopic} depth={0} facade={facade} {...selection} />
        ))
      )}
    </div>
  );
}

// === Merged from CurriculumTree.tsx & CurriculumTreePreviewModal.tsx ===
export function CurriculumTree({
  data,
  selectedNode,
  onSelectNode,
  onAddTopic,
  onAddLesson,
  onEditNode,
  onDeleteNode,
  onChangeTopicStatus,
  topicArchiveBusy,
  isReviewer = true,
  pendingRevisions,
  framed = true,
}: CurriculumTreeProps & { framed?: boolean }) {
  const facade = useCurriculumTree({ data });
  const containerClass = framed
    ? 'curriculum-tree-card flex h-full flex-col rounded-lg border border-slate-200 bg-white p-4'
    : 'curriculum-tree-card flex h-full flex-col p-4 sm:p-5';

  return (
    <div className={containerClass}>
      <CurriculumTreeHeader facade={facade} onAddTopic={isReviewer ? () => onAddTopic() : undefined} />
      <CurriculumTreeContent
        facade={facade}
        selectedNode={selectedNode}
        onSelectNode={onSelectNode}
        onAddTopic={onAddTopic}
        onAddLesson={onAddLesson}
        onEditNode={onEditNode}
        onDeleteNode={onDeleteNode}
        onChangeTopicStatus={onChangeTopicStatus}
        topicArchiveBusy={topicArchiveBusy}
        isReviewer={isReviewer}
        pendingRevisions={pendingRevisions}
      />
    </div>
  );
}

export type { CurriculumTreeProps } from './useCurriculumTree';

export interface CurriculumTreePreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  highlightTopicId?: string;
  highlightLessonId?: string;
}

export function CurriculumTreePreviewModal({
  isOpen,
  onClose,
  title = 'Vị trí trong Cây tri thức',
  subtitle = 'Nhánh lộ trình của chủ đề / bài học này',
  highlightTopicId,
  highlightLessonId,
}: CurriculumTreePreviewModalProps) {
  return (
    <CurriculumSidePanel
      isOpen={isOpen}
      onClose={onClose}
      variant="modal"
      title={title}
      subtitle={subtitle}
      highlightTopicId={highlightTopicId}
      highlightLessonId={highlightLessonId}
    />
  );
}
