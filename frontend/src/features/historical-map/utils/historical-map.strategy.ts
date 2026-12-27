import { MapPinKind } from '@/features/lessons/types/block-builder.types';
import {
  PUBLIC_ROUTES,
  type PublicHistoricalMapPin,
  type PublicHistoricalMapPinMetadata,
  type PublicHistoricalMapTerritory,
  type PublicTimeline,
  type PublicTimelineNodeArticle,
} from '@/services/public/public-content.service';
import type { GeoJsonBounds } from './territory-geojson.util';
import {
  AtlasEra,
  AtlasPinCategory,
  AtlasScope,
  HISTORICAL_ATLAS_SEEDS,
  type AtlasPinSeed,
} from '../data/historical-map-atlas.data';

export const ATLAS_YEAR_MAX = 2025;

export function formatHistoricalYear(year: number): string {
  if (year < 0) return `${Math.abs(year)} TCN`;
  if (year === 0) return 'Năm 1';
  return `Năm ${year}`;
}

export const ATLAS_VIEWPORTS: Readonly<
  Record<AtlasScope, { lat: number; lng: number; zoom: number }>
> = {
  [AtlasScope.ALL]: { lat: 19.5, lng: 78.0, zoom: 3 },
  [AtlasScope.VIETNAM]: { lat: 16.05, lng: 106.8, zoom: 6 },
  [AtlasScope.WORLD]: { lat: 26.0, lng: 56.0, zoom: 3 },
};

export enum PinArticleListMode {
  PIN_LINKED = 'PIN_LINKED',
  TOPIC_FALLBACK = 'TOPIC_FALLBACK',
}

export interface ResolvedPinArticlesResult {
  readonly mode: PinArticleListMode;
  readonly items: readonly PublicTimelineNodeArticle[];
}

export interface ResolvedAtlasPin extends AtlasPinSeed {
  readonly id: string;
  readonly nodeCount: number;
  readonly articleCount: number;
  readonly timelineNodeId: string | null;
  readonly timelineNodeTitle: string | null;
  readonly articleTitle?: string | null;
  readonly linkedArticles: readonly PublicTimelineNodeArticle[];
  readonly previewArticles: readonly PublicTimelineNodeArticle[];
  readonly timelineHref: string | null;
  readonly articleHref: string | null;
  readonly searchHref: string;
  readonly isPublishedInDb: boolean;
  readonly metadata: PublicHistoricalMapPinMetadata | null;
}

export interface TimelineMapSummary {
  readonly slug: string;
  readonly title: string;
  readonly pinCount: number;
  readonly territoryCount: number;
  readonly nodeCount: number;
  readonly timeline: PublicTimeline | null;
}

export interface CampaignNodeStop {
  readonly id: string;
  readonly title: string;
  readonly dateLabel: string;
  readonly summary: string | null;
  readonly pinCount: number;
  readonly territoryCount: number;
  readonly hasMapData: boolean;
  readonly articles: readonly PublicTimelineNodeArticle[];
}

export interface AtlasFilterState {
  readonly scope: AtlasScope;
  readonly era: AtlasEra;
  readonly category: AtlasPinCategory;
  readonly query: string;
  readonly yearFilterEnabled?: boolean;
  readonly selectedYear?: number;
}

const DB_PIN_KIND_PROVINCE = 'PROVINCE';
const WORLD_SLUG_PREFIX = 'the-gioi-';
const VIETNAM_SLUG_PREFIXES = ['lich-su-', 'diem-'] as const;
const SEARCH_SEGMENT_SPLIT_REGEX = /,|\s*–\s*|\s+-\s+/;
const GENERIC_GEO_PREFIX_REGEX =
  /^(?:Chiến khu|Thị xã|Thành phố|Huyện|Quận|Tỉnh|Căn cứ|Quảng trường)\s+/iu;

export function buildConciseSearchQuery(title: string): string {
  const trimmed = title.trim();
  if (!trimmed) return '';
  const firstSegment = trimmed.split(SEARCH_SEGMENT_SPLIT_REGEX)[0]?.trim() ?? trimmed;
  const stripped = firstSegment.replace(GENERIC_GEO_PREFIX_REGEX, '').trim();
  return stripped || firstSegment;
}

