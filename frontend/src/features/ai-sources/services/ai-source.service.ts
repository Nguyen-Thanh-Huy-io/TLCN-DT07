import api from '@/services/api';
import {
  AI_SOURCE_API,
  AI_SOURCE_LIMITS,
  AiSourceKind,
} from '../constants/ai-source.constants';

const unwrap = <T,>(res: { data: { data: T } }): T => res.data.data;

export interface AiSourceCatalogItem {
  id: string;
  kind: AiSourceKind;
  title: string;
  subtitle?: string;
  badge?: string;
  slug?: string;
  isSaved?: boolean;
}

export interface AiSourceCitation {
  id: string;
  kind: AiSourceKind;
  title: string;
  slug?: string;
}

export interface AiWebSource {
  title: string;
  uri: string;
  domain?: string;
}

export interface AiProvenanceSummary {
  sources: AiSourceCitation[];
  usedRag: boolean;
  usedGoogleSearch: boolean;
  strictSourceMode: boolean;
}

export interface AiSourceIdPayload {
  articleIds: string[];
  lessonIds: string[];
  noteIds: string[];
  wrongQuestionIds: string[];
}

export function extractAiSourceIds(
  items: ReadonlyArray<AiSourceCatalogItem>,
): AiSourceIdPayload {
  const articleIds: string[] = [];
  const lessonIds: string[] = [];
  const noteIds: string[] = [];
  const wrongQuestionIds: string[] = [];

  for (const item of items) {
    switch (item.kind) {
      case AiSourceKind.ARTICLE:
        articleIds.push(item.id);
        break;
      case AiSourceKind.LESSON:
        lessonIds.push(item.id);
        break;
      case AiSourceKind.NOTE:
        noteIds.push(item.id);
        break;
      case AiSourceKind.WRONG_QUIZ:
        wrongQuestionIds.push(item.id);
        break;
    }
  }
  return { articleIds, lessonIds, noteIds, wrongQuestionIds };
}

export const AiSourceApiService = {
  async fetchCatalog(params: {
    kind: AiSourceKind;
    q?: string;
    onlySaved?: boolean;
    limit?: number;
  }): Promise<AiSourceCatalogItem[]> {
    return unwrap(
      await api.get(AI_SOURCE_API.CATALOG, {
        params: {
          kind: params.kind,
          ...(params.q?.trim() ? { q: params.q.trim() } : {}),
          ...(params.onlySaved ? { onlySaved: true } : {}),
          limit: params.limit ?? AI_SOURCE_LIMITS.CATALOG_FETCH_LIMIT,
        },
      }),
    );
  },
};
