import type { TextStyleValue } from '@/components/common/TextStyleControls';
import type {
  AiProvenanceSummary,
  AiWebSource,
} from '@/features/ai-sources/services/ai-source.service';
import { emitGamificationRefresh } from '@/features/gamification/services/gamification.service';
import api from '@/services/api';
import type {
  PublicArticleDetail,
  PublicArticleSummary,
} from '@/services/public/public-content.service';
import {
  MINDMAP_API,
  MindmapAiEngine,
  MindmapApplyMode,
  MindmapBorderStyle,
  MindmapBranchColor,
  MindmapBranchSide,
  MindmapCanvasTheme,
  MindmapDirection,
  MindmapEdgeStyle,
  MindmapImageHeight,
  MindmapMapTheme,
  MindmapMarkerId,
  MindmapNodeShape,
  MindmapNodeSize,
  MindmapStructure,
  MindmapTemplateType,
} from '../constants/mindmap.constants';

const unwrap = <T,>(res: { data: { data: T } }): T => res.data.data;

export interface MindmapFilterOption {
  id: string;
  name: string;
  slug: string;
  parentId?: string | null;
}

export interface MindmapArticleSearchFilters {
  categoryId?: string;
  topicId?: string;
}

export interface MindmapArticleRef {
  id: string;
  slug: string;
  title: string;
  coverImageUrl?: string | null;
}

export interface MindmapNodeStyle extends TextStyleValue {
  borderRadius?: number;
  fillColor?: string;
  borderStyle?: MindmapBorderStyle;
  borderColor?: string;
  borderWidth?: number;
  childEdgeStyle?: MindmapEdgeStyle;
  childStrokeStyle?: MindmapBorderStyle;
  childStrokeColor?: string;
  childStrokeWidth?: number;
}

export interface MindmapNode {
  id: string;
  x: number;
  y: number;
  title: string;
  badge?: string;
  entityLabel?: string;
  dateLabel?: string;
  note?: string;
  imageUrl?: string;
  imageHeight?: MindmapImageHeight;
  markers?: MindmapMarkerId[];
  tags?: string[];
  externalUrl?: string;
  style?: MindmapNodeStyle;
  isStickyNote?: boolean;
  showNoteInline?: boolean;
  showSourcesInline?: boolean;
  collapsed?: boolean;
  side?: MindmapBranchSide;
  shape?: MindmapNodeShape;
  size?: MindmapNodeSize;
  color: MindmapBranchColor;
  colorOverride?: MindmapBranchColor;
  articleRef?: MindmapArticleRef;
  articleRefs?: MindmapArticleRef[];
}

export interface MindmapEdge {
  id: string;
  fromId: string;
  toId: string;
  label?: string;
  relationLabel?: string;
  relationNote?: string;
  isCrossLink?: boolean;
}

export interface MindmapGraph {
  nodes: MindmapNode[];
  edges: MindmapEdge[];
  structure?: MindmapStructure;
  direction?: MindmapDirection;
  mapTheme?: MindmapMapTheme;
  balancedBranches?: boolean;
  positionsLocked?: boolean;
  customBgColor?: string;
  showGrid?: boolean;
  theme?: MindmapCanvasTheme;
  edgeStyle?: MindmapEdgeStyle;
}

