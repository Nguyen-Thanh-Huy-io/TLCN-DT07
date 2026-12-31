import {
  PublicEventSummaryDto,
  PublicPeriodDto,
  type PublicRelatedArticleChipDto,
} from "@/services/entities/landing.service";
import { comparePeriodOrder } from "@/services/entities/landing-graph";
import {
  eventCategoryLabel,
  type EventCategoryItem,
  type PublicTag,
} from "@/services/public/public-content.service";

export const SK_SELECTED_CLASS = "sk-selected";

export enum TimelineFacetKey {
  ERAS = "eras",
}

export interface TimelineEvent {
  id: string;
  dateLabel: string;
  dateNote?: string;
  year: number;
  era: string;
  subEra: string;
  category: string;
  categoryCode: string;
  categoryId?: string | null;
  title: string;
  slug?: string | null;
  summary: string;
  content?: string;
  imageUrl?: string;
  tags: string[];
  tagItems: PublicTag[];
  relatedArticles?: PublicRelatedArticleChipDto[];
  siteType?: string | null;
  preservationCategory?: string | null;
  endYear?: number;
  spanLabel?: string;
}

export interface TimeNode {
  id: string;
  subEraId: string;
  dateLabel: string;
  sortYear: number;
  events: TimelineEvent[];
}

export interface SubEra {
  id: string;
  parentId?: string | null;
  topicId?: string | null;
  topicName?: string | null;
  topicSlug?: string | null;
  topicDescription?: string | null;
  isVirtualTopic?: boolean;
  slug: string;
  eraId: string;
  title: string;
  periodLabel: string;
  summary: string;
  themeColor: string;
  timeNodes: TimeNode[];
  totalItemCount?: number;
  /** Khi 1 Topic có >= 2 Timeline đang hoạt động, chứa toàn bộ các Timeline anh em (kể cả bản chính). */
  alternateTimelines?: SubEra[];
}

export interface Era {
  id: string;
  topicId?: string | null;
  slug: string;
  title: string;
  periodLabel: string;
  overview: string;
  subEras: SubEra[];
  /** Đầy đủ nhánh cha/con (kể cả nhóm gom cấp 2 có 0 mốc trực tiếp) để dựng cây Mục lục 3 tầng. */
  tocSubEras?: SubEra[];
}

const THEME_COLORS = ["green", "amber"];

/** Nhãn ngắn hiển thị trên trục/thẻ. Ghi chú niên đại dài (vd. "Theo truyền thuyết...") chỉ hiện ở chi tiết. */
const MAX_DATE_LABEL_LENGTH = 24;

function yearLabel(year: number): string {
  return year < 0 ? `${Math.abs(year)} TCN` : `Năm ${year}`;
}

function dateLabelOf(event: PublicEventSummaryDto): string {
  const note = event.eventDateNote?.trim();
  return note && note.length <= MAX_DATE_LABEL_LENGTH ? note : yearLabel(event.startYear);
}

function toTimelineEvent(
  event: PublicEventSummaryDto,
  eraTitle: string,
  subEraTitle: string,
  eventCategories: EventCategoryItem[],
): TimelineEvent {
  const directCatName = event.category?.trim();
  const label =
    directCatName && !/^[a-z0-9-]+$/.test(directCatName)
      ? directCatName
      : eventCategoryLabel(eventCategories, event);
  const tagItems = event.tagItems ?? [];
  const tagNames = tagItems.length > 0 ? tagItems.map((t) => t.name) : event.location ? [event.location] : [];

  return {
    id: event.id,
    dateLabel: dateLabelOf(event),
    dateNote: event.eventDateNote || undefined,
    year: event.startYear,
    era: eraTitle,
    subEra: subEraTitle,
    category: label,
    categoryCode: event.category,
    categoryId: event.categoryIds?.[0] ?? null,
    title: event.title,
    slug: event.slug,
    summary: event.description || "Chưa có mô tả cho dấu mốc này.",
    imageUrl: event.imageUrl || undefined,
    tags: tagNames,
    tagItems,
    relatedArticles: event.relatedArticles ?? [],
    siteType: event.siteType ?? null,
    preservationCategory: event.preservationCategory ?? null,
    ...spanOf(event),
  };
}

/** Sự kiện kéo dài nhiều năm: năm kết thúc + nhãn khoảng thời gian. */
function spanOf(event: PublicEventSummaryDto): Pick<TimelineEvent, "endYear" | "spanLabel"> {
  const end = event.endYear;
  if (end === null || end === undefined || end <= event.startYear) return {};
  // Không có năm 0: từ 1 TCN tới 1 SCN là 1 năm.
  const years = end - event.startYear - (event.startYear < 0 && end > 0 ? 1 : 0);
  return { endYear: end, spanLabel: `${eraYear(event.startYear)} – ${eraYear(end)} · ${years} năm` };
}

