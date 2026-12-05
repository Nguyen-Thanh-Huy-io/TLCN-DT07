'use client';

import React, { useCallback, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  GripVertical,
  Plus,
} from 'lucide-react';
import { KeyboardKey } from '@/constants/enums';
import {
  MindmapDropPosition,
  collectDescendantIds,
  serializeMindmapOutlineMarkdown,
  type MindmapNodeMoveTarget,
  type MindmapTreeModel,
} from '../utils/mindmap-tree.util';

const OUTLINE_DROP_THRESHOLDS = {
  BEFORE_RATIO: 0.28,
  AFTER_RATIO: 0.72,
} as const;

const DRAG_MIME_TYPE = 'application/x-hisgo-mindmap-node';

interface OutlineDropHover {
  readonly targetNodeId: string;
  readonly position: MindmapDropPosition;
}

/** Phân loại vùng thả (`BEFORE` / `INSIDE` / `AFTER`) theo vị trí con trỏ dọc trên dòng Outline. */
export function resolveOutlineDropPosition(
  clientY: number,
  rect: Pick<DOMRect, 'top' | 'height'>,
  isRoot: boolean,
): MindmapDropPosition {
  if (isRoot) return MindmapDropPosition.INSIDE;
  const relY = (clientY - rect.top) / Math.max(1, rect.height);
  if (relY < OUTLINE_DROP_THRESHOLDS.BEFORE_RATIO) return MindmapDropPosition.BEFORE;
  if (relY > OUTLINE_DROP_THRESHOLDS.AFTER_RATIO) return MindmapDropPosition.AFTER;
  return MindmapDropPosition.INSIDE;
}

