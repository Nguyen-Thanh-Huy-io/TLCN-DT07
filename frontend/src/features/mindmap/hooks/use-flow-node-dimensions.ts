'use client';

import { useCallback, useState } from 'react';
import type { NodeChange } from '@xyflow/react';

export interface FlowNodeDimensions {
  readonly width: number;
  readonly height: number;
}

const NODE_CHANGE_DIMENSIONS = 'dimensions';
const NODE_CHANGE_REMOVE = 'remove';
const DIMENSION_EPSILON_PX = 0.5;

function isValidDimensions(
  dims: { width: number; height: number } | undefined,
): dims is FlowNodeDimensions {
  return Boolean(dims && dims.width > 0 && dims.height > 0);
}

function isSameDimensions(
  current: FlowNodeDimensions | undefined,
  next: FlowNodeDimensions,
): boolean {
  if (!current) return false;
  return (
    Math.abs(current.width - next.width) <= DIMENSION_EPSILON_PX &&
    Math.abs(current.height - next.height) <= DIMENSION_EPSILON_PX
  );
}

function applySingleDimensionChange(
  prev: ReadonlyMap<string, FlowNodeDimensions>,
  draft: Map<string, FlowNodeDimensions> | null,
  change: NodeChange,
): Map<string, FlowNodeDimensions> | null {
  const source = draft ?? prev;

  if (change.type === NODE_CHANGE_DIMENSIONS && isValidDimensions(change.dimensions)) {
    const dims: FlowNodeDimensions = {
      width: change.dimensions.width,
      height: change.dimensions.height,
    };
    if (isSameDimensions(source.get(change.id), dims)) return draft;
    const next = draft ?? new Map(prev);
    next.set(change.id, dims);
    return next;
  }

  if (change.type === NODE_CHANGE_REMOVE && source.has(change.id)) {
    const next = draft ?? new Map(prev);
    next.delete(change.id);
    return next;
  }

  return draft;
}

/**
 * Áp dụng các thay đổi kích thước (dimensions) từ React Flow vào map bất biến.
 * Trả về nguyên tham chiếu cũ nếu không có thay đổi đáng kể để tránh re-render dư thừa.
 */
export function applyFlowDimensionChanges(
  prev: ReadonlyMap<string, FlowNodeDimensions>,
  changes: Iterable<NodeChange>,
): ReadonlyMap<string, FlowNodeDimensions> {
  let draft: Map<string, FlowNodeDimensions> | null = null;
  for (const change of changes) {
    draft = applySingleDimensionChange(prev, draft, change);
  }
  return draft ?? prev;
}

/**
 * Lưu giữ kích thước `measured` của từng node trong controlled React Flow (`@xyflow/react` v12/v13).
 * Ngăn `adoptUserNodes` xoá `measured` & `handleBounds` (gây `visibility: hidden` và chớp trắng MiniMap)
 * mỗi khi danh sách `flowNodes` được dựng lại lúc kéo thả hoặc cập nhật trạng thái.
 */
export function useFlowNodeDimensions() {
  const [measuredMap, setMeasuredMap] = useState<ReadonlyMap<string, FlowNodeDimensions>>(
    () => new Map(),
  );

  const captureDimensionChanges = useCallback((changes: Iterable<NodeChange>) => {
    setMeasuredMap((prev) => applyFlowDimensionChanges(prev, changes));
  }, []);

  return { measuredMap, captureDimensionChanges };
}
