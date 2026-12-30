/**
 * Dịch vụ đọc công khai dòng thời gian, bản đồ lịch sử và câu hỏi ôn nhanh bản đồ.
 */

import {
  encodePathSegment,
  fetchProxyJsonOrThrow,
  fetchProxyListOrThrow,
  getPublicJson,
  getPublicList,
  postProxyJsonOrThrow,
  PUBLIC_API_PATHS,
  PUBLIC_PROXY_PATHS,
} from './public-content.http';
import type { ArticleMetadata, PublicTag } from './public-content.types';

export interface PublicTimelineNodeArticle {
  id?: string;
  slug: string;
  title: string;
  summary?: string | null;
  coverImageUrl: string | null;
  dateText?: string | null;
  startYear?: number | null;
  endYear?: number | null;
  dateLabel?: string | null;
  metadata?: ArticleMetadata | null;
  category: {
    id?: string;
    name: string;
    slug: string;
    icon: string | null;
    parentId?: string | null;
  } | null;
  tags?: PublicTag[];
}

export interface PublicTimelineNode {
  id: string;
  title: string;
  description: string | null;
  imageUrl: string | null;
  dateText: string | null;
  year: number | null;
  month: number | null;
  day: number | null;
  endYear: number | null;
  displayOrder: number;
  dateLabel: string | null;
  article: PublicTimelineNodeArticle | null;
  articles?: PublicTimelineNodeArticle[];
}

export interface PublicSiblingTimeline {
  id: string;
  slug: string;
  title: string;
  displayOrder: number;
}

export interface PublicTimeline {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  coverImageUrl: string | null;
  displayOrder: number;
  topicId: string | null;
  /** Chủ đề gắn với dòng thời gian này (nếu có) — dùng để ráp cây Thời kỳ cha/con theo Topic. */
  topic: {
    id: string;
    name: string;
    slug: string;
    eyebrow?: string | null;
    displayOrder?: number;
    parentId: string | null;
  } | null;
  nodes: PublicTimelineNode[];
  /** Tổng số mốc thực tế của dòng thời gian khi gọi kèm `nodeLimit`. */
  totalNodeCount?: number;
  /** Trường tóm tắt nhẹ khi gọi `/public/timelines?summary=1`. */
  nodeCount?: number;
  mapPinCount?: number;
  mapTerritoryCount?: number;
  minYear?: number | null;
  maxYear?: number | null;
  previewArticles?: PublicTimelineNodeArticle[];
  totalTopicArticles?: number;
  siblingTimelines?: PublicSiblingTimeline[];
}

interface FetchTimelinesParams {
  summary?: boolean;
  rootTopicId?: string;
  nodeLimit?: number;
}

type HistoricalMapPinPrecision = 'EXACT' | 'APPROXIMATE';

export const DEFAULT_HISTORICAL_MAP_CAMPAIGN_SLUG = 'cach-mang-thang-tam';

export interface PublicHistoricalMapPinMetadata {
  readonly sourceText?: string | null;
  readonly sourceUrl?: string | null;
  readonly precision?: HistoricalMapPinPrecision | null;
  readonly roleLabel?: string | null;
  readonly timeLabel?: string | null;
  readonly emoji?: string | null;
  readonly articleIds?: readonly string[] | null;
}

export interface HistoricalMapCampaignCatalogItem {
  readonly slug: string;
  readonly title: string;
  readonly pinCount: number;
  readonly territoryCount: number;
  readonly nodeCount: number;
  readonly dateRangeLabel: string | null;
  readonly topic: {
    readonly id: string;
    readonly name: string;
    readonly slug: string;
    readonly parentId: string | null;
  } | null;
}

export interface HistoricalMapCampaignBundle {
  readonly timeline: PublicTimeline | null;
  readonly pins: readonly PublicHistoricalMapPin[];
  readonly territories: readonly PublicHistoricalMapTerritory[];
  readonly routes: readonly PublicHistoricalMapRoute[];
}

export interface PublicHistoricalMapPin {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  latitude: number;
  longitude: number;
  pinKind: string;
  topicSlug: string | null;
  timelineSlug: string | null;
  timelineNodeId?: string | null;
  timelineNodeTitle?: string | null;
  timelineNodeCount: number;
  articleSlug: string | null;
  articleTitle: string | null;
  readonly linkedArticles?: readonly {
    readonly id: string;
    readonly title: string;
    readonly slug: string;
    readonly coverImageUrl?: string | null;
  }[];
  displayOrder: number;
  metadata?: PublicHistoricalMapPinMetadata | null;
}

export interface PublicHistoricalMapTerritory {
  id: string;
  name: string;
  subtitle: string | null;
  strokeColor: string;
  fillColor: string;
  fillOpacity: number;
  dashed: boolean;
  startYear: number | null;
  endYear: number | null;
  labelLat: number | null;
  labelLng: number | null;
  boundaryScope?: 'VIETNAM' | 'WORLD' | null;
  boundaryIds?: string[] | null;
  geoJson: Record<string, unknown> | null;
  timelineSlug: string;
  timelineTitle: string;
  timelineNodeId?: string | null;
  areaKm2?: number | null;
  adminCenter?: string | null;
  changeNote?: string | null;
  sourceText?: string | null;
}

