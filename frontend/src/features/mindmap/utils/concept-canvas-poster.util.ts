import type { SpatialCanvasNode } from '../services/concept-canvas.service';
import {
  captureReactFlowViewportToPng,
  toSafePngFilename,
  type ExportedMindmapImage,
} from './mindmap-export-image.util';

const CONCEPT_CARD_WIDTH = 440;
const CONCEPT_CARD_EST_HEIGHT = 360;
const CONCEPT_BG_COLOR = '#F5EEDC';

function findBalancedParenEnd(text: string, openIdx: number): number {
  let depth = 0;
  for (let i = openIdx; i < text.length; i += 1) {
    if (text[i] === '(') depth += 1;
    else if (text[i] === ')') {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function tryConsumeConceptLabel(
  text: string,
  pos: number,
): { label: string; nextPos: number } | null {
  if (text.startsWith('**[', pos)) {
    const closeBracket = text.indexOf(']', pos + 3);
    if (closeBracket > pos + 3 && text[closeBracket + 1] === '(') {
      const closeParen = findBalancedParenEnd(text, closeBracket + 1);
      if (closeParen > 0) {
        const after = text.startsWith('**', closeParen + 1) ? closeParen + 3 : closeParen + 1;
        return { label: text.slice(pos + 3, closeBracket), nextPos: after };
      }
    }
  }
  if (text[pos] !== '[') return null;
  const closeBracket = text.indexOf(']', pos + 1);
  if (closeBracket <= pos + 1 || text[closeBracket + 1] !== '(') return null;
  const closeParen = findBalancedParenEnd(text, closeBracket + 1);
  if (closeParen < 0) return null;
  return { label: text.slice(pos + 1, closeBracket), nextPos: closeParen + 1 };
}

export function stripConceptMarkdown(text: string): string {
  let out = '';
  let i = 0;
  while (i < text.length) {
    const consumed = tryConsumeConceptLabel(text, i);
    if (consumed) {
      out += consumed.label;
      i = consumed.nextPos;
    } else {
      out += text[i];
      i += 1;
    }
  }
  return out.replace(/\*\*([^*]+)\*\*/g, '$1').trim();
}

export async function exportConceptCanvasPoster(
  spatialNodes: readonly SpatialCanvasNode[],
): Promise<ExportedMindmapImage> {
  const validNodes = spatialNodes.filter((n) => n.versions.length > 0);
  if (validNodes.length === 0) {
    throw new Error('Chưa có nhánh khái niệm nào hoàn tất để xuất ảnh.');
  }

  const minX = Math.min(...validNodes.map((n) => n.x));
  const minY = Math.min(...validNodes.map((n) => n.y));
  const maxX = Math.max(...validNodes.map((n) => n.x + CONCEPT_CARD_WIDTH));
  const maxY = Math.max(...validNodes.map((n) => n.y + CONCEPT_CARD_EST_HEIGHT));

  return captureReactFlowViewportToPng({
    bounds: {
      x: minX,
      y: minY,
      width: Math.max(CONCEPT_CARD_WIDTH, maxX - minX),
      height: Math.max(CONCEPT_CARD_EST_HEIGHT, maxY - minY),
    },
    backgroundColor: CONCEPT_BG_COLOR,
    filename: toSafePngFilename('hisgo-khai-niem', validNodes[0].prompt, 'canvas'),
  });
}

export async function downloadSpatialCanvasAsPng(
  spatialNodes: readonly SpatialCanvasNode[],
): Promise<void> {
  const exported = await exportConceptCanvasPoster(spatialNodes);
  const anchor = document.createElement('a');
  anchor.href = exported.previewUrl;
  anchor.download = exported.file.name;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(exported.previewUrl), 2000);
}
