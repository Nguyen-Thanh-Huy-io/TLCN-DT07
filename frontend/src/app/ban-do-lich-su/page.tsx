import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import { Header } from '@/components/hisgo/Header';
import {
  fetchHistoricalMapPins,
  fetchHistoricalMapRoutes,
  fetchHistoricalMapTerritories,
  fetchTimelines,
  fetchTopics,
} from '@/services/public/public-content.service';
import { HistoricalMapExplorer } from '@/features/historical-map/components/HistoricalMapExplorer';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Bản đồ Lịch sử Việt Nam & Thế giới | HISGO',
  description:
    'Khám phá địa đồ lịch sử tương tác xuyên suốt 34 tỉnh/thành Việt Nam cùng các cố đô, chiến địa và nền văn minh kinh điển thế giới.',
};

export default async function HistoricalMapPage() {
  const [timelines, topics, mapPins, mapTerritories, mapRoutes] = await Promise.all([
    fetchTimelines(),
    fetchTopics(),
    fetchHistoricalMapPins(),
    fetchHistoricalMapTerritories(),
    fetchHistoricalMapRoutes(),
  ]);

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
            timelines={timelines}
            topics={topics}
            mapPins={mapPins}
            mapTerritories={mapTerritories}
            mapRoutes={mapRoutes}
          />
        </Suspense>
      </main>
    </div>
  );
}
