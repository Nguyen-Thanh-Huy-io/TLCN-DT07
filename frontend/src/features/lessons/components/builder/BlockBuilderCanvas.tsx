'use client';

import React, { useState } from 'react';
import { sanitizeRichHtml } from '@/utils/common';
import {
  CalloutBlockData,
  CharacterBlockData,
  ComparisonTableBlockData,
  FaqBlockData,
  HeadingBlockData,
  ImageBlockData,
  LessonBlockItem,
  MapBlockData,
  QuizBlockData,
  QuoteBlockData,
  RowSectionBlockData,
  TextBlockData,
  TimelineBlockData,
  VideoBlockData,
} from '../../types/block-builder.types';
import { LessonBlockType } from '../../types/editor.types';
import { LESSON_BLOCK_DRAG_MIME } from '../../constants/lesson.constants';
import { LessonBlockRegistry } from '../../plugins/block-plugin.registry';
import { BlockWidthStrategy } from '../../strategies/row-layout.strategy';
import { BlockCardWrapper, AddBlockDivider } from './BlockCardWrapper';
import {
  CalloutBlockItemEditor,
  ComparisonTableBlockItemEditor,
  MapBlockItemEditor,
  QuizBlockEditor,
  QuoteBlockItemEditor,
  TextBlockEditor,
} from './BasicBlockItemEditors';
import {
  RowSectionBlockEditor,
  TimelineBlockItemEditor,
} from './StructuredBlockEditors';
import { FaqBlockItemEditor } from './FaqBlockItemEditor';
import {
  CharacterBlockItemEditor,
  ImageBlockItemEditor,
} from './RichBlockItemEditors';
import { VideoBlockItemEditor } from './VideoBlockItemEditor';

type SharedBlockRenderer = (
  block: LessonBlockItem,
  onChange: (updates: Partial<LessonBlockItem>) => void
) => React.ReactNode;

const HEADING_LEVEL_CLASSES: Record<number, string> = {
  1: 'text-2xl font-serif font-bold text-stone-900',
  2: 'text-xl font-serif font-bold text-stone-900',
  3: 'text-base font-serif font-bold text-stone-800',
};

const SHARED_BLOCK_RENDERERS: Partial<Record<LessonBlockType, SharedBlockRenderer>> = {
  [LessonBlockType.TEXT]: (block, onChange) => (
    <TextBlockEditor
      content={(block as TextBlockData).content}
      onChange={(val) => onChange({ content: val })}
    />
  ),
  [LessonBlockType.HEADING]: (block, onChange) => {
    const heading = block as HeadingBlockData;
    const sizeClass = HEADING_LEVEL_CLASSES[heading.level] || HEADING_LEVEL_CLASSES[2];
    return (
      <input
        type="text"
        value={heading.text || ''}
        onChange={(e) => onChange({ text: e.target.value })}
        placeholder="Nhập tiêu đề phân mục..."
        className={`w-full bg-transparent border-0 focus:outline-none ${sizeClass}`}
      />
    );
  },
  [LessonBlockType.DIVIDER]: () => (
    <div className="py-2">
      <hr className="border-t border-stone-200" />
    </div>
  ),
  [LessonBlockType.CHARACTER]: (block, onChange) => (
    <CharacterBlockItemEditor data={block as CharacterBlockData} onChange={onChange} />
  ),
  [LessonBlockType.IMAGE]: (block, onChange) => (
    <ImageBlockItemEditor data={block as ImageBlockData} onChange={onChange} />
  ),
  [LessonBlockType.VIDEO]: (block, onChange) => (
    <VideoBlockItemEditor data={block as VideoBlockData} onChange={onChange} />
  ),
  [LessonBlockType.MAP]: (block, onChange) => (
    <MapBlockItemEditor data={block as MapBlockData} onChange={onChange} />
  ),
  [LessonBlockType.COMPARISON_TABLE]: (block, onChange) => (
    <ComparisonTableBlockItemEditor data={block as ComparisonTableBlockData} onChange={onChange} />
  ),
  [LessonBlockType.FAQ]: (block, onChange) => (
    <FaqBlockItemEditor data={block as FaqBlockData} onChange={onChange} />
  ),
  [LessonBlockType.CALLOUT]: (block, onChange) => (
    <CalloutBlockItemEditor data={block as CalloutBlockData} onChange={onChange} />
  ),
  [LessonBlockType.QUOTE]: (block, onChange) => (
    <QuoteBlockItemEditor data={block as QuoteBlockData} onChange={onChange} />
  ),
};