const eraYear = (year: number) => (year < 0 ? `${Math.abs(year)} TCN` : String(year));

/** Thu thập đệ quy toàn bộ các giai đoạn con/cháu đúng theo `displayOrder` CMS của một thời kỳ gốc. */
function collectDescendantPeriods(periods: PublicPeriodDto[], rootId: string): PublicPeriodDto[] {
  const direct = periods
    .filter((p) => p.parentId === rootId)
    .sort(comparePeriodOrder);
  return direct.flatMap((child) => [child, ...collectDescendantPeriods(periods, child.id)]);
}

function hasActiveDescendantNodes(sub: SubEra, allSubs: SubEra[]): boolean {
  if (sub.timeNodes.length > 0) return true;
  return allSubs
    .filter((child) => child.parentId === sub.id)
    .some((child) => hasActiveDescendantNodes(child, allSubs));
}

function normalizeTopicKey(topicId?: string | null): string | null {
  const trimmed = topicId?.trim();
  return trimmed ? trimmed : null;
}

function groupActiveSubErasByTopic(rawSubEras: SubEra[]): {
  subEras: SubEra[];
  byTopicId: Map<string, SubEra>;
} {
  const active = rawSubEras.filter((subEra) => subEra.timeNodes.length > 0);
  const topicGroups = new Map<string, SubEra[]>();

  for (const sub of active) {
    const key = normalizeTopicKey(sub.topicId);
    if (!key) continue;
    const list = topicGroups.get(key) ?? [];
    list.push(sub);
    topicGroups.set(key, list);
  }

  const byTopicId = new Map<string, SubEra>();
  const subEras: SubEra[] = [];
  const emittedTopics = new Set<string>();

  for (const sub of active) {
    const key = normalizeTopicKey(sub.topicId);
    if (!key) {
      subEras.push(sub);
      continue;
    }
    if (emittedTopics.has(key)) continue;
    emittedTopics.add(key);

    const siblings = topicGroups.get(key) ?? [sub];
    const primary = siblings[0];
    const representative: SubEra =
      siblings.length >= 2 ? { ...primary, alternateTimelines: siblings } : primary;
    byTopicId.set(key, representative);
    subEras.push(representative);
  }

  return { subEras, byTopicId };
}

function resolveSafeParentId(
  sub: SubEra,
  droppedToKept: ReadonlyMap<string, string>,
  originalParentById: ReadonlyMap<string, string | null | undefined>,
): string | null {
  let current = sub.parentId ?? null;
  const visited = new Set<string>([sub.id]);
  while (current && droppedToKept.has(current)) {
    if (visited.has(current)) return null;
    visited.add(current);
    const mapped = droppedToKept.get(current) ?? null;
    if (mapped && mapped !== sub.id) {
      current = mapped;
      break;
    }
    current = originalParentById.get(current) ?? null;
  }
  return current === sub.id ? null : current;
}

function pickTopicRepresentativeId(
  sub: SubEra,
  key: string,
  candidateIds: ReadonlySet<string>,
  activeRepByTopicId: ReadonlyMap<string, SubEra>,
  keptByTopic: ReadonlyMap<string, string>,
): string {
  const activeRep = activeRepByTopicId.get(key);
  if (activeRep && candidateIds.has(activeRep.id)) return activeRep.id;
  return keptByTopic.get(key) ?? sub.id;
}

function dedupeTocSubErasByTopic(
  candidates: SubEra[],
  activeRepByTopicId: ReadonlyMap<string, SubEra>,
): SubEra[] {
  const candidateIds = new Set(candidates.map((sub) => sub.id));
  const originalParentById = new Map<string, string | null | undefined>(
    candidates.map((sub) => [sub.id, sub.parentId]),
  );
  const keptIds = new Set<string>();
  const keptByTopic = new Map<string, string>();
  const droppedToKept = new Map<string, string>();

  for (const sub of candidates) {
    const key = normalizeTopicKey(sub.topicId);
    if (!key) {
      keptIds.add(sub.id);
      continue;
    }
    const chosenId = pickTopicRepresentativeId(
      sub,
      key,
      candidateIds,
      activeRepByTopicId,
      keptByTopic,
    );
    keptByTopic.set(key, chosenId);
    keptIds.add(chosenId);
    if (sub.id !== chosenId) {
      droppedToKept.set(sub.id, chosenId);
    }
  }

  return candidates
    .filter((sub) => keptIds.has(sub.id))
    .map((sub) => {
      const key = normalizeTopicKey(sub.topicId);
      const activeRep = key ? activeRepByTopicId.get(key) : undefined;
      const safeParentId = resolveSafeParentId(sub, droppedToKept, originalParentById);
      const alternateTimelines =
        activeRep && activeRep.id === sub.id ? activeRep.alternateTimelines : undefined;
      return {
        ...sub,
        parentId: safeParentId,
        ...(alternateTimelines ? { alternateTimelines } : {}),
      };
    });
}

