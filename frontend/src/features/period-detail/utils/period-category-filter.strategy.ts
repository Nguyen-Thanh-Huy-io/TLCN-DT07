import type { PublicEventSummaryDto } from '@/services/entities/landing.service';
import {
  categoryKeyLabel,
  eventCategoryKey,
  findRootCategory,
  type EventCategoryItem,
} from '@/services/public/public-content.service';

const DEFAULT_ROOT_SLUG = 'bai-viet';
const DEFAULT_ROOT_LABEL = 'Bài viết';

export interface ResolvedEventCategory {
  rootId: string;
  rootSlug: string;
  rootLabel: string;
  leafId: string;
  leafLabel: string;
  isDirectRoot: boolean;
}

function findMatchedCategory(
  categories: EventCategoryItem[],
  event: PublicEventSummaryDto,
): EventCategoryItem | undefined {
  const primaryId = event.categoryIds?.[0];
  if (primaryId) {
    const byId = categories.find((c) => c.id === primaryId);
    if (byId) return byId;
  }
  const rawSlug = event.category?.trim();
  if (rawSlug) {
    const bySlug = categories.find(
      (c) => c.slug === rawSlug || c.id === rawSlug || c.name === rawSlug,
    );
    if (bySlug) return bySlug;
  }
  return undefined;
}

/**
 * Chuẩn hóa chuyên mục của một mục biên niên/bài viết về cặp (Chuyên mục gốc cấp 1, Chuyên mục con cấp 2).
 */
export function resolvePeriodEventCategory(
  categories: EventCategoryItem[],
  event: PublicEventSummaryDto,
): ResolvedEventCategory {
  const matched = findMatchedCategory(categories, event);
  if (matched) {
    const root = findRootCategory(categories, matched.id) ?? matched;
    const rootSlug = root.slug || DEFAULT_ROOT_SLUG;
    const rootLabel = root.name || DEFAULT_ROOT_LABEL;
    const isDirectRoot = matched.id === root.id;
    return {
      rootId: `root:${rootSlug}`,
      rootSlug,
      rootLabel,
      leafId: isDirectRoot ? `root-direct:${rootSlug}` : matched.id,
      leafLabel: isDirectRoot ? rootLabel : matched.name,
      isDirectRoot,
    };
  }

  const fallbackSlug = event.category?.trim() || DEFAULT_ROOT_SLUG;
  const rawLabel = categoryKeyLabel(categories, eventCategoryKey(event));
  const fallbackRootLabel = rawLabel || DEFAULT_ROOT_LABEL;
  const isGenericEvent = !rawLabel || rawLabel === fallbackRootLabel;

  return {
    rootId: `root:${fallbackSlug}`,
    rootSlug: fallbackSlug,
    rootLabel: fallbackRootLabel,
    leafId: isGenericEvent ? `root-direct:${fallbackSlug}` : `label:${rawLabel}`,
    leafLabel: isGenericEvent ? fallbackRootLabel : rawLabel,
    isDirectRoot: isGenericEvent,
  };
}