function normalizePinKind(value: string, fallbackKind?: MapPinKind): MapPinKind {
  switch (value) {
    case MapPinKind.CAPITAL:
      return MapPinKind.CAPITAL;
    case MapPinKind.BATTLE:
      return MapPinKind.BATTLE;
    case MapPinKind.HERITAGE:
      return MapPinKind.HERITAGE;
    case DB_PIN_KIND_PROVINCE:
      return fallbackKind ?? MapPinKind.PROVINCE;
    default:
      return MapPinKind.LANDMARK;
  }
}

export function inferAtlasScope(
  pin: Pick<PublicHistoricalMapPin, 'slug' | 'topicSlug' | 'latitude' | 'longitude'>,
): AtlasScope.VIETNAM | AtlasScope.WORLD {
  if (pin.slug.startsWith(WORLD_SLUG_PREFIX)) return AtlasScope.WORLD;
  if (
    pin.topicSlug?.startsWith('lich-su-') ||
    VIETNAM_SLUG_PREFIXES.some((prefix) => pin.slug.startsWith(prefix))
  ) {
    return AtlasScope.VIETNAM;
  }
  const inVietnamBox =
    pin.latitude >= 8 &&
    pin.latitude <= 24 &&
    pin.longitude >= 102 &&
    pin.longitude <= 118;
  return inVietnamBox ? AtlasScope.VIETNAM : AtlasScope.WORLD;
}

export function inferAtlasEra(startYear: number | null): Exclude<AtlasEra, AtlasEra.ALL> {
  if (startYear === null) return AtlasEra.MEDIEVAL;
  if (startYear < -1000) return AtlasEra.PREHISTORIC;
  if (startYear <= 500) return AtlasEra.ANCIENT;
  if (startYear <= 1800) return AtlasEra.MEDIEVAL;
  if (startYear <= 1945) return AtlasEra.MODERN;
  return AtlasEra.CONTEMPORARY;
}

export function inferAtlasCategory(
  pinKind: string,
  scope: AtlasScope.VIETNAM | AtlasScope.WORLD,
): Exclude<AtlasPinCategory, AtlasPinCategory.ALL> {
  if (pinKind === DB_PIN_KIND_PROVINCE) return AtlasPinCategory.PROVINCE;
  if (scope === AtlasScope.WORLD) return AtlasPinCategory.WORLD_CIVILIZATION;
  switch (pinKind) {
    case MapPinKind.CAPITAL:
      return AtlasPinCategory.CAPITAL;
    case MapPinKind.BATTLE:
      return AtlasPinCategory.BATTLE;
    case MapPinKind.HERITAGE:
      return AtlasPinCategory.HERITAGE;
    default:
      return AtlasPinCategory.HERITAGE;
  }
}

function dbPinToSeed(
  pin: PublicHistoricalMapPin,
  fallbackBySlug: ReadonlyMap<string, AtlasPinSeed>,
): AtlasPinSeed {
  const fallback = fallbackBySlug.get(pin.slug);
  const scope = inferAtlasScope(pin);
  const timeLabel = pin.metadata?.timeLabel?.trim() || null;
  const parsedYear = timeLabel ? parseDateTextParts(timeLabel)?.year ?? null : null;
  const era = inferAtlasEra(parsedYear);
  const category = inferAtlasCategory(pin.pinKind, scope);

  return {
    slug: pin.slug,
    title: pin.title,
    subtitle: fallback?.subtitle ?? '',
    summary: pin.summary ?? fallback?.summary ?? '',
    lat: pin.latitude,
    lng: pin.longitude,
    scope,
    era,
    category,
    pinKind: normalizePinKind(pin.pinKind, fallback?.pinKind),
    dateText: timeLabel ?? '',
    startYear: parsedYear ?? fallback?.startYear ?? null,
    endYear: fallback?.endYear ?? null,
    regionLabel: fallback?.regionLabel ?? (scope === AtlasScope.WORLD ? 'Thế giới' : 'Việt Nam'),
    topicSlug: pin.topicSlug ?? undefined,
    timelineSlug: pin.timelineSlug ?? undefined,
    articleSlug: pin.articleSlug ?? undefined,
    searchQuery: fallback?.searchQuery ?? pin.title,
  };
}

function normalizeCoverImageUrl(url: string | null | undefined): string | null {
  const trimmed = url?.trim();
  return trimmed ? trimmed : null;
}

