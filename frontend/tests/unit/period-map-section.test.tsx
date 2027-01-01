import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AntiqueLeafletCanvasProps } from '@/features/lessons/components/islands/AntiqueLeafletCanvas';
import { MapPinKind, MapRouteStyle } from '@/features/lessons/types/block-builder.types';
import { TimelineMapPinKind } from '@/services/entities/topic.service';

const mockCanvasRender = vi.fn<(props: AntiqueLeafletCanvasProps) => void>();
const mockResolveBoundaryIdsToGeoJson = vi.fn();

vi.mock('next/dynamic', () => ({
  default: () =>
    function MockAntiqueLeafletCanvas(props: AntiqueLeafletCanvasProps) {
      mockCanvasRender(props);
      return <div data-testid="mock-period-map-canvas" />;
    },
}));

vi.mock('@/features/historical-map/utils/static-boundary-cache.util', () => ({
  resolveBoundaryIdsToGeoJson: (...args: unknown[]) =>
    mockResolveBoundaryIdsToGeoJson(...args),
}));

import { PeriodMapSection } from '@/features/period-detail/components/PeriodMapSection';

describe('PeriodMapSection public map parity', () => {
  beforeEach(() => {
    mockCanvasRender.mockClear();
    mockResolveBoundaryIdsToGeoJson.mockReset();
  });

  it('passes pin emoji, maps PROVINCE correctly, hydrates catalog territories, and passes routeEdges by slug', async () => {
    const fakeGeoJson = {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          geometry: {
            type: 'Polygon',
            coordinates: [
              [
                [105, 20],
                [106, 20],
                [106, 21],
                [105, 21],
                [105, 20],
              ],
            ],
          },
          properties: {},
        },
      ],
    };
    mockResolveBoundaryIdsToGeoJson.mockResolvedValueOnce(fakeGeoJson);

    render(
      <PeriodMapSection
        periodTitle="Nhà Trần"
        mapPins={[
          {
            id: 'pin-uuid-1',
            slug: 'thang-long',
            title: 'Thăng Long',
            summary: 'Kinh đô Đại Việt',
            latitude: 21.0285,
            longitude: 105.8542,
            pinKind: TimelineMapPinKind.PROVINCE,
            topicSlug: 'nha-tran',
            timelineSlug: 'nha-tran',
            timelineNodeCount: 1,
            articleSlug: null,
            articleTitle: null,
            displayOrder: 1,
            metadata: { emoji: '🏯', timeLabel: '1285' },
          },
          {
            id: 'pin-uuid-2',
            slug: 'bach-dang',
            title: 'Bạch Đằng',
            summary: 'Trận thủy chiến',
            latitude: 20.93,
            longitude: 106.79,
            pinKind: TimelineMapPinKind.BATTLE,
            topicSlug: 'nha-tran',
            timelineSlug: 'nha-tran',
            timelineNodeCount: 1,
            articleSlug: null,
            articleTitle: null,
            displayOrder: 2,
            metadata: { emoji: '⚔️', timeLabel: '1288' },
          },
        ]}
        mapTerritories={[
          {
            id: 'terr-1',
            name: 'Vùng đồng bằng Bắc Bộ',
            subtitle: 'Thế kỷ XIII',
            strokeColor: '#7A1F24',
            fillColor: '#E89B73',
            fillOpacity: 0.35,
            dashed: false,
            startYear: 1225,
            endYear: 1400,
            labelLat: null,
            labelLng: null,
            boundaryScope: 'VIETNAM',
            boundaryIds: ['01', '31'],
            geoJson: null,
            timelineSlug: 'nha-tran',
            timelineTitle: 'Nhà Trần',
          },
        ]}
        mapRoutes={[
          {
            id: 'route-1',
            fromPinId: 'pin-uuid-1',
            toPinId: 'pin-uuid-2',
            fromPinSlug: 'thang-long',
            toPinSlug: 'bach-dang',
            style: MapRouteStyle.ADVANCE,
            color: '#8B1E24',
            linePattern: null,
            animated: true,
            label: 'Tiến quân ra Bạch Đằng',
            curved: true,
            timelineSlug: 'nha-tran',
            timelineNodeId: null,
          },
        ]}
      />,
    );

    await waitFor(() => {
      expect(mockResolveBoundaryIdsToGeoJson).toHaveBeenCalledWith('VIETNAM', ['01', '31']);
      const latest = mockCanvasRender.mock.calls.at(-1)?.[0];
      expect(latest?.territories).toHaveLength(1);
    });

    const latest = mockCanvasRender.mock.calls.at(-1)?.[0];
    expect(latest?.pins[0]).toMatchObject({
      id: 'thang-long',
      kind: MapPinKind.PROVINCE,
      emoji: '🏯',
    });
    expect(latest?.pins[1]).toMatchObject({
      id: 'bach-dang',
      kind: MapPinKind.BATTLE,
      emoji: '⚔️',
    });
    expect(latest?.territories?.[0]?.geoJson).toEqual(fakeGeoJson);
    expect(latest?.routeEdges).toEqual([
      expect.objectContaining({
        id: 'route-1',
        fromPinId: 'thang-long',
        toPinId: 'bach-dang',
        style: MapRouteStyle.ADVANCE,
      }),
    ]);
    expect(screen.getByText('Vùng đồng bằng Bắc Bộ')).toBeInTheDocument();
  });
});