function DropEdgeIndicator({ position }: { position: MindmapDropPosition.BEFORE | MindmapDropPosition.AFTER }) {
  const posCls = position === MindmapDropPosition.BEFORE ? '-top-[1px]' : '-bottom-[1px]';
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute right-1 left-2 z-20 flex items-center ${posCls}`}
    >
      <span className="size-2 shrink-0 rounded-full bg-[#38BDF8]" />
      <span className="h-[2px] flex-1 rounded-full bg-[#38BDF8]" />
    </div>
  );
}

interface OutlineTreeItemProps {
  nodeId: string;
  depth: number;
  isLastChild: boolean;
  tree: MindmapTreeModel;
  selectedNodeId: string | null;
  draggedId: string | null;
  blockedDropIds: ReadonlySet<string>;
  dropHover: OutlineDropHover | null;
  editingId: string | null;
  editingDraft: string;
  onSelect: (id: string) => void;
  onToggleCollapse: (id: string) => void;
  onAddChild: (id: string) => void;
  onStartRename: (id: string, currentTitle: string) => void;
  onChangeDraft: (val: string) => void;
  onCommitRename: () => void;
  onCancelRename: () => void;
  onDragStartNode: (id: string) => void;
  onDragHoverNode: (hover: OutlineDropHover | null) => void;
  onDropOnNode: (target: MindmapNodeMoveTarget) => void;
  onDragEndNode: () => void;
}

function OutlineTreeItem({
  nodeId,
  depth,
  isLastChild,
  tree,
  selectedNodeId,
  draggedId,
  blockedDropIds,
  dropHover,
  editingId,
  editingDraft,
  onSelect,
  onToggleCollapse,
  onAddChild,
  onStartRename,
  onChangeDraft,
  onCommitRename,
  onCancelRename,
  onDragStartNode,
  onDragHoverNode,
  onDropOnNode,
  onDragEndNode,
}: OutlineTreeItemProps) {
  const node = tree.nodeMap.get(nodeId);
  if (!node) return null;

  const isRoot = depth === 0;
  const children = tree.childrenMap.get(nodeId) ?? [];
  const hasChildren = children.length > 0;
  const isCollapsed = Boolean(node.collapsed);
  const isSelected = selectedNodeId === nodeId;
  const isDragged = draggedId === nodeId;
  const isEditing = editingId === nodeId;
  const isHoverTarget = dropHover?.targetNodeId === nodeId;
  const hoverPosition = isHoverTarget ? dropHover.position : null;
  const canDropHere = Boolean(draggedId && !blockedDropIds.has(nodeId));

  const handleDragStart = (e: React.DragEvent<HTMLDivElement>) => {
    if (isRoot || isEditing) {
      e.preventDefault();
      return;
    }
    e.stopPropagation();
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData(DRAG_MIME_TYPE, nodeId);
    e.dataTransfer.setData('text/plain', node.title || nodeId);
    onDragStartNode(nodeId);
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    if (!canDropHere) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'move';
    const rect = e.currentTarget.getBoundingClientRect();
    const pos = resolveOutlineDropPosition(e.clientY, rect, isRoot);
    if (dropHover?.targetNodeId !== nodeId || dropHover.position !== pos) {
      onDragHoverNode({ targetNodeId: nodeId, position: pos });
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    if (!canDropHere) return;
    e.preventDefault();
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    const pos = resolveOutlineDropPosition(e.clientY, rect, isRoot);
    onDropOnNode({ targetNodeId: nodeId, position: pos });
  };

  const rowToneCls =
    hoverPosition === MindmapDropPosition.INSIDE
      ? 'bg-sky-50 text-sky-950 ring-2 ring-[#38BDF8]'
      : isSelected
        ? 'bg-[#ECE7FA] font-semibold text-slate-900'
        : 'text-slate-700 hover:bg-slate-100/80';

  return (
    <li className={isRoot ? 'relative' : 'relative pl-4'}>
      {/* Đường nối dọc + nhánh ngang giống cấu trúc cây Ảnh 2 */}
      {!isRoot && (
        <>
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute left-1.5 top-0 w-px bg-slate-200 ${
              isLastChild ? 'h-[16px]' : 'bottom-0'
            }`}
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-[15px] left-1.5 h-px w-2.5 bg-slate-200"
          />
        </>
      )}

      <div
        data-testid={`outline-node-${nodeId}`}
        draggable={!isRoot && !isEditing}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        onDragEnd={onDragEndNode}
        className={`group relative my-0.5 flex items-center gap-1 rounded-lg px-1.5 py-1.5 text-[12.5px] transition ${rowToneCls} ${
          isDragged ? 'opacity-40' : ''
        }`}
      >
        {hoverPosition === MindmapDropPosition.BEFORE && (
          <DropEdgeIndicator position={MindmapDropPosition.BEFORE} />
        )}
        {hoverPosition === MindmapDropPosition.AFTER && (
          <DropEdgeIndicator position={MindmapDropPosition.AFTER} />
        )}

        {/* Nút thu gọn / mở rộng nhánh đồng bộ Canvas */}
        {hasChildren ? (
          <button
            type="button"
            data-testid={`outline-toggle-${nodeId}`}
            onClick={(e) => {
              e.stopPropagation();
              onToggleCollapse(nodeId);
            }}
            aria-label={isCollapsed ? 'Mở rộng nhánh' : 'Thu gọn nhánh'}
            className="grid size-4 shrink-0 cursor-pointer place-items-center rounded text-slate-400 hover:bg-black/5 hover:text-slate-700"
          >
            {isCollapsed ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
          </button>
        ) : (
          <span className="size-4 shrink-0" />
        )}

        {/* Nội dung tên node (click chọn, double-click sửa tên) */}
        {isEditing ? (
          <input
            autoFocus
            value={editingDraft}
            onChange={(e) => onChangeDraft(e.target.value)}
            onBlur={onCommitRename}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === KeyboardKey.ENTER) onCommitRename();
              else if (e.key === KeyboardKey.ESCAPE) onCancelRename();
            }}
            className="min-w-0 flex-1 rounded bg-white px-1.5 py-0.5 text-xs font-semibold text-slate-900 ring-1 ring-[#38BDF8] outline-none"
          />
        ) : (
          <button
            type="button"
            onClick={() => onSelect(nodeId)}
            onDoubleClick={(e) => {
              e.stopPropagation();
              onStartRename(nodeId, node.title || '');
            }}
            title="Nhấn để chọn · Nhấn đúp để đổi tên · Kéo để sắp xếp"
            className="min-w-0 flex-1 cursor-pointer truncate text-left leading-snug"
          >
            {node.title || 'Chưa đặt tên'}
          </button>
        )}

        {hoverPosition === MindmapDropPosition.INSIDE && (
          <span className="shrink-0 rounded bg-[#38BDF8] px-1.5 py-0.5 text-[9.5px] font-bold text-white">
            Làm con
          </span>
        )}

        {!isEditing && hoverPosition !== MindmapDropPosition.INSIDE && (
          <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition group-hover:opacity-100">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onAddChild(nodeId);
              }}
              title="Thêm nhánh con"
              aria-label="Thêm nhánh con"
              className="grid size-5 cursor-pointer place-items-center rounded text-slate-400 hover:bg-black/5 hover:text-[#7A1F24]"
            >
              <Plus size={12} />
            </button>
            {!isRoot && (
              <span
                title="Kéo để đổi vị trí hoặc đổi nhánh cha"
                className="grid size-5 cursor-grab place-items-center text-slate-300 active:cursor-grabbing"
              >
                <GripVertical size={12} />
              </span>
            )}
          </div>
        )}
      </div>

      {hasChildren && !isCollapsed && (
        <ul className="ml-2">
          {children.map((childId, idx) => (
            <OutlineTreeItem
              key={childId}
              nodeId={childId}
              depth={depth + 1}
              isLastChild={idx === children.length - 1}
              tree={tree}
              selectedNodeId={selectedNodeId}
              draggedId={draggedId}
              blockedDropIds={blockedDropIds}
              dropHover={dropHover}
              editingId={editingId}
              editingDraft={editingDraft}
              onSelect={onSelect}
              onToggleCollapse={onToggleCollapse}
              onAddChild={onAddChild}
              onStartRename={onStartRename}
              onChangeDraft={onChangeDraft}
              onCommitRename={onCommitRename}
              onCancelRename={onCancelRename}
              onDragStartNode={onDragStartNode}
              onDragHoverNode={onDragHoverNode}
              onDropOnNode={onDropOnNode}
              onDragEndNode={onDragEndNode}
            />
          ))}
        </ul>
      )}
    </li>
  );
}

