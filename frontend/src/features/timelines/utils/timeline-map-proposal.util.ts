import type {
  TimelineMapPinItem,
  TimelineMapPinMetadata,
  TimelineMapRouteItem,
  TimelineMapTerritoryItem,
  UpsertTimelineMapPinInput,
} from '@/services/entities/topic.service';
import { TimelineMapPinKind } from '@/services/entities/topic.service';
import type { PinLinkedArticle } from '../components/TimelinePinFormCard';
import { normalizePinArticles } from './timeline-map-pins.util';

export const DRAFT_MAP_PIN_PREFIX = 'draft-pin-';
export const MAP_PROPOSAL_SAVED_MSG =
  'Đã lưu vào bản sửa chờ duyệt — bản công khai giữ nguyên.';

export interface PendingTimelineMapDraft {
  mapPins?: ReadonlyArray<Record<string, unknown>>;
  territories?: TimelineMapTerritoryItem[];
  routes?: TimelineMapRouteItem[];
}

export function isDraftMapPinId(id: string | null | undefined): boolean {
  return typeof id === 'string' && id.startsWith(DRAFT_MAP_PIN_PREFIX);
}

export function toProposalPinPayload(
  pin: TimelineMapPinItem,
): Record<string, unknown> {
  return {
    id: pin.id,
    title: pin.title,
    summary: pin.summary ?? null,
    latitude: pin.latitude,
    longitude: pin.longitude,
    pinKind: pin.pinKind,
    timelineNodeId: pin.timelineNodeId ?? pin.timelineNode?.id ?? null,
    articleId: pin.articleId ?? null,
    isPublished: pin.isPublished,
    displayOrder: pin.displayOrder,
    metadata: pin.metadata ?? null,
  };
}

export function toProposalPinsPayload(
  pins: readonly TimelineMapPinItem[],
): Record<string, unknown>[] {
  return pins.map(toProposalPinPayload);
}

function hydrateArticlesFromLookup(
  raw: Record<string, unknown>,
  articleLookup: Map<
    string,
    { id: string; title: string; slug: string; status?: TimelineMapPinItem['article'] extends infer A ? A extends { status?: infer S } ? S : never : never }
  >,
  fallbackPin: TimelineMapPinItem | undefined,
): TimelineMapPinItem['articles'] {
  const meta =
    raw.metadata && typeof raw.metadata === 'object' && !Array.isArray(raw.metadata)
      ? (raw.metadata as TimelineMapPinMetadata)
      : null;
  const ids = Array.isArray(meta?.articleIds)
    ? meta.articleIds.filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    : [];
  if (ids.length > 0) {
    const resolved = ids
      .map((id) => articleLookup.get(id))
      .filter((item): item is NonNullable<typeof item> => Boolean(item));
    if (resolved.length > 0) return resolved;
  }
  if (typeof raw.articleId === 'string' && articleLookup.has(raw.articleId)) {
    const matched = articleLookup.get(raw.articleId);
    return matched ? [matched] : [];
  }
  return fallbackPin?.articles ?? [];
}

