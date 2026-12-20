import type { Edge } from '@xyflow/react';
import {
  stripConceptMarkdown,
  type SpatialCanvasNode,
} from '../services/concept-canvas.service';

export const SPATIAL_RELATION_EDGE_TYPE = 'spatialRelation';

export interface SemToneStyle {
  readonly accent: string;
  readonly badgeBg: string;
  readonly badgeBorder: string;
  readonly badgeText: string;
  readonly minimapColor: string;
}

export interface SpatialRelationEdgeData extends Record<string, unknown> {
  readonly relationLabel: string | null;
  readonly relationNote: string | null;
  readonly parentTitle: string;
  readonly childTitle: string;
  readonly accentColor: string;
}

const DEFAULT_EDGE_GOLD = '#B89352';

const SEM_TONE_PALETTE: readonly SemToneStyle[] = [
  {
    accent: '#7A1F24',
    badgeBg: '#FDF1F2',
    badgeBorder: '#7A1F24',
    badgeText: '#7A1F24',
    minimapColor: '#7A1F24',
  },
  {
    accent: '#8A6828',
    badgeBg: '#FEF3C7',
    badgeBorder: '#8A6828',
    badgeText: '#6B4E16',
    minimapColor: '#8A6828',
  },
  {
    accent: '#1F6E5C',
    badgeBg: '#ECFDF5',
    badgeBorder: '#1F6E5C',
    badgeText: '#145345',
    minimapColor: '#1F6E5C',
  },
  {
    accent: '#3B4D7A',
    badgeBg: '#EEF2FF',
    badgeBorder: '#3B4D7A',
    badgeText: '#28365A',
    minimapColor: '#3B4D7A',
  },
  {
    accent: '#5C5449',
    badgeBg: '#F5F0E6',
    badgeBorder: '#5C5449',
    badgeText: '#3E3830',
    minimapColor: '#5C5449',
  },
];

function hashLabelDeterministic(value: string): number {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function buildFallbackRelationNote(rawText: string | undefined): string | null {
  if (!rawText) return null;
  const plain = stripConceptMarkdown(rawText).replace(/\s+/g, ' ').trim();
  if (!plain) return null;
  const firstSentenceEnd = plain.search(/[.!?](?:\s|$)/);
  const sentence =
    firstSentenceEnd > 20 ? plain.slice(0, firstSentenceEnd + 1) : plain;
  return sentence.length > 170 ? `${sentence.slice(0, 167).trim()}…` : sentence;
}

export function resolveSemTone(
  entityLabel: string | null | undefined,
): SemToneStyle | null {
  const clean = entityLabel?.trim().toLowerCase();
  if (!clean) return null;
  const idx = hashLabelDeterministic(clean) % SEM_TONE_PALETTE.length;
  return SEM_TONE_PALETTE[idx];
}

export function buildSpatialEdgeConfig(
  child: SpatialCanvasNode,
  parentTitle: string,
  showSemLayer: boolean,
): Edge<SpatialRelationEdgeData> {
  const activeVersion = child.versions[child.versionIndex];
  const relationLabel = showSemLayer
    ? activeVersion?.relationLabel?.trim() || null
    : null;
  const relationNote = showSemLayer
    ? activeVersion?.relationNote?.trim() ||
      buildFallbackRelationNote(activeVersion?.text)
    : null;
  const semTone = showSemLayer
    ? resolveSemTone(activeVersion?.entityLabel)
    : null;
  const strokeColor = semTone?.accent ?? DEFAULT_EDGE_GOLD;

  return {
    id: `${child.parentId}->${child.id}`,
    source: child.parentId as string,
    target: child.id,
    type: SPATIAL_RELATION_EDGE_TYPE,
    animated: child.loading,
    data: {
      relationLabel,
      relationNote,
      parentTitle,
      childTitle: child.prompt,
      accentColor: strokeColor,
    },
    style: {
      stroke: strokeColor,
      strokeWidth: relationLabel ? 2.4 : 2.2,
      strokeDasharray: relationLabel ? undefined : '6 4',
    },
  };
}