export interface MindmapSummary {
  id: string;
  title: string;
  periodLabel: string | null;
  template: MindmapTemplateType;
  nodeCount: number;
  edgeCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface MindmapDetail {
  id: string;
  title: string;
  periodLabel: string | null;
  template: MindmapTemplateType;
  graph: MindmapGraph;
  createdAt: string;
  updatedAt: string;
}

export enum MindmapDetailLevel {
  CONCISE = 'CONCISE',
  DETAILED = 'DETAILED',
}

export interface GeneratedMindmapPreview {
  title: string;
  periodLabel?: string;
  template: MindmapTemplateType;
  structure?: MindmapStructure;
  graph: MindmapGraph;
  engine: MindmapAiEngine;
  noteCount: number;
  articleCount: number;
  lessonCount?: number;
  usedGoogleSearch?: boolean;
  webSources?: AiWebSource[];
  webSearchQueries?: string[];
  pipelineSteps?: string[];
  provenance?: AiProvenanceSummary;
}

export const MindmapApiService = {
  async list(): Promise<MindmapSummary[]> {
    return unwrap(await api.get(MINDMAP_API.ROOT));
  },
  async get(id: string): Promise<MindmapDetail> {
    return unwrap(await api.get(MINDMAP_API.BY_ID(id)));
  },
  async generatePreview(input: {
    prompt?: string;
    structure?: MindmapStructure;
    autoDetectStructure?: boolean;
    useGoogleSearch?: boolean;
    detailLevel?: MindmapDetailLevel;
    includeNotes?: boolean;
    articleIds?: string[];
    lessonIds?: string[];
    noteIds?: string[];
    useRagExpansion?: boolean;
    applyMode?: MindmapApplyMode;
    maxBranches?: number;
    existingGraph?: MindmapGraph;
    selectedNodeId?: string | null;
  }): Promise<GeneratedMindmapPreview> {
    return unwrap(await api.post(MINDMAP_API.GENERATE_PREVIEW, input));
  },
  async create(input: {
    title: string;
    periodLabel?: string;
    template?: MindmapTemplateType;
    graph?: MindmapGraph;
  }): Promise<MindmapDetail> {
    const created = unwrap<MindmapDetail>(await api.post(MINDMAP_API.ROOT, input));
    emitGamificationRefresh();
    return created;
  },
  async update(
    id: string,
    input: {
      title?: string;
      periodLabel?: string | null;
      template?: MindmapTemplateType;
      graph?: MindmapGraph;
    },
  ): Promise<MindmapDetail> {
    return unwrap(await api.patch(MINDMAP_API.BY_ID(id), input));
  },
  async remove(id: string): Promise<void> {
    await api.delete(MINDMAP_API.BY_ID(id));
  },
  async searchArticles(
    query: string,
    filters?: MindmapArticleSearchFilters,
  ): Promise<PublicArticleSummary[]> {
    const res = await api.get<{
      data?: { items?: PublicArticleSummary[] } | PublicArticleSummary[];
      items?: PublicArticleSummary[];
    }>(MINDMAP_API.PUBLIC_ARTICLE_CATALOG, {
      params: {
        q: query.trim() || undefined,
        categoryIds: filters?.categoryId?.trim() || undefined,
        topicIds: filters?.topicId?.trim() || undefined,
        limit: 20,
      },
    });
    const body = res.data;
    const inner = body?.data;
    if (inner && !Array.isArray(inner) && Array.isArray(inner.items)) {
      return inner.items;
    }
    if (Array.isArray(body?.items)) return body.items;
    if (Array.isArray(inner)) return inner;
    return [];
  },
  async getPublicCategories(): Promise<MindmapFilterOption[]> {
    const res = await api.get<{ data?: MindmapFilterOption[] } | MindmapFilterOption[]>(
      MINDMAP_API.PUBLIC_CATEGORIES,
    );
    const data = Array.isArray(res.data) ? res.data : res.data?.data;
    return Array.isArray(data) ? data : [];
  },
  async getPublicTopics(): Promise<MindmapFilterOption[]> {
    const res = await api.get<{ data?: MindmapFilterOption[] } | MindmapFilterOption[]>(
      MINDMAP_API.PUBLIC_TOPICS,
    );
    const data = Array.isArray(res.data) ? res.data : res.data?.data;
    return Array.isArray(data) ? data : [];
  },
  async getArticleDetail(slug: string): Promise<PublicArticleDetail | null> {
    const res = await api.get<{ data?: PublicArticleDetail } | PublicArticleDetail>(
      MINDMAP_API.PUBLIC_ARTICLE_BY_SLUG(slug),
    );
    const payload = res.data;
    if (payload && typeof payload === 'object' && 'data' in payload) {
      return payload.data ?? null;
    }
    return (payload as PublicArticleDetail) ?? null;
  },
};