interface BlockBuilderCanvasProps {
  blocks: LessonBlockItem[];
  activeBlockId: string | null;
  onSelectBlock: (id: string) => void;
  onAddBlock: (type: LessonBlockType, atIndex: number) => void;
  onUpdateBlock: (id: string, updates: Partial<LessonBlockItem>) => void;
  onRemoveBlock: (id: string) => void;
  onMoveBlock: (fromIndex: number, toIndex: number) => void;
  onMoveByDirection: (id: string, direction: 'UP' | 'DOWN') => void;

  // Hỗ trợ Hàng nhiều cột (Row & Column Callbacks)
  onUpdateRowRatio?: (rowId: string, widths: number[]) => void;
  onChangeRowColumnCount?: (rowId: string, count: number) => void;
  onAddBlockToColumn?: (rowId: string, columnId: string, type: LessonBlockType, atIndex?: number) => void;
  onUpdateBlockInColumn?: (rowId: string, columnId: string, blockId: string, updates: Partial<LessonBlockItem>) => void;
  onRemoveBlockFromColumn?: (rowId: string, columnId: string, blockId: string) => void;
  /** Chủ đề của bài học — khối Ôn tập dùng để lọc câu khi lấy từ Ngân hàng. */
  quizTopicId?: string;
  /** Giới hạn tập loại khối hiển thị trong nút "+ Chèn khối" (ví dụ Blog chỉ dùng khối cơ bản). */
  allowedBlockTypes?: LessonBlockType[];
}