function groupTopPeriodsByTopic(topPeriods: readonly PublicPeriodDto[]): PublicPeriodDto[][] {
  const groups = new Map<string, PublicPeriodDto[]>();
  const order: string[] = [];
  for (const period of topPeriods) {
    const key = normalizeTopicKey(period.topicId) ?? period.id;
    const existing = groups.get(key);
    if (existing) {
      existing.push(period);
    } else {
      groups.set(key, [period]);
      order.push(key);
    }
  }
  return order.map((key) => groups.get(key) ?? []);
}

export function buildEraDataset(
  periods: PublicPeriodDto[],
  events: PublicEventSummaryDto[],
  eventCategories: EventCategoryItem[] = [],
): Era[] {
  const topPeriods = periods
    .filter((p) => !p.parentId)
    .sort(comparePeriodOrder);
  const topGroups = groupTopPeriodsByTopic(topPeriods);

  const eventsByPeriodSlug = new Map<string, PublicEventSummaryDto[]>();
  for (const event of events) {
    if (!event.periodSlug) continue;
    const list = eventsByPeriodSlug.get(event.periodSlug) || [];
    list.push(event);
    eventsByPeriodSlug.set(event.periodSlug, list);
  }

  return topGroups
    .map((siblings): Era => {
      const primary = siblings[0];
      const primaryTopicKey = normalizeTopicKey(primary.topicId);
      const eraTitle = primary.topicName?.trim() || primary.name;
      const seenLeafIds = new Set<string>();
      const leafPeriods: PublicPeriodDto[] = [];

      const pushLeaf = (leaf: PublicPeriodDto) => {
        if (seenLeafIds.has(leaf.id)) return;
        seenLeafIds.add(leaf.id);
        leafPeriods.push(leaf);
      };

      for (const sibling of siblings) pushLeaf(sibling);
      for (const sibling of siblings) {
        for (const desc of collectDescendantPeriods(periods, sibling.id)) {
          pushLeaf(desc);
        }
      }

      const rawSubEras: SubEra[] = leafPeriods.map((leaf, leafIndex): SubEra => {
        const leafEvents = leaf.slug
          ? (eventsByPeriodSlug.get(leaf.slug) || []).sort((a, b) => a.startYear - b.startYear)
          : [];

        const timeNodes: TimeNode[] = leafEvents.map((event): TimeNode => ({
          id: `node-${event.id}`,
          subEraId: leaf.id,
          dateLabel: dateLabelOf(event),
          sortYear: event.startYear,
          events: [toTimelineEvent(event, eraTitle, leaf.name, eventCategories)],
        }));

        return {
          id: leaf.id,
          parentId: leaf.parentId ?? null,
          topicId: leaf.topicId ?? null,
          topicName: leaf.topicName ?? null,
          topicSlug: leaf.topicSlug ?? null,
          topicDescription: leaf.topicDescription ?? null,
          isVirtualTopic: Boolean(leaf.isVirtualTopic),
          slug: leaf.slug,
          eraId: primary.id,
          title: leaf.name,
          periodLabel: leaf.timeLabel,
          summary: leaf.description || "",
          themeColor: THEME_COLORS[leafIndex % THEME_COLORS.length],
          timeNodes,
          totalItemCount: Math.max(leaf.totalArticleCount ?? 0, leafEvents.length, timeNodes.length),
        };
      });

      const { subEras, byTopicId } = groupActiveSubErasByTopic(rawSubEras);
      const activeTocSubs = rawSubEras.filter((subEra) => {
        if (subEra.id === primary.id) return false;
        const subTopicKey = normalizeTopicKey(subEra.topicId);
        if (primaryTopicKey && subTopicKey === primaryTopicKey) return false;
        return hasActiveDescendantNodes(subEra, rawSubEras);
      });
      const tocSubEras = dedupeTocSubErasByTopic(activeTocSubs, byTopicId);

      return {
        id: primary.id,
        topicId: primary.topicId ?? null,
        slug: primary.isVirtualTopic ? "" : primary.slug,
        title: eraTitle,
        periodLabel: primary.timeLabel,
        overview: primary.topicDescription?.trim() || primary.description || "",
        subEras,
        tocSubEras,
      };
    })
    .filter((era) => era.subEras.length > 0);
}