export interface PublicHistoricalMapRoute {
  id: string;
  fromPinId: string;
  toPinId: string;
  fromPinSlug: string;
  toPinSlug: string;
  style: string;
  color?: string | null;
  linePattern?: string | null;
  animated?: boolean;
  label: string | null;
  curved: boolean;
  timelineSlug: string;
  timelineNodeId: string | null;
}

type PublicMapQuickCheckQuestionType =
  | 'SINGLE_CHOICE'
  | 'MULTIPLE_CHOICE'
  | 'TRUE_FALSE';

export interface PublicMapQuickCheckOption {
  readonly id: string;
  readonly text: string;
}

export interface PublicMapQuickCheckQuestion {
  readonly id: string;
  readonly type: PublicMapQuickCheckQuestionType;
  readonly prompt: string;
  readonly options?: readonly PublicMapQuickCheckOption[];
  readonly difficulty?: string;
}

export interface PublicMapQuickCheckResponse {
  readonly topicSlug: string;
  readonly total: number;
  readonly questions: readonly PublicMapQuickCheckQuestion[];
}

export interface PublicMapQuickCheckResult {
  readonly questionId: string;
  readonly isCorrect: boolean;
  readonly explanation: string | null;
  readonly correctOptionIds: readonly string[];
  readonly correctAnswer: boolean | null;
}

const historicalMapCampaignCache = new Map<string, HistoricalMapCampaignBundle>();

function buildTimelineSlugQuery(params?: { timelineSlug?: string }): string {
  const trimmed = params?.timelineSlug?.trim();
  return trimmed ? `?timelineSlug=${encodePathSegment(trimmed)}` : '';
}

export const fetchTimelines = (params?: FetchTimelinesParams) => {
  const qs = new URLSearchParams();
  if (params?.summary) {
    qs.set('summary', '1');
  }
  const trimmedRootTopicId = params?.rootTopicId?.trim();
  if (trimmedRootTopicId) {
    qs.set('rootTopicId', trimmedRootTopicId);
  }
  if (
    typeof params?.nodeLimit === 'number' &&
    Number.isInteger(params.nodeLimit) &&
    params.nodeLimit > 0
  ) {
    qs.set('nodeLimit', String(params.nodeLimit));
  }
  const query = qs.toString();
  const skipNextCache = !params?.summary && !params?.nodeLimit;
  return getPublicList<PublicTimeline>(
    `${PUBLIC_API_PATHS.TIMELINES}${query ? `?${query}` : ''}`,
    skipNextCache ? { skipNextCache: true } : undefined,
  );
};

export const fetchTimelineBySlug = (slug: string) =>
  getPublicJson<PublicTimeline>(`${PUBLIC_API_PATHS.TIMELINES}/${encodePathSegment(slug)}`);

export const fetchHistoricalMapPins = (params?: { timelineSlug?: string }) =>
  getPublicList<PublicHistoricalMapPin>(
    `${PUBLIC_API_PATHS.HISTORICAL_MAP_PINS}${buildTimelineSlugQuery(params)}`,
  );

export const fetchHistoricalMapTerritories = (params?: { timelineSlug?: string }) =>
  getPublicList<PublicHistoricalMapTerritory>(
    `${PUBLIC_API_PATHS.HISTORICAL_MAP_TERRITORIES}${buildTimelineSlugQuery(params)}`,
  );

export const fetchHistoricalMapRoutes = (params?: { timelineSlug?: string }) =>
  getPublicList<PublicHistoricalMapRoute>(
    `${PUBLIC_API_PATHS.HISTORICAL_MAP_ROUTES}${buildTimelineSlugQuery(params)}`,
  );

/** Tải chi tiết 1 dòng thời gian từ client qua proxy /api-proxy. */
function fetchTimelineClient(slug: string): Promise<PublicTimeline | null> {
  const trimmedSlug = slug.trim();
  if (!trimmedSlug) return Promise.resolve(null);
  return fetchProxyJsonOrThrow<PublicTimeline>(
    `${PUBLIC_PROXY_PATHS.TIMELINES}/${encodePathSegment(trimmedSlug)}`,
    { allowNotFound: true },
  );
}

/** Tải ghim Bản đồ Lịch sử theo `timelineSlug` từ client qua proxy /api-proxy. */
function fetchHistoricalMapPinsClient(
  timelineSlug: string,
): Promise<PublicHistoricalMapPin[]> {
  const trimmedSlug = timelineSlug.trim();
  if (!trimmedSlug) return Promise.resolve([]);
  return fetchProxyListOrThrow<PublicHistoricalMapPin>(
    `${PUBLIC_PROXY_PATHS.HISTORICAL_MAP_PINS}?timelineSlug=${encodePathSegment(trimmedSlug)}`,
  );
}