function hydratePinLinkedArticles(
  dbPin: PublicHistoricalMapPin | undefined,
  seed: AtlasPinSeed,
  previewArticles: readonly PublicTimelineNodeArticle[],
): readonly PublicTimelineNodeArticle[] {
  const rawLinked = dbPin?.linkedArticles;
  if (!rawLinked?.length) return [];

  const previewBySlug = new Map(previewArticles.map((article) => [article.slug, article]));
  const seenSlugs = new Set<string>();
  const resolved: PublicTimelineNodeArticle[] = [];

  for (const item of rawLinked) {
    const slug = item.slug?.trim();
    if (!slug || seenSlugs.has(slug)) continue;
    seenSlugs.add(slug);

    const matchedPreview = previewBySlug.get(slug);
    const fallbackTitle = item.title?.trim() || slug;
    const itemCover = normalizeCoverImageUrl(item.coverImageUrl);
    if (matchedPreview) {
      const resolvedCover =
        normalizeCoverImageUrl(matchedPreview.coverImageUrl) ?? itemCover;
      resolved.push({
        ...matchedPreview,
        title: matchedPreview.title?.trim() || fallbackTitle,
        coverImageUrl: resolvedCover,
      });
    } else {
      resolved.push({
        id: item.id,
        slug,
        title: fallbackTitle,
        summary: seed.summary?.trim() || null,
        coverImageUrl: itemCover,
        dateText: seed.dateText?.trim() || null,
        startYear: seed.startYear ?? null,
        endYear: seed.endYear ?? null,
        category: null,
      });
    }
  }

  return resolved;
}

function shouldReplaceTopicDefault(
  existing: PublicTimeline | undefined,
  candidate: PublicTimeline,
): boolean {
  if (!existing) return true;
  const existingOrder = existing.displayOrder ?? Number.POSITIVE_INFINITY;
  const candidateOrder = candidate.displayOrder ?? Number.POSITIVE_INFINITY;
  return candidateOrder < existingOrder;
}

export function resolveAtlasPins(
  timelines: readonly PublicTimeline[],
  dbPins?: readonly PublicHistoricalMapPin[],
  fallbackSeeds: readonly AtlasPinSeed[] = HISTORICAL_ATLAS_SEEDS,
): ResolvedAtlasPin[] {
  const bySlug = new Map<string, PublicTimeline>();
  const byTopicSlug = new Map<string, PublicTimeline>();
  const fallbackBySlug = new Map(fallbackSeeds.map((seed) => [seed.slug, seed]));

  for (const tl of timelines) {
    bySlug.set(tl.slug, tl);
    const topicSlug = tl.topic?.slug;
    if (topicSlug && shouldReplaceTopicDefault(byTopicSlug.get(topicSlug), tl)) {
      byTopicSlug.set(topicSlug, tl);
    }
  }

  const useDb = Array.isArray(dbPins) && dbPins.length > 0;
  const activeSeeds = useDb
    ? dbPins.map((pin) => dbPinToSeed(pin, fallbackBySlug))
    : fallbackSeeds;

  return activeSeeds.map((seed, idx) => {
    const dbPin = useDb ? dbPins[idx] : undefined;
    const matchedTl =
      (seed.timelineSlug ? bySlug.get(seed.timelineSlug) : undefined) ??
      (seed.topicSlug ? byTopicSlug.get(seed.topicSlug) : undefined);

    const previewArticles = matchedTl?.previewArticles?.slice(0, 5) ?? [];
    const linkedArticles = hydratePinLinkedArticles(dbPin, seed, previewArticles);
    const nodeCount = matchedTl?.nodes?.length ?? dbPin?.timelineNodeCount ?? 0;
    const articleCount =
      matchedTl?.totalTopicArticles ?? previewArticles.length;

    const searchTerm = buildConciseSearchQuery(seed.searchQuery || seed.title);
    return {
      ...seed,
      id: seed.slug,
      nodeCount,
      articleCount,
      timelineNodeId: dbPin?.timelineNodeId ?? null,
      timelineNodeTitle: dbPin?.timelineNodeTitle ?? null,
      articleTitle: dbPin?.articleTitle ?? null,
      linkedArticles,
      previewArticles,
      timelineHref: matchedTl
        ? PUBLIC_ROUTES.TIMELINE(matchedTl.slug)
        : dbPin?.timelineSlug
          ? PUBLIC_ROUTES.TIMELINE(dbPin.timelineSlug)
          : null,
      articleHref: seed.articleSlug ? PUBLIC_ROUTES.ARTICLE(seed.articleSlug) : null,
      searchHref: `${PUBLIC_ROUTES.ARTICLES}?q=${encodeURIComponent(searchTerm)}`,
      isPublishedInDb: Boolean(
        matchedTl || dbPin?.timelineSlug || dbPin?.articleSlug || linkedArticles.length > 0,
      ),
      metadata: dbPin?.metadata ?? null,
    };
  });
}