export function BlockBuilderCanvas({
  blocks,
  activeBlockId,
  onSelectBlock,
  onAddBlock,
  onUpdateBlock,
  onRemoveBlock,
  onMoveBlock,
  onMoveByDirection,
  onAddBlockToColumn,
  onUpdateBlockInColumn,
  onRemoveBlockFromColumn,
  quizTopicId,
  allowedBlockTypes,
}: BlockBuilderCanvasProps) {
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);

  const handleDividerAddOrDrop = (type: LessonBlockType, atIndex: number) => {
    if (draggedIndex !== null) {
      const targetIndex = draggedIndex < atIndex ? atIndex - 1 : atIndex;
      onMoveBlock(draggedIndex, targetIndex);
      setDraggedIndex(null);
      return;
    }
    onAddBlock(type, atIndex);
  };

  const renderBlockContent = (block: LessonBlockItem) => {
    if (block.type === LessonBlockType.VIDEO) {
      return (
        <VideoBlockItemEditor
          data={block as VideoBlockData}
          onChange={(updates) => onUpdateBlock(block.id, updates)}
          topicId={quizTopicId}
        />
      );
    }
    const sharedRenderer = SHARED_BLOCK_RENDERERS[block.type];
    if (sharedRenderer) {
      return sharedRenderer(block, (updates) => onUpdateBlock(block.id, updates));
    }

    switch (block.type) {
      case LessonBlockType.QUIZ:
        return (
          <QuizBlockEditor
            data={block as QuizBlockData}
            onChange={(updates) => onUpdateBlock(block.id, updates)}
            topicId={quizTopicId}
          />
        );
      case LessonBlockType.TIMELINE:
        return (
          <TimelineBlockItemEditor
            data={block as TimelineBlockData}
            onChange={(updates) => onUpdateBlock(block.id, updates)}
          />
        );
      case LessonBlockType.SECTION_ROW:
        return (
          <RowSectionBlockEditor
            data={block as RowSectionBlockData}
            activeBlockId={activeBlockId}
            onSelectBlock={onSelectBlock}
            onAddBlockToColumn={(colId, type) => onAddBlockToColumn?.(block.id, colId, type)}
            onUpdateBlockInColumn={(colId, childId, updates) =>
              onUpdateBlockInColumn?.(block.id, colId, childId, updates)
            }
            onRemoveBlockFromColumn={(colId, childId) =>
              onRemoveBlockFromColumn?.(block.id, colId, childId)
            }
            renderChildBlock={(child, onChildChange) => {
              if (child.type === LessonBlockType.VIDEO) {
                return (
                  <VideoBlockItemEditor
                    data={child as VideoBlockData}
                    onChange={onChildChange}
                    topicId={quizTopicId}
                  />
                );
              }
              const childRenderer = SHARED_BLOCK_RENDERERS[child.type];
              if (childRenderer) return childRenderer(child, onChildChange);
              const previewHtml = LessonBlockRegistry.blockToHtml(child);
              return (
                <div
                  className="tiptap-content-box !p-0 text-sm text-slate-800"
                  dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(previewHtml) }}
                />
              );
            }}
          />
        );
      default:
        return (
          <div className="p-3 bg-stone-50 rounded-lg text-xs text-stone-500 italic">
            Khối nội dung {block.type}
          </div>
        );
    }
  };

  interface VisualRowItem {
    block: LessonBlockItem;
    globalIndex: number;
  }

  const visualRows: VisualRowItem[][] = [];
  let currentRow: VisualRowItem[] = [];
  let currentRowWidth = 0;

  blocks.forEach((block, idx) => {
    const fraction = BlockWidthStrategy.getWidthFraction(block.width);
    if (currentRow.length > 0 && currentRowWidth + fraction > 1.001) {
      visualRows.push(currentRow);
      currentRow = [];
      currentRowWidth = 0;
    }
    currentRow.push({ block, globalIndex: idx });
    currentRowWidth += fraction;
    if (fraction >= 1.0) {
      visualRows.push(currentRow);
      currentRow = [];
      currentRowWidth = 0;
    }
  });
  if (currentRow.length > 0) {
    visualRows.push(currentRow);
  }

  const handleCanvasDrop = (e: React.DragEvent) => {
    const blockType = e.dataTransfer.getData(LESSON_BLOCK_DRAG_MIME) as LessonBlockType;
    if (!blockType) return;
    e.preventDefault();
    onAddBlock(blockType, blocks.length);
  };

  return (
    <div
      data-testid="block-builder-canvas"
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes(LESSON_BLOCK_DRAG_MIME)) {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'copy';
        }
      }}
      onDrop={handleCanvasDrop}
      className="w-full min-h-[360px] space-y-2"
    >
      <AddBlockDivider
        insertIndex={0}
        allowedBlockTypes={allowedBlockTypes}
        onAddBlock={(type, atIndex) => handleDividerAddOrDrop(type, atIndex)}
      />

      {visualRows.map((row, rIdx) => {
        const lastBlockInRow = row[row.length - 1];
        const nextInsertIndex = lastBlockInRow.globalIndex + 1;

        return (
          <React.Fragment key={`row-${rIdx}`}>
            <div className="w-full flex flex-wrap gap-4 items-stretch">
              {row.map(({ block, globalIndex }) => (
                <BlockCardWrapper
                  key={block.id}
                  block={block}
                  index={globalIndex}
                  totalBlocks={blocks.length}
                  isSelected={activeBlockId === block.id}
                  onSelect={() => onSelectBlock(block.id)}
                  onMoveUp={() => onMoveByDirection(block.id, 'UP')}
                  onMoveDown={() => onMoveByDirection(block.id, 'DOWN')}
                  onDelete={() => onRemoveBlock(block.id)}
                  onUpdateWidth={(w) => onUpdateBlock(block.id, { width: w })}
                  onDragStart={(e) => {
                    setDraggedIndex(globalIndex);
                    e.dataTransfer.setData('application/x-block-index', String(globalIndex));
                    e.dataTransfer.effectAllowed = 'move';
                  }}
                >
                  {renderBlockContent(block)}
                </BlockCardWrapper>
              ))}
            </div>

            <AddBlockDivider
              insertIndex={nextInsertIndex}
              allowedBlockTypes={allowedBlockTypes}
              onAddBlock={(type, atIndex) => handleDividerAddOrDrop(type, atIndex)}
            />
          </React.Fragment>
        );
      })}
    </div>
  );
}