/** Tải ranh giới lãnh thổ theo `timelineSlug` từ client qua proxy /api-proxy. */
function fetchHistoricalMapTerritoriesClient(
  timelineSlug: string,
): Promise<PublicHistoricalMapTerritory[]> {
  const trimmedSlug = timelineSlug.trim();
  if (!trimmedSlug) return Promise.resolve([]);
  return fetchProxyListOrThrow<PublicHistoricalMapTerritory>(
    `${PUBLIC_PROXY_PATHS.HISTORICAL_MAP_TERRITORIES}?timelineSlug=${encodePathSegment(trimmedSlug)}`,
  );
}

/** Tải mũi tên diễn tiến theo `timelineSlug` từ client qua proxy /api-proxy. */
function fetchHistoricalMapRoutesClient(
  timelineSlug: string,
): Promise<PublicHistoricalMapRoute[]> {
  const trimmedSlug = timelineSlug.trim();
  if (!trimmedSlug) return Promise.resolve([]);
  return fetchProxyListOrThrow<PublicHistoricalMapRoute>(
    `${PUBLIC_PROXY_PATHS.HISTORICAL_MAP_ROUTES}?timelineSlug=${encodePathSegment(trimmedSlug)}`,
  );
}

/** Tải trọn bộ dữ liệu chi tiết 1 chiến dịch trên bản đồ kèm cache Map phía client. */
export async function fetchHistoricalMapCampaignBundleClient(
  timelineSlug: string,
): Promise<HistoricalMapCampaignBundle> {
  const trimmedSlug = timelineSlug.trim();
  if (!trimmedSlug) {
    return { timeline: null, pins: [], territories: [], routes: [] };
  }
  const cached = historicalMapCampaignCache.get(trimmedSlug);
  if (cached) return cached;

  const [timeline, pins, territories, routes] = await Promise.all([
    fetchTimelineClient(trimmedSlug),
    fetchHistoricalMapPinsClient(trimmedSlug),
    fetchHistoricalMapTerritoriesClient(trimmedSlug),
    fetchHistoricalMapRoutesClient(trimmedSlug),
  ]);

  const bundle: HistoricalMapCampaignBundle = { timeline, pins, territories, routes };
  historicalMapCampaignCache.set(trimmedSlug, bundle);
  return bundle;
}

/** Tải bộ câu hỏi Ôn nhanh bản đồ theo `topicSlug` từ client qua proxy /api-proxy (bóc vỏ { data }). */
export async function fetchHistoricalMapQuestionsClient(
  topicSlug: string,
): Promise<PublicMapQuickCheckResponse> {
  const trimmedSlug = topicSlug.trim();
  if (!trimmedSlug) {
    return { topicSlug: '', total: 0, questions: [] };
  }

  const payload = await fetchProxyJsonOrThrow<Partial<PublicMapQuickCheckResponse>>(
    `${PUBLIC_PROXY_PATHS.HISTORICAL_MAP_QUESTIONS}?topicSlug=${encodePathSegment(trimmedSlug)}`,
    { errorMessage: (status) => `HTTP ${status}: Failed to fetch map quick-check questions` },
  );
  if (!payload || !Array.isArray(payload.questions)) {
    throw new Error('Invalid map quick-check questions response');
  }

  return {
    topicSlug: typeof payload.topicSlug === 'string' ? payload.topicSlug : trimmedSlug,
    total: typeof payload.total === 'number' ? payload.total : payload.questions.length,
    questions: payload.questions,
  };
}

/** Chấm 1 câu hỏi Ôn nhanh bản đồ từ client qua proxy /api-proxy (bóc vỏ { data }). */
export async function checkHistoricalMapQuestionClient(
  questionId: string,
  answer: unknown,
): Promise<PublicMapQuickCheckResult> {
  const trimmedId = questionId.trim();
  if (!trimmedId) {
    throw new Error('Question id is required');
  }

  const payload = await postProxyJsonOrThrow<Partial<PublicMapQuickCheckResult>>(
    `${PUBLIC_PROXY_PATHS.HISTORICAL_MAP_QUESTIONS}/${encodePathSegment(trimmedId)}/check`,
    { answer },
    { errorMessage: (status) => `HTTP ${status}: Failed to check map quick-check question` },
  );
  if (
    !payload ||
    typeof payload.questionId !== 'string' ||
    typeof payload.isCorrect !== 'boolean'
  ) {
    throw new Error('Invalid map quick-check result response');
  }

  return {
    questionId: payload.questionId,
    isCorrect: payload.isCorrect,
    explanation: typeof payload.explanation === 'string' ? payload.explanation : null,
    correctOptionIds: Array.isArray(payload.correctOptionIds) ? payload.correctOptionIds : [],
    correctAnswer: typeof payload.correctAnswer === 'boolean' ? payload.correctAnswer : null,
  };
}