export interface MindmapOutlineTreeProps {
  tree: MindmapTreeModel;
  totalNodes: number;
  selectedNodeId: string | null;
  onSelect: (id: string) => void;
  onToggleCollapse: (id: string) => void;
  onAddChild: (parentId: string) => void;
  onRenameNode: (nodeId: string, nextTitle: string) => void;
  onMoveNode: (draggedId: string, target: MindmapNodeMoveTarget) => void;
}

export function MindmapOutlineTree({
  tree,
  totalNodes,
  selectedNodeId,
  onSelect,
  onToggleCollapse,
  onAddChild,
  onRenameNode,
  onMoveNode,
}: MindmapOutlineTreeProps) {
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dropHover, setDropHover] = useState<OutlineDropHover | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingDraft, setEditingDraft] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);

  const blockedDropIds = useMemo<ReadonlySet<string>>(() => {
    if (!draggedId) return new Set();
    const blocked = collectDescendantIds(tree.childrenMap, draggedId);
    blocked.add(draggedId);
    return blocked;
  }, [draggedId, tree.childrenMap]);

  const handleCopyMarkdown = useCallback(() => {
    const md = serializeMindmapOutlineMarkdown(tree);
    if (!md) return;
    void navigator.clipboard?.writeText(md).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    });
  }, [tree]);

  const handleStartRename = useCallback((id: string, currentTitle: string) => {
    setEditingId(id);
    setEditingDraft(currentTitle);
  }, []);

  const handleCommitRename = useCallback(() => {
    if (editingId) {
      const trimmed = editingDraft.trim();
      if (trimmed) onRenameNode(editingId, trimmed);
    }
    setEditingId(null);
  }, [editingDraft, editingId, onRenameNode]);

  const handleCancelRename = useCallback(() => {
    setEditingId(null);
  }, []);

  const handleDragEnd = useCallback(() => {
    setDraggedId(null);
    setDropHover(null);
  }, []);

  const handleDropOnNode = useCallback(
    (target: MindmapNodeMoveTarget) => {
      if (draggedId && !blockedDropIds.has(target.targetNodeId)) {
        onMoveNode(draggedId, target);
      }
      setDraggedId(null);
      setDropHover(null);
    },
    [blockedDropIds, draggedId, onMoveNode],
  );

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-slate-500">
          Kéo thả để sắp xếp · {totalNodes} nhánh
        </span>
        <button
          type="button"
          data-testid="outline-copy-markdown"
          onClick={handleCopyMarkdown}
          title="Sao chép dàn ý dạng Markdown"
          aria-label="Sao chép dàn ý dạng Markdown"
          className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-indigo-600 transition hover:bg-indigo-50"
        >
          {copied ? (
            <>
              <Check size={13} className="text-emerald-600" />
              <span className="text-emerald-700">Đã chép</span>
            </>
          ) : (
            <Copy size={14} />
          )}
        </button>
      </div>

      {tree.rootId && (
        <ul
          className="select-none"
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
              setDropHover(null);
            }
          }}
        >
          <OutlineTreeItem
            nodeId={tree.rootId}
            depth={0}
            isLastChild
            tree={tree}
            selectedNodeId={selectedNodeId}
            draggedId={draggedId}
            blockedDropIds={blockedDropIds}
            dropHover={dropHover}
            editingId={editingId}
            editingDraft={editingDraft}
            onSelect={onSelect}
            onToggleCollapse={onToggleCollapse}
            onAddChild={onAddChild}
            onStartRename={handleStartRename}
            onChangeDraft={setEditingDraft}
            onCommitRename={handleCommitRename}
            onCancelRename={handleCancelRename}
            onDragStartNode={setDraggedId}
            onDragHoverNode={setDropHover}
            onDropOnNode={handleDropOnNode}
            onDragEndNode={handleDragEnd}
          />
        </ul>
      )}
    </div>
  );
}
