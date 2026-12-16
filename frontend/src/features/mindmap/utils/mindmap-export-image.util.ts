import { toBlob } from 'html-to-image';
import { getViewportForBounds } from '@xyflow/react';
import type { MindmapGraph } from '../services/mindmap.service';
import type { MindmapLayoutResult, NodeLayoutPlacement } from './mindmap-layout.strategy';
import { resolveEffectiveTheme, type MindmapTreeModel } from './mindmap-tree.util';

export interface ExportedMindmapImage {
  file: File;
  previewUrl: string;
  width: number;
  height: number;
}

export interface FlowCaptureBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

const EXPORT_PAD = 72;
const MIN_EXPORT_W = 960;
const MIN_EXPORT_H = 540;
const MAX_EXPORT_W = 3600;
const MAX_EXPORT_H = 2400;
const EXPORT_MIN_ZOOM = 0.05;
const EXPORT_MAX_ZOOM = 2;
const EXPORT_FIT_PADDING = 0.06;
const REACT_FLOW_VIEWPORT_SELECTOR = '.react-flow__viewport';
const REACT_FLOW_NODE_SELECTOR = '.react-flow__node';

function measureRenderedNodeBounds(viewportEl: HTMLElement): FlowCaptureBounds | null {
  const nodeEls = Array.from(viewportEl.querySelectorAll<HTMLElement>(REACT_FLOW_NODE_SELECTOR));
  if (nodeEls.length === 0) return null;

  const viewportRect = viewportEl.getBoundingClientRect();
  const matrix = new DOMMatrixReadOnly(getComputedStyle(viewportEl).transform);
  const currentScale = matrix.a > 0 ? matrix.a : 1;

  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  for (const el of nodeEls) {
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) continue;
    const x = (rect.left - viewportRect.left) / currentScale;
    const y = (rect.top - viewportRect.top) / currentScale;
    const w = rect.width / currentScale;
    const h = rect.height / currentScale;
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x + w);
    maxY = Math.max(maxY, y + h);
  }

  if (!Number.isFinite(minX) || !Number.isFinite(minY)) return null;
  return {
    x: minX,
    y: minY,
    width: Math.max(240, maxX - minX),
    height: Math.max(160, maxY - minY),
  };
}

function mergeBounds(a: FlowCaptureBounds, b: FlowCaptureBounds | null): FlowCaptureBounds {
  if (!b) return a;
  const minX = Math.min(a.x, b.x);
  const minY = Math.min(a.y, b.y);
  const maxX = Math.max(a.x + a.width, b.x + b.width);
  const maxY = Math.max(a.y + a.height, b.y + b.height);
  return {
    x: minX,
    y: minY,
    width: Math.max(240, maxX - minX),
    height: Math.max(160, maxY - minY),
  };
}

function computeCanvasDimensions(bounds: FlowCaptureBounds): { width: number; height: number } {
  const rawW = Math.max(MIN_EXPORT_W, Math.ceil(bounds.width + EXPORT_PAD * 2));
  const rawH = Math.max(MIN_EXPORT_H, Math.ceil(bounds.height + EXPORT_PAD * 2));
  const scale = Math.min(1, MAX_EXPORT_W / rawW, MAX_EXPORT_H / rawH);
  return {
    width: Math.max(MIN_EXPORT_W, Math.round(rawW * scale)),
    height: Math.max(MIN_EXPORT_H, Math.round(rawH * scale)),
  };
}

export function toSafePngFilename(prefix: string, title: string, fallback: string): string {
  const ascii = title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase();
  return `${prefix}-${ascii || fallback}.png`;
}

export async function captureReactFlowViewportToPng(input: {
  bounds: FlowCaptureBounds;
  backgroundColor: string;
  filename: string;
}): Promise<ExportedMindmapImage> {
  const viewportEl = document.querySelector<HTMLElement>(REACT_FLOW_VIEWPORT_SELECTOR);
  if (!viewportEl) {
    throw new Error('Không tìm thấy khung vẽ sơ đồ để xuất ảnh PNG.');
  }

  const effectiveBounds = mergeBounds(input.bounds, measureRenderedNodeBounds(viewportEl));
  const { width, height } = computeCanvasDimensions(effectiveBounds);
  const viewport = getViewportForBounds(
    effectiveBounds,
    width,
    height,
    EXPORT_MIN_ZOOM,
    EXPORT_MAX_ZOOM,
    EXPORT_FIT_PADDING,
  );

  const blob = await toBlob(viewportEl, {
    backgroundColor: input.backgroundColor,
    width,
    height,
    pixelRatio: width > 2400 ? 1.5 : 2,
    style: {
      width: `${width}px`,
      height: `${height}px`,
      transformOrigin: '0 0',
      transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.zoom})`,
    },
  });

  if (!blob) {
    throw new Error('Không thể kết xuất tệp ảnh PNG từ sơ đồ hiện tại.');
  }

  const file = new File([blob], input.filename, { type: 'image/png' });
  const previewUrl = URL.createObjectURL(blob);
  return { file, previewUrl, width, height };
}

function computePlacementBounds(placements: Iterable<NodeLayoutPlacement>): FlowCaptureBounds {
  const list = Array.from(placements);
  if (list.length === 0) {
    return { x: 0, y: 0, width: 640, height: 320 };
  }
  const minX = Math.min(...list.map((p) => p.x));
  const minY = Math.min(...list.map((p) => p.y));
  const maxX = Math.max(...list.map((p) => p.x + p.width));
  const maxY = Math.max(...list.map((p) => p.y + p.height));
  return {
    x: minX,
    y: minY,
    width: Math.max(240, maxX - minX),
    height: Math.max(160, maxY - minY),
  };
}

/**
 * Kết xuất sơ đồ tư duy trực tiếp từ React Flow Viewport bằng `html-to-image`.
 */
export async function exportMindmapToPngFile(input: {
  title: string;
  periodLabel?: string | null;
  graph: MindmapGraph;
  tree: MindmapTreeModel;
  layout: MindmapLayoutResult;
}): Promise<ExportedMindmapImage> {
  const theme = resolveEffectiveTheme(input.graph);
  const bounds = computePlacementBounds(input.layout.placements.values());

  return captureReactFlowViewportToPng({
    bounds,
    backgroundColor: input.graph.customBgColor || theme.canvasBg,
    filename: toSafePngFilename('hisgo-mindmap', input.title, 'so-do'),
  });
}
