/**
 * Truy vấn dòng thời gian theo yêu cầu (Server-First On-Demand): phân trang mốc,
 * tìm kiếm / lọc mốc và so sánh hai phạm vi — client gọi qua proxy `/api-proxy/public`.
 */

import {
  encodePathSegment,
  fetchProxyJsonOrThrow,
  PUBLIC_PROXY_PATHS,
} from './public-content.http';
import type { PublicRelatedArticleChipDto } from '@/services/entities/landing.dto';
import type { PublicTimelineNode } from './public-timeline.service';

export enum TimelineCompareMode {
  OVERLAP_ONLY = 'OVERLAP_ONLY',
  ALL_YEARS = 'ALL_YEARS',
}

const NODES_SEGMENT = 'nodes';
const NODES_SEARCH_SEGMENT = 'nodes/search';
const COMPARE_SEGMENT = 'compare';

export type PublicTimelineNodeDto = PublicTimelineNode;

export interface PublicTimelineNodesParams {
  offset?: number;
  limit?: number;
}

export interface PublicTimelineNodesResponse {
  timelineId: string;
  slug: string;
  offset: number;
  limit: number;
  total: number;
  hasMore: boolean;
  items: PublicTimelineNodeDto[];
}

export interface PublicTimelineCompareNodeItem {
  id: string;
  title: string;
  description: string | null;
  imageUrl: string | null;
  year: number;
  endYear: number | null;
  dateText: string | null;
  dateLabel: string;
  timelineId: string;
  timelineSlug: string;
  timelineTitle: string;
  topicId: string | null;
  topicName: string | null;
  primaryArticleSlug: string | null;
  articleCount?: number;
  articles?: PublicRelatedArticleChipDto[];
}

export type PublicTimelineSearchNodeItem = PublicTimelineCompareNodeItem;

export interface PublicTimelineNodesSearchParams {
  q?: string;
  rootTopicId?: string;
  topicId?: string;
  categoryIds?: readonly string[];
  tagIds?: readonly string[];
  yearFrom?: number;
  yearTo?: number;
  offset?: number;
  limit?: number;
}

export interface PublicTimelineNodesSearchResponse {
  total: number;
  offset: number;
  limit: number;
  hasMore: boolean;
  items: PublicTimelineSearchNodeItem[];
}

export interface PublicTimelineCompareParams {
  leftScopeId: string;
  rightScopeId: string;
  mode?: TimelineCompareMode;
  yearFrom?: number;
  yearTo?: number;
  q?: string;
  categoryIds?: readonly string[];
  tagIds?: readonly string[];
  offset?: number;
  limit?: number;
}

export interface PublicTimelineCompareRow {
  year: number;
  yearLabel: string;
  left: PublicTimelineCompareNodeItem[];
  right: PublicTimelineCompareNodeItem[];
}

export interface PublicTimelineCompareResponse {
  totalYears: number;
  overlapYearsCount: number;
  offset: number;
  limit: number;
  hasMore: boolean;
  rows: PublicTimelineCompareRow[];
}

type QueryValue = string | number | readonly string[] | undefined;

function buildQueryString(values: Record<string, QueryValue>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined || value === '') continue;
    if (typeof value === 'object') {
      if (value.length > 0) search.set(key, value.join(','));
      continue;
    }
    search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : '';
}

async function requestOrThrow<T>(path: string): Promise<T> {
  const data = await fetchProxyJsonOrThrow<T>(path);
  if (!data) throw new Error(`Empty response: ${path}`);
  return data;
}

export function getPublicTimelineNodes(
  slug: string,
  params?: PublicTimelineNodesParams,
): Promise<PublicTimelineNodesResponse> {
  const query = buildQueryString({ offset: params?.offset, limit: params?.limit });
  return requestOrThrow<PublicTimelineNodesResponse>(
    `${PUBLIC_PROXY_PATHS.TIMELINES}/${encodePathSegment(slug)}/${NODES_SEGMENT}${query}`,
  );
}

export function searchPublicTimelineNodes(
  params: PublicTimelineNodesSearchParams,
): Promise<PublicTimelineNodesSearchResponse> {
  const query = buildQueryString({ ...params });
  return requestOrThrow<PublicTimelineNodesSearchResponse>(
    `${PUBLIC_PROXY_PATHS.TIMELINES}/${NODES_SEARCH_SEGMENT}${query}`,
  );
}

export function comparePublicTimelines(
  params: PublicTimelineCompareParams,
): Promise<PublicTimelineCompareResponse> {
  const query = buildQueryString({ ...params });
  return requestOrThrow<PublicTimelineCompareResponse>(
    `${PUBLIC_PROXY_PATHS.TIMELINES}/${COMPARE_SEGMENT}${query}`,
  );
}
