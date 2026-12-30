'use client';

import React from 'react';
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
    <div className="tree-header mb-2.5 border-b border-slate-200/80 pb-2.5">
      <div className="mb-2.5 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-xs font-bold tracking-tight text-slate-900 whitespace-nowrap">
            Sơ đồ cây học tập
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
            {totalRootTopics} gốc · {totalSubTopics} nhánh · {totalLessons}{LESSON_COUNT_LABEL}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            className="whitespace-nowrap rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 cursor-pointer"
            onClick={hasExpanded ? collapseAll : expandAll}
            title={hasExpanded ? 'Thu gọn tất cả' : 'Mở rộng tất cả'}
          >
            {hasExpanded ? 'Thu gọn' : 'Mở hết'}
          </button>
          {onAddTopic && (
            <button
              type="button"
              onClick={onAddTopic}
              className="inline-flex items-center gap-1 whitespace-nowrap rounded-md bg-slate-900 px-2 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-slate-800 cursor-pointer"
              title="Tạo chủ đề mới"
            >
              <Icon name={IconName.PLUS} size={11} />
              <span>Chủ đề</span>
            </button>
          )}
        </div>
      </div>

      {/* Search Input */}
      <div className="relative mb-2">
        <input
          type="text"
          placeholder="Tìm theo chủ đề, bài học..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-7 pr-6 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none"
        />
        <div className="pointer-events-none absolute left-2.5 top-2 text-slate-400">
          <Icon name={IconName.SEARCH} size={12} />
        </div>
        {searchTerm ? (
          <button
            type="button"
            onClick={() => setSearchTerm('')}
            className="absolute right-2 top-1.5 text-xs text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            ✕
          </button>
        ) : null}
      </div>

      {/* Quick Filter Pills */}
      <div className="flex items-center gap-1 overflow-x-auto text-[11px]">
        <button
          type="button"
          className={`rounded-md px-2 py-0.5 font-medium transition-colors cursor-pointer ${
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
          className={`rounded-md px-2 py-0.5 font-medium transition-colors cursor-pointer ${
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
          className={`rounded-md px-2 py-0.5 font-medium transition-colors cursor-pointer ${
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
          className={`rounded-md px-2 py-0.5 font-medium transition-colors cursor-pointer whitespace-nowrap ${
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
  );
}

type TreeSelectionProps = Pick<
  CurriculumTreeProps,
  'selectedNode' | 'onSelectNode' | 'onAddTopic' | 'onAddLesson' | 'isReviewer' | 'pendingRevisions'
>;

/** Từ cấp 3 (chuyên đề) trở xuống, nút "+" thêm bài học thay vì thêm chủ đề con. */
const ADD_LESSON_FROM_DEPTH = 2;

const isNodeSelected = (selectedNode: AnyCurriculumNode | null, type: CurriculumNodeType, id: string) =>
  selectedNode?.type === type && selectedNode.id === id;

function LessonTreeRow({ lesson, selectedNode, onSelectNode }: { lesson: CurriculumLessonNode } & Pick<TreeSelectionProps, 'selectedNode' | 'onSelectNode'>) {
  const selected = isNodeSelected(selectedNode, CurriculumNodeType.LESSON, lesson.id);
  const label = lesson.name || lesson.title;
  return (
    <div
      className={`tree-node group flex cursor-pointer items-center justify-between rounded-md p-1 px-1.5 transition-colors ${selected ? SELECTED_NODE_STYLE : IDLE_NODE_STYLE}`}
      onClick={() => onSelectNode(lesson)}
    >
      <div className="flex min-w-0 flex-1 items-center gap-1.5 pl-1">
        <Icon name={IconName.BOOK} size={11} className={selected ? SELECTED_ICON_CLASS : MUTED_ICON_CLASS} />
        <span className="truncate text-[11px]" title={label}>{label}</span>
      </div>
      {lesson.hasQuiz ? <span className="ml-1 text-[10px] text-slate-400">Quiz</span> : null}
    </div>
  );
}

function TopicTreeBranch({ topic, depth, facade, ...selection }: { topic: CurriculumTopicNode; depth: number; facade: CurriculumTreeFacade } & TreeSelectionProps) {
  const { selectedNode, onSelectNode, onAddTopic, onAddLesson, isReviewer = true, pendingRevisions } = selection;
  const children = childTopicsOf(topic);
  const lessons = topic.lessons || [];
  const hasChildren = children.length > 0 || lessons.length > 0;
  const isExpanded = !!facade.expanded[topic.id];
  const selected = isNodeSelected(selectedNode, CurriculumNodeType.TOPIC, topic.id);
  const isRoot = depth === 0;
  const addsLesson = depth >= ADD_LESSON_FROM_DEPTH;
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
        className={`tree-node group flex cursor-pointer items-center justify-between rounded-md p-1.5 px-2 transition-colors ${selected ? SELECTED_NODE_STYLE : IDLE_NODE_STYLE}`}
        onClick={() => onSelectNode(topic)}
      >
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          {hasChildren ? (
            <button type="button" className={`${CHEVRON_BTN_BASE} ${isExpanded ? 'rotate-90' : ''}`} onClick={(e) => facade.toggleNode(topic.id, e)}>
              <Icon name={IconName.CHEVRON} size={11} />
            </button>
          ) : (
            <span className="inline-block w-3.5" />
          )}
          <Icon name={IconName.FOLDER} size={isRoot ? 14 : 12} className={selected ? SELECTED_ICON_CLASS : MUTED_ICON_CLASS} />
          <span className={`${isRoot ? 'text-xs' : 'text-[11.5px]'} truncate font-medium`} title={topic.name}>{topic.name}</span>
          {topic.status === ContentStatus.ARCHIVED && (
            <span className="shrink-0 rounded bg-amber-100 px-1.5 py-0.5 text-[9px] font-semibold text-amber-800">
              Lưu trữ
            </span>
          )}
          {topic.status === ContentStatus.DRAFT && (
            <span className="shrink-0 rounded bg-slate-200 px-1.5 py-0.5 text-[9px] font-semibold text-slate-600">
              Nháp
            </span>
          )}
          <PendingRevisionBadge
            revision={pendingRevisions?.get(topic.id)}
            editHref={APP_ROUTES.TOPICS.DETAIL(topic.id)}
          />
        </div>
        <div className="ml-2 flex items-center gap-1.5 shrink-0">
          <span className="text-[11px] tabular-nums text-slate-400">{countLabel}</span>
          {(isReviewer || addsLesson) && (
            <button
              type="button"
              title={addsLesson ? 'Thêm bài học vào chủ đề này' : 'Thêm chủ đề trực thuộc chủ đề này'}
              className={ACTION_BTN_CLASS}
              onClick={(e) => {
                e.stopPropagation();
                if (addsLesson) onAddLesson(topic.id);
                else onAddTopic(topic.id);
              }}
            >
              <Icon name={IconName.PLUS} size={11} />
            </button>
          )}
        </div>
      </div>

      {isExpanded && hasChildren ? (
        <div className="my-0.5 ml-3 space-y-0.5 border-l border-slate-200 pl-2.5">
          {children.map((child) => (
            <TopicTreeBranch key={child.id} topic={child} depth={depth + 1} facade={facade} {...selection} />
          ))}
          {lessons.map((lesson) => (
            <LessonTreeRow key={lesson.id} lesson={lesson} selectedNode={selectedNode} onSelectNode={onSelectNode} />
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
  isReviewer = true,
  pendingRevisions,
  framed = true,
}: CurriculumTreeProps & { framed?: boolean }) {
  const facade = useCurriculumTree({ data });
  const containerClass = framed
    ? 'curriculum-tree-card flex h-full flex-col rounded-lg border border-slate-200 bg-white p-3'
    : 'curriculum-tree-card flex h-full flex-col p-3.5';

  return (
    <div className={containerClass}>
      <CurriculumTreeHeader facade={facade} onAddTopic={isReviewer ? () => onAddTopic() : undefined} />
      <CurriculumTreeContent
        facade={facade}
        selectedNode={selectedNode}
        onSelectNode={onSelectNode}
        onAddTopic={onAddTopic}
        onAddLesson={onAddLesson}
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
