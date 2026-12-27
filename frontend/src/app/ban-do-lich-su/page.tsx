import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import { Header } from '@/components/hisgo/Header';
import {
  DEFAULT_HISTORICAL_MAP_CAMPAIGN_SLUG,
  fetchHistoricalMapPins,
  fetchHistoricalMapRoutes,
  fetchHistoricalMapTerritories,
  fetchTimelineBySlug,
  fetchTimelines,
  fetchTopics,
  type HistoricalMapCampaignCatalogItem,
  type PublicTimeline,
} from '@/services/public/public-content.service';
import { formatYear } from '@/utils/common';
import { HistoricalMapExplorer } from '@/features/historical-map/components/HistoricalMapExplorer';

export const dynamic = 'force-dynamic';

const TERRITORY_SORT_WEIGHT = 10;
const VIETNAMESE_LOCALE = 'vi';

export const metadata: Metadata = {
  title: 'Bản đồ Lịch sử Việt Nam & Thế giới | HISGO',
  description:
    'Khám phá địa đồ lịch sử tương tác xuyên suốt 34 tỉnh/thành Việt Nam cùng các cố đô, chiến địa và nền văn minh kinh điển thế giới.',
};

function isValidHistoricalYear(value: number | null | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value !== 0;
}

function buildDateRangeLabelFromBounds(
  minYear: number | null | undefined,
  maxYear: number | null | undefined,
): string | null {
  const validMin = isValidHistoricalYear(minYear) ? minYear : null;
  const validMax = isValidHistoricalYear(maxYear) ? maxYear : null;
  if (validMin === null && validMax === null) return null;

  const first = validMin ?? validMax!;
  const second = validMax ?? validMin!;
  const startYear = Math.min(first, second);
  const endYear = Math.max(first, second);
  const startLabel = formatYear(startYear);
  const endLabel = formatYear(endYear);
  if (!startLabel) return endLabel || null;
  if (!endLabel || startYear === endYear) return startLabel;
  return `${startLabel} – ${endLabel}`;
}

function buildCampaignCatalog(
  timelines: readonly PublicTimeline[],
): HistoricalMapCampaignCatalogItem[] {
  return timelines
    .map((timeline) => ({
      slug: timeline.slug,
      title: timeline.title,
      pinCount: timeline.mapPinCount ?? 0,
      territoryCount: timeline.mapTerritoryCount ?? 0,
      nodeCount: timeline.nodeCount ?? 0,
      dateRangeLabel: buildDateRangeLabelFromBounds(timeline.minYear, timeline.maxYear),
      topic: timeline.topic
        ? {
            id: timeline.topic.id,
            name: timeline.topic.name,
            slug: timeline.topic.slug,
            parentId: timeline.topic.parentId,
          }
        : null,
    }))
    .filter((item) => item.pinCount > 0 || item.territoryCount > 0)
    .sort(
      (a, b) =>
        b.territoryCount * TERRITORY_SORT_WEIGHT +
          b.pinCount -
          (a.territoryCount * TERRITORY_SORT_WEIGHT + a.pinCount) ||
        a.title.localeCompare(b.title, VIETNAMESE_LOCALE),
    );
}

export default async function HistoricalMapPage() {
  const [summaryTimelines, topics] = await Promise.all([
    fetchTimelines({ summary: true }),
    fetchTopics(),
  ]);

  const campaignCatalog = buildCampaignCatalog(summaryTimelines);
  const defaultCampaignSlug = campaignCatalog.some(
    (item) => item.slug === DEFAULT_HISTORICAL_MAP_CAMPAIGN_SLUG,
  )
    ? DEFAULT_HISTORICAL_MAP_CAMPAIGN_SLUG
    : (campaignCatalog[0]?.slug ?? '');

  const [defaultTimeline, defaultPins, defaultTerritories, defaultRoutes] =
    defaultCampaignSlug
      ? await Promise.all([
          fetchTimelineBySlug(defaultCampaignSlug),
          fetchHistoricalMapPins({ timelineSlug: defaultCampaignSlug }),
          fetchHistoricalMapTerritories({ timelineSlug: defaultCampaignSlug }),
          fetchHistoricalMapRoutes({ timelineSlug: defaultCampaignSlug }),
        ])
      : [null, [], [], []];

  return (
    <div className="flex h-dvh w-full flex-col bg-[#F5F1E8] overflow-hidden">
      <div className="relative z-50 shrink-0">
        <Header compact />
      </div>
      <main className="relative isolate z-0 min-h-0 flex-1 w-full overflow-hidden">
        <Suspense
          fallback={
            <div className="flex h-full w-full items-center justify-center text-sm text-[#6E5846]">
              Đang tải Bản đồ Lịch sử…
            </div>
          }
        >
          <HistoricalMapExplorer
            timelines={defaultTimeline ? [defaultTimeline] : []}
            topics={topics}
            mapPins={defaultPins}
            mapTerritories={defaultTerritories}
            mapRoutes={defaultRoutes}
            campaignCatalog={campaignCatalog}
            preloadedCampaignSlug={defaultCampaignSlug || null}
          />
        </Suspense>
      </main>
    </div>
  );
}
