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

const EXPORT_PAD = 56;
const MIN_EXPORT_W = 960;
const MIN_EXPORT_H = 540;
const MAX_EXPORT_W = 2400;
const MAX_EXPORT_H = 1600;
const REACT_FLOW_VIEWPORT_SELECTOR = '.react-flow__viewport';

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

  const width = Math.min(
    MAX_EXPORT_W,
    Math.max(MIN_EXPORT_W, Math.ceil(input.bounds.width + EXPORT_PAD * 2)),
  );
  const height = Math.min(
    MAX_EXPORT_H,
    Math.max(MIN_EXPORT_H, Math.ceil(input.bounds.height + EXPORT_PAD * 2)),
  );
  const viewport = getViewportForBounds(input.bounds, width, height, 0.25, 2, 0.08);

  const blob = await toBlob(viewportEl, {
    backgroundColor: input.backgroundColor,
    width,
    height,
    pixelRatio: width > 1800 ? 1.5 : 2,
    style: {
      width: `${width}px`,
      height: `${height}px`,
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