export function filterAtlasPins(
  pins: readonly ResolvedAtlasPin[],
  filter: AtlasFilterState,
): ResolvedAtlasPin[] {
  const q = filter.query.trim().toLowerCase();
  const checkYear =
    Boolean(filter.yearFilterEnabled) && typeof filter.selectedYear === 'number';
  const targetYear = filter.selectedYear ?? ATLAS_YEAR_MAX;

  return pins.filter((pin) => {
    if (filter.scope !== AtlasScope.ALL && pin.scope !== filter.scope) return false;
    if (filter.era !== AtlasEra.ALL && pin.era !== filter.era) return false;
    if (filter.category !== AtlasPinCategory.ALL && pin.category !== filter.category) return false;
    if (checkYear && pin.startYear !== null) {
      const end = pin.endYear ?? ATLAS_YEAR_MAX;
      if (targetYear < pin.startYear || targetYear > end) return false;
    }
    if (q) {
      const hay = `${pin.title} ${pin.subtitle} ${pin.summary} ${pin.regionLabel} ${pin.dateText}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function formatNodeDateLabel(node: {
  dateText?: string | null;
  year?: number | null;
  month?: number | null;
  day?: number | null;
}): string {
  if (node.dateText?.trim()) return node.dateText.trim();
  const parts: string[] = [];
  if (typeof node.day === 'number') parts.push(String(node.day));
  if (typeof node.month === 'number') parts.push(String(node.month));
  if (typeof node.year === 'number') {
    parts.push(node.year < 0 ? `${Math.abs(node.year)} TCN` : String(node.year));
  }
  return parts.join('/');
}

/**
 * Lấy danh sách các Timeline đã có ghim/ranh giới riêng (chỉ tính các timeline
 * có ít nhất 1 vùng lãnh thổ hoặc >= 2 ghim, hoặc gắn timelineNodeId) để hiển thị
 * nổi bật trong chế độ "Chiến dịch / Dòng thời gian".
 */
export function extractTimelinesWithMapData(
  timelines: readonly PublicTimeline[],
  mapPins: readonly PublicHistoricalMapPin[],
  mapTerritories: readonly PublicHistoricalMapTerritory[],
): TimelineMapSummary[] {
  const tlBySlug = new Map(timelines.map((tl) => [tl.slug, tl]));
  const stats = new Map<
    string,
    { pinCount: number; territoryCount: number; hasNodeLink: boolean; fallbackTitle: string }
  >();

  for (const pin of mapPins) {
    const slug = pin.timelineSlug;
    if (!slug) continue;
    const entry = stats.get(slug) ?? {
      pinCount: 0,
      territoryCount: 0,
      hasNodeLink: false,
      fallbackTitle: tlBySlug.get(slug)?.title ?? slug,
    };
    entry.pinCount += 1;
    if (pin.timelineNodeId) entry.hasNodeLink = true;
    stats.set(slug, entry);
  }

  for (const terr of mapTerritories) {
    const slug = terr.timelineSlug;
    if (!slug) continue;
    const entry = stats.get(slug) ?? {
      pinCount: 0,
      territoryCount: 0,
      hasNodeLink: false,
      fallbackTitle: terr.timelineTitle || slug,
    };
    entry.territoryCount += 1;
    if (terr.timelineNodeId) entry.hasNodeLink = true;
    stats.set(slug, entry);
  }

  const summaries: TimelineMapSummary[] = [];
  for (const [slug, s] of stats.entries()) {
    if (!s.hasNodeLink && s.territoryCount === 0 && s.pinCount < 2) continue;
    const tl = tlBySlug.get(slug) ?? null;
    summaries.push({
      slug,
      title: tl?.title ?? s.fallbackTitle,
      pinCount: s.pinCount,
      territoryCount: s.territoryCount,
      nodeCount: tl?.nodes?.length ?? 0,
      timeline: tl,
    });
  }

  return summaries.sort(
    (a, b) =>
      b.territoryCount * 10 + b.pinCount - (a.territoryCount * 10 + a.pinCount) ||
      a.title.localeCompare(b.title, 'vi'),
  );
}

const CHRONO_YEAR_WEIGHT = 512;
const CHRONO_MONTH_WEIGHT = 32;
const DMY_DATE_REGEX = /(\d{1,2})\s*(?:[–-]\s*\d{1,2})?\s*[/.-]\s*(\d{1,2})\s*[/.-]\s*(\d{1,4})/;
const MY_DATE_REGEX = /(\d{1,2})\s*[/.-]\s*(\d{3,4})/;
const YEAR_DATE_REGEX = /(-?\d{1,4})/;
const BCE_MARKER_REGEX = /\b(?:TCN|BCE|BC)\b/i;

const toSignedYear = (raw: string, isBce: boolean): number =>
  isBce ? -Math.abs(Number(raw)) : Number(raw);

const isValidDayMonth = (day: number, month: number): boolean =>
  month >= 1 && month <= 12 && day >= 1 && day <= 31;

const finiteOr = (value: number | null | undefined, fallback: number): number =>
  typeof value === 'number' && Number.isFinite(value) ? value : fallback;

function parseDateTextParts(
  dateText: string,
): { year: number; month: number; day: number } | null {
  const trimmed = dateText.trim();
  if (!trimmed) return null;
  const isBce = BCE_MARKER_REGEX.test(trimmed);

  const dmy = DMY_DATE_REGEX.exec(trimmed);
  if (dmy) {
    const day = Number(dmy[1]);
    const month = Number(dmy[2]);
    if (isValidDayMonth(day, month)) {
      return { year: toSignedYear(dmy[3], isBce), month, day };
    }
  }
  const my = MY_DATE_REGEX.exec(trimmed);
  if (my && isValidDayMonth(1, Number(my[1]))) {
    return { year: toSignedYear(my[2], isBce), month: Number(my[1]), day: 0 };
  }
  const yearMatch = YEAR_DATE_REGEX.exec(trimmed);
  return yearMatch ? { year: toSignedYear(yearMatch[1], isBce), month: 0, day: 0 } : null;
}

export function extractChronologicalKey(node: {
  year?: number | null;
  month?: number | null;
  day?: number | null;
  dateText?: string | null;
}): number {
  const parsed = node.dateText ? parseDateTextParts(node.dateText) : null;
  if (typeof node.year === 'number' && Number.isFinite(node.year)) {
    const month = finiteOr(node.month, parsed?.month ?? 0);
    const day = finiteOr(node.day, parsed?.day ?? 0);
    return node.year * CHRONO_YEAR_WEIGHT + month * CHRONO_MONTH_WEIGHT + day;
  }
  if (!parsed) return Number.POSITIVE_INFINITY;
  return parsed.year * CHRONO_YEAR_WEIGHT + parsed.month * CHRONO_MONTH_WEIGHT + parsed.day;
}

function extractTimelineNodeArticles(node: {
  article?: PublicTimelineNodeArticle | null;
  articles?: readonly PublicTimelineNodeArticle[] | null;
}): readonly PublicTimelineNodeArticle[] {
  const candidates: PublicTimelineNodeArticle[] = [];
  if (Array.isArray(node.articles)) {
    candidates.push(...node.articles);
  }
  if (node.article) {
    candidates.push(node.article);
  }
  const seenSlugs = new Set<string>();
  const result: PublicTimelineNodeArticle[] = [];
  for (const item of candidates) {
    const slug = item.slug?.trim();
    if (!slug || seenSlugs.has(slug)) continue;
    seenSlugs.add(slug);
    result.push(item);
  }
  return result;
}

export function buildCampaignNodeStops(
  timeline: PublicTimeline | null,
  pins: readonly ResolvedAtlasPin[],
  territories: readonly PublicHistoricalMapTerritory[],
): CampaignNodeStop[] {
  if (!timeline?.nodes?.length) return [];
  const pinCounts = new Map<string, number>();
  const terrCounts = new Map<string, number>();

  for (const pin of pins) {
    if (pin.timelineNodeId) {
      pinCounts.set(pin.timelineNodeId, (pinCounts.get(pin.timelineNodeId) ?? 0) + 1);
    }
  }
  for (const terr of territories) {
    if (terr.timelineNodeId) {
      terrCounts.set(terr.timelineNodeId, (terrCounts.get(terr.timelineNodeId) ?? 0) + 1);
    }
  }

  return timeline.nodes.map((node) => {
    const pinCount = pinCounts.get(node.id) ?? 0;
    const territoryCount = terrCounts.get(node.id) ?? 0;
    return {
      id: node.id,
      title: node.title,
      dateLabel: formatNodeDateLabel(node),
      summary: node.description ?? null,
      pinCount,
      territoryCount,
      hasMapData: pinCount > 0 || territoryCount > 0,
      articles: extractTimelineNodeArticles(node),
    };
  });
}

export function computePointsBounds(
  points: readonly { lat: number; lng: number }[],
): GeoJsonBounds | null {
  if (points.length === 0) return null;
  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;
  for (const pt of points) {
    if (pt.lat < minLat) minLat = pt.lat;
    if (pt.lat > maxLat) maxLat = pt.lat;
    if (pt.lng < minLng) minLng = pt.lng;
    if (pt.lng > maxLng) maxLng = pt.lng;
  }
  const latSpan = maxLat - minLat;
  const lngSpan = maxLng - minLng;
  const padLat = points.length === 1 ? 0.4 : Math.max(0.015, latSpan * 0.25);
  const padLng = points.length === 1 ? 0.5 : Math.max(0.015, lngSpan * 0.25);
  return [
    [Number((minLat - padLat).toFixed(4)), Number((minLng - padLng).toFixed(4))],
    [Number((maxLat + padLat).toFixed(4)), Number((maxLng + padLng).toFixed(4))],
  ];
}

const ARTICLE_HREF_PREFIX = `${PUBLIC_ROUTES.ARTICLES}/`;
const MAX_TOPIC_FALLBACK_ARTICLES = 3;

function extractSlugFromArticleHref(articleHref: string | null | undefined): string | null {
  const trimmed = articleHref?.trim();
  if (!trimmed) return null;
  const cleanPath = trimmed.split(/[?#]/)[0] ?? '';
  if (!cleanPath.startsWith(ARTICLE_HREF_PREFIX)) return null;
  const rawSlug = cleanPath.slice(ARTICLE_HREF_PREFIX.length).replace(/\/+$/, '');
  if (!rawSlug) return null;
  try {
    return decodeURIComponent(rawSlug).trim() || null;
  } catch {
    return rawSlug;
  }
}

export function resolvePinRoleLabel(
  pin: Pick<ResolvedAtlasPin, 'metadata'>,
): string | null {
  const value = pin.metadata?.roleLabel?.trim();
  return value ? value : null;
}

export function resolvePinTimeLabel(
  pin: Pick<ResolvedAtlasPin, 'metadata' | 'dateText'>,
  activeNodeStop?: Pick<CampaignNodeStop, 'dateLabel'> | null,
): string | null {
  const fromMeta = pin.metadata?.timeLabel?.trim();
  if (fromMeta) return fromMeta;
  const fromPin = pin.dateText?.trim();
  if (fromPin) return fromPin;
  const fromNode = activeNodeStop?.dateLabel?.trim();
  if (fromNode) return fromNode;
  return null;
}

function buildLegacyLinkedArticle(
  pin: ResolvedAtlasPin,
  linkedSlug: string,
): PublicTimelineNodeArticle {
  const matchedPreview = pin.previewArticles.find((article) => article.slug === linkedSlug);
  const fallbackTitle = pin.articleTitle?.trim() || pin.title.trim() || linkedSlug;
  if (matchedPreview) {
    return {
      ...matchedPreview,
      title: matchedPreview.title?.trim() || fallbackTitle,
    };
  }
  return {
    slug: linkedSlug,
    title: fallbackTitle,
    summary: pin.summary?.trim() || null,
    coverImageUrl: null,
    dateText: pin.dateText?.trim() || null,
    startYear: pin.startYear ?? null,
    endYear: pin.endYear ?? null,
    category: null,
  };
}

export function resolvePinArticles(pin: ResolvedAtlasPin): ResolvedPinArticlesResult {
  if (pin.linkedArticles.length > 0) {
    return {
      mode: PinArticleListMode.PIN_LINKED,
      items: pin.linkedArticles,
    };
  }

  const linkedSlug =
    extractSlugFromArticleHref(pin.articleHref) ?? (pin.articleSlug?.trim() || null);

  if (linkedSlug) {
    return {
      mode: PinArticleListMode.PIN_LINKED,
      items: [buildLegacyLinkedArticle(pin, linkedSlug)],
    };
  }

  return {
    mode: PinArticleListMode.TOPIC_FALLBACK,
    items: pin.previewArticles.slice(0, MAX_TOPIC_FALLBACK_ARTICLES),
  };
}

export interface MergedPinAndNodeArticlesResult extends ResolvedPinArticlesResult {
  readonly hasNodeArticles: boolean;
  readonly pinDirectItems: readonly PublicTimelineNodeArticle[];
  readonly nodeOnlyItems: readonly PublicTimelineNodeArticle[];
}

function appendOrEnrichArticle(
  items: PublicTimelineNodeArticle[],
  indexBySlug: Map<string, number>,
  article: PublicTimelineNodeArticle,
): boolean {
  const slug = article.slug?.trim();
  if (!slug) return false;

  const candidateCover = normalizeCoverImageUrl(article.coverImageUrl);
  const existingIndex = indexBySlug.get(slug);
  if (existingIndex !== undefined) {
    const existing = items[existingIndex];
    if (existing && !normalizeCoverImageUrl(existing.coverImageUrl) && candidateCover) {
      items[existingIndex] = { ...existing, coverImageUrl: candidateCover };
    }
    return false;
  }

  indexBySlug.set(slug, items.length);
  items.push(
    article.coverImageUrl === candidateCover
      ? article
      : { ...article, coverImageUrl: candidateCover },
  );
  return true;
}

export function mergePinAndNodeArticles(
  pin: ResolvedAtlasPin,
  nodeArticles?: readonly PublicTimelineNodeArticle[],
): MergedPinAndNodeArticlesResult {
  const pinResolved = resolvePinArticles(pin);
  const directPinItems =
    pinResolved.mode === PinArticleListMode.PIN_LINKED ? pinResolved.items : [];
  const validNodeItems = Array.isArray(nodeArticles) ? nodeArticles : [];

  if (directPinItems.length === 0 && validNodeItems.length === 0) {
    return {
      ...pinResolved,
      hasNodeArticles: false,
      pinDirectItems: [],
      nodeOnlyItems: [],
    };
  }

  const indexBySlug = new Map<string, number>();
  const items: PublicTimelineNodeArticle[] = [];
  const pinDirectItems: PublicTimelineNodeArticle[] = [];
  const nodeOnlyItems: PublicTimelineNodeArticle[] = [];
  let hasNodeArticles = false;

  for (const article of directPinItems) {
    if (appendOrEnrichArticle(items, indexBySlug, article)) {
      pinDirectItems.push(items[items.length - 1]);
    }
  }

  for (const article of validNodeItems) {
    if (appendOrEnrichArticle(items, indexBySlug, article)) {
      hasNodeArticles = true;
      nodeOnlyItems.push(items[items.length - 1]);
    }
  }

  // Đồng bộ coverImageUrl nếu bản ghi của node đã làm giàu ảnh cho bản ghi của pin
  for (let i = 0; i < pinDirectItems.length; i += 1) {
    const idx = indexBySlug.get(pinDirectItems[i].slug);
    if (idx !== undefined) {
      pinDirectItems[i] = items[idx];
    }
  }

  return {
    mode: PinArticleListMode.PIN_LINKED,
    items,
    hasNodeArticles,
    pinDirectItems,
    nodeOnlyItems,
  };
}

const MAX_SHORT_YEAR_LABEL_LEN = 11;
const SHORT_CENTURY_RANGE_REGEX =
  /Thế\s*kỷ\s*([IVX]+)\s*(?:[–-]\s*([IVX]+))?\s*(TCN|BCE|BC)?/i;
const SHORT_YEAR_RANGE_REGEX =
  /\b(\d{3,4})\s*[–-]\s*(?:\d{1,2}\s*[/.-]\s*)?(\d{3,4})\b/;
const SHORT_MONTH_YEAR_RANGE_REGEX =
  /\b\d{1,2}\s*[/.-]\s*(\d{3,4})\s*[–-]\s*\d{1,2}\s*[/.-]\s*(\d{3,4})\b/;
const SHORT_BCE_YEAR_REGEX = /\b(\d{1,4})\s*(TCN|BCE|BC)\b/i;
const SHORT_SINGLE_YEAR_REGEX = /\b(\d{3,4})\b/;

export function extractShortYearLabel(dateLabel: string): string {
  const trimmed = dateLabel.trim();
  if (!trimmed) return '';

  const centuryMatch = SHORT_CENTURY_RANGE_REGEX.exec(trimmed);
  if (centuryMatch) {
    const start = centuryMatch[1].toUpperCase();
    const end = centuryMatch[2]?.toUpperCase();
    const bce = centuryMatch[3] ? ' TCN' : '';
    const candidate = end ? `TK ${start}–${end}${bce}` : `TK ${start}${bce}`;
    return candidate.slice(0, MAX_SHORT_YEAR_LABEL_LEN).trim();
  }

  const monthYearRange = SHORT_MONTH_YEAR_RANGE_REGEX.exec(trimmed);
  if (monthYearRange) {
    return monthYearRange[1] === monthYearRange[2]
      ? monthYearRange[1]
      : `${monthYearRange[1]}–${monthYearRange[2]}`;
  }

  const yearRange = SHORT_YEAR_RANGE_REGEX.exec(trimmed);
  if (yearRange) {
    return yearRange[1] === yearRange[2]
      ? yearRange[1]
      : `${yearRange[1]}–${yearRange[2]}`;
  }

  const bceYear = SHORT_BCE_YEAR_REGEX.exec(trimmed);
  if (bceYear) {
    return `${bceYear[1]} TCN`.slice(0, MAX_SHORT_YEAR_LABEL_LEN).trim();
  }

  const singleYear = SHORT_SINGLE_YEAR_REGEX.exec(trimmed);
  if (singleYear) {
    return singleYear[1];
  }

  return trimmed.length <= MAX_SHORT_YEAR_LABEL_LEN
    ? trimmed
    : trimmed.slice(0, MAX_SHORT_YEAR_LABEL_LEN - 1).trimEnd() + '…';
}

export function shouldShowTimelineTickLabel(
  idx: number,
  total: number,
  isActive: boolean,
  maxLabels: number,
): boolean {
  if (total <= 0 || idx < 0 || idx >= total) return false;
  if (isActive || idx === 0 || idx === total - 1) return true;
  if (total <= maxLabels) return true;
  const safeMax = Math.max(2, maxLabels);
  const step = Math.ceil((total - 1) / (safeMax - 1));
  return idx % step === 0 && total - 1 - idx >= Math.max(1, Math.floor(step / 2));
}

const DAY_MONTH_SLASH_REGEX = /\b(\d{1,2})\s*\/\s*(\d{1,2})\s*\/\s*\d{3,4}\b/;
const MONTH_ONLY_VI_REGEX = /(?:tháng|t)\s*(\d{1,2})\s*(?:\/\s*\d{3,4})?/i;

function extractShortDayMonthLabel(dateLabel: string): string {
  const trimmed = dateLabel.trim();
  if (!trimmed) return '';
  const dmMatch = DAY_MONTH_SLASH_REGEX.exec(trimmed);
  if (dmMatch) {
    return `${Number(dmMatch[1])}/${Number(dmMatch[2])}`;
  }
  const monthMatch = MONTH_ONLY_VI_REGEX.exec(trimmed);
  if (monthMatch) {
    return `T${Number(monthMatch[1])}`;
  }
  return extractShortYearLabel(trimmed);
}

/** Tạo nhãn ngắn cho từng mốc trên thanh dòng thời gian (cùng 1 năm thì hiện ngày/tháng). */
export function buildTimelineTickLabels(
  stops: readonly Pick<CampaignNodeStop, 'dateLabel'>[],
): string[] {
  const yearLabels = stops.map((stop) => extractShortYearLabel(stop.dateLabel));
  const nonEmptyYears = yearLabels.filter(Boolean);
  const uniqueYears = new Set(nonEmptyYears);
  const singleYearCampaign =
    stops.length >= 2 && uniqueYears.size === 1 && /^\d{3,4}$/.test(nonEmptyYears[0]);
  if (!singleYearCampaign) return yearLabels;
  return stops.map((stop) => extractShortDayMonthLabel(stop.dateLabel));
}
