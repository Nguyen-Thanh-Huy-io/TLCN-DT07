'use client';

import React, { useMemo, useState } from 'react';
import { FolderTree, X } from 'lucide-react';
import { ALL_FILTER_VALUE } from '@/constants/enums';
import type { TopicItem } from '@/types/models';
import {
  TreeSelectModal,
  buildTopicTreeNodes,
} from '@/components/common/TreeSelectModal';

export interface TopicTreeFilterButtonProps {
  readonly topics: TopicItem[];
  readonly selectedTopicId: string;
  readonly onSelectTopic: (topicId: string) => void;
}

const ACTIVE_BTN_CLASS =
  'border-emerald-700 bg-emerald-50 text-emerald-900 font-semibold';
const IDLE_BTN_CLASS =
  'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 font-medium';

/** Nút mở modal lọc Chủ đề dạng cây phân cấp (tái sử dụng TreeSelectModal chuẩn CMS). */
export function TopicTreeFilterButton({
  topics,
  selectedTopicId,
  onSelectTopic,
}: TopicTreeFilterButtonProps) {
  const [isOpen, setIsOpen] = useState(false);

  const nodes = useMemo(() => buildTopicTreeNodes(topics), [topics]);
  const isFiltered = selectedTopicId !== ALL_FILTER_VALUE;
  const selectedName = useMemo(
    () =>
      isFiltered
        ? topics.find((t) => t.id === selectedTopicId)?.name ?? 'Chủ đề đã chọn'
        : null,
    [isFiltered, selectedTopicId, topics],
  );

  return (
    <div className="inline-flex items-center">
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        title={selectedName ? `Chủ đề: ${selectedName}` : 'Chọn chủ đề để lọc'}
        className={`inline-flex h-9 max-w-[220px] items-center gap-1.5 rounded-xl border px-3 text-xs transition-colors cursor-pointer ${
          isFiltered ? ACTIVE_BTN_CLASS : IDLE_BTN_CLASS
        }`}
      >
        <FolderTree size={14} className="shrink-0 opacity-80" />
        <span className="truncate">{selectedName ?? 'Tất cả chủ đề'}</span>
      </button>

      {isFiltered && (
        <button
          type="button"
          onClick={() => onSelectTopic(ALL_FILTER_VALUE)}
          aria-label="Bỏ lọc chủ đề"
          title="Bỏ lọc chủ đề"
          className="ml-1 inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
        >
          <X size={13} />
        </button>
      )}

      <TreeSelectModal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        title="Lọc theo Chủ đề"
        subtitle="Chọn một thời kỳ hoặc chủ đề con để lọc"
        nodes={nodes}
        selectedIds={isFiltered ? [selectedTopicId] : []}
        onChangeSelected={(ids) => onSelectTopic(ids[0] ?? ALL_FILTER_VALUE)}
        multiple={false}
        unitLabel="chủ đề"
        searchPlaceholder="Tìm nhanh chủ đề..."
        emptyText="Chưa có dữ liệu chủ đề."
      />
    </div>
  );
}