function readNonEmptyString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function readFiniteNumber(value: unknown, fallback: number): number {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

function resolveDraftPinKind(
  rawKind: unknown,
  fallback: TimelineMapPinKind,
): TimelineMapPinKind {
  return typeof rawKind === 'string' &&
    (Object.values(TimelineMapPinKind) as string[]).includes(rawKind)
    ? (rawKind as TimelineMapPinKind)
    : fallback;
}

function mapRawDraftPin(
  raw: Record<string, unknown>,
  index: number,
  liveById: Map<string, TimelineMapPinItem>,
  nodeLookup: Map<string, NonNullable<TimelineMapPinItem['timelineNode']>>,
  articleLookup: Map<string, NonNullable<TimelineMapPinItem['article']>>,
): TimelineMapPinItem {
  const id = readNonEmptyString(raw.id) ?? `${DRAFT_MAP_PIN_PREFIX}${index}`;
  const fallbackPin = liveById.get(id);
  const timelineNodeId = readNonEmptyString(raw.timelineNodeId);
  const articleId = readNonEmptyString(raw.articleId);
  const articles = hydrateArticlesFromLookup(raw, articleLookup, fallbackPin);
  const article =
    (articleId ? articleLookup.get(articleId) : null) ??
    fallbackPin?.article ??
    articles?.[0] ??
    null;
  const timelineNode = timelineNodeId
    ? (nodeLookup.get(timelineNodeId) ?? fallbackPin?.timelineNode ?? null)
    : null;
  const metadata =
    raw.metadata && typeof raw.metadata === 'object' && !Array.isArray(raw.metadata)
      ? (raw.metadata as TimelineMapPinMetadata)
      : null;

  return {
    id,
    slug: fallbackPin?.slug ?? id,
    title: typeof raw.title === 'string' ? raw.title : (fallbackPin?.title ?? ''),
    summary: typeof raw.summary === 'string' ? raw.summary : null,
    latitude: readFiniteNumber(raw.latitude, fallbackPin?.latitude ?? 0),
    longitude: readFiniteNumber(raw.longitude, fallbackPin?.longitude ?? 0),
    pinKind: resolveDraftPinKind(
      raw.pinKind,
      fallbackPin?.pinKind ?? TimelineMapPinKind.LANDMARK,
    ),
    topicId: fallbackPin?.topicId ?? null,
    timelineId: fallbackPin?.timelineId ?? null,
    timelineNodeId,
    timelineNode,
    articleId,
    article,
    articles,
    isPublished:
      typeof raw.isPublished === 'boolean'
        ? raw.isPublished
        : (fallbackPin?.isPublished ?? true),
    displayOrder:
      typeof raw.displayOrder === 'number' ? raw.displayOrder : index + 1,
    metadata,
  };
}

function buildLivePinLookups(livePins: readonly TimelineMapPinItem[]) {
  const liveById = new Map(livePins.map((p) => [p.id, p]));
  const nodeLookup = new Map<string, NonNullable<TimelineMapPinItem['timelineNode']>>();
  const articleLookup = new Map<string, NonNullable<TimelineMapPinItem['article']>>();
  for (const pin of livePins) {
    if (pin.timelineNode?.id) {
      nodeLookup.set(pin.timelineNode.id, pin.timelineNode);
    }
    if (pin.article?.id) {
      articleLookup.set(pin.article.id, pin.article);
    }
    for (const art of pin.articles ?? []) {
      if (art.id) articleLookup.set(art.id, art);
    }
  }
  return { liveById, nodeLookup, articleLookup };
}

export function overlayPendingMapDraft(params: {
  livePins: TimelineMapPinItem[];
  liveTerritories: TimelineMapTerritoryItem[];
  liveRoutes: TimelineMapRouteItem[];
  draft: PendingTimelineMapDraft | null | undefined;
}): {
  pins: TimelineMapPinItem[];
  territories: TimelineMapTerritoryItem[];
  routes: TimelineMapRouteItem[];
} {
  const { livePins, liveTerritories, liveRoutes, draft } = params;
  if (!draft) {
    return {
      pins: livePins,
      territories: liveTerritories,
      routes: liveRoutes,
    };
  }

  let pins = livePins;
  if (Array.isArray(draft.mapPins)) {
    const { liveById, nodeLookup, articleLookup } = buildLivePinLookups(livePins);
    pins = draft.mapPins.map((raw, idx) =>
      mapRawDraftPin(raw, idx, liveById, nodeLookup, articleLookup),
    );
  }

  return {
    pins,
    territories: Array.isArray(draft.territories)
      ? draft.territories
      : liveTerritories,
    routes: Array.isArray(draft.routes) ? draft.routes : liveRoutes,
  };
}

export function buildOptimisticPinItem(params: {
  timelineId: string;
  existing: TimelineMapPinItem | null;
  payload: UpsertTimelineMapPinInput;
  linkedArticles: readonly PinLinkedArticle[];
  displayOrder: number;
}): TimelineMapPinItem {
  const { timelineId, existing, payload, linkedArticles, displayOrder } = params;
  const normalizedArticles = normalizePinArticles(linkedArticles);
  const articleSummaries = normalizedArticles.map((art) => ({
    id: art.id,
    title: art.title,
    slug:
      existing?.articles?.find((item) => item.id === art.id)?.slug ?? art.id,
    ...(art.status ? { status: art.status } : {}),
  }));
  const id = existing?.id ?? `${DRAFT_MAP_PIN_PREFIX}${crypto.randomUUID()}`;
  const timelineNodeId = payload.timelineNodeId ?? null;
  const nextNode =
    timelineNodeId && existing?.timelineNode?.id === timelineNodeId
      ? existing.timelineNode
      : null;

  return {
    id,
    slug: existing?.slug ?? id,
    title: payload.title,
    summary: payload.summary ?? null,
    latitude: payload.latitude,
    longitude: payload.longitude,
    pinKind: payload.pinKind ?? existing?.pinKind ?? TimelineMapPinKind.LANDMARK,
    topicId: existing?.topicId ?? null,
    timelineId,
    timelineNodeId,
    timelineNode: nextNode,
    articleId: articleSummaries[0]?.id ?? null,
    article: articleSummaries[0] ?? null,
    articles: articleSummaries,
    isPublished: payload.isPublished ?? existing?.isPublished ?? true,
    displayOrder: payload.displayOrder ?? existing?.displayOrder ?? displayOrder,
    metadata: payload.metadata ?? null,
  };
}
