import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AntiqueLeafletCanvasProps } from '@/features/lessons/components/islands/AntiqueLeafletCanvas';
import {
  MapPinKind,
  MapRouteLinePattern,
  MapRouteStyle,
  MapTilePreset,
} from '@/features/lessons/types/block-builder.types';
import {
  ReviewPreviewSurface,
  resolveReviewPreviewModel,
} from '@/features/revisions/review-preview.registry';
import { TimelineMapPinKind } from '@/services/entities/topic.service';

const mockCanvasRender = vi.fn<(props: AntiqueLeafletCanvasProps) => void>();
const mockResolveBoundaryIdsToGeoJson = vi.fn();

vi.mock('next/dynamic', () => ({
  default: () =>
    function MockDynamicAntiqueLeafletCanvas(props: AntiqueLeafletCanvasProps) {
      mockCanvasRender(props);
      return (
        <div
          data-testid="mock-antique-leaflet-canvas"
          data-active-pin-id={props.activePinId ?? ''}
          data-pin-count={String(props.pins.length)}
          data-territory-count={String(props.territories?.length ?? 0)}
          data-route-count={String(props.routeEdges?.length ?? 0)}
          data-show-route={String(Boolean(props.showRoute))}
        />
      );
    },
}));

vi.mock('@/features/historical-map/utils/static-boundary-cache.util', () => ({
  resolveBoundaryIdsToGeoJson: (...args: unknown[]) =>
    mockResolveBoundaryIdsToGeoJson(...args),
}));

import { ReviewTimelineMapPreview } from '@/features/revisions/ReviewTimelineMapPreview';

const PIN_1_ID = '11111111-1111-4111-8111-111111111111';
const PIN_2_ID = '22222222-2222-4222-8222-222222222222';
const TERRITORY_1_ID = '33333333-3333-4333-8333-333333333333';
const TERRITORY_2_ID = '44444444-4444-4444-8444-444444444444';
const ROUTE_1_ID = '55555555-5555-4555-8555-555555555555';

const SAMPLE_GEO_JSON: Record<string, unknown> = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: { name: 'Đại Việt' },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [105.0, 20.5],
            [107.0, 20.5],
            [107.0, 21.5],
            [105.0, 21.5],
            [105.0, 20.5],
          ],
        ],
      },
    },
  ],
};

function buildSampleTimelinePayload(): Record<string, unknown> {
  return {
    title: 'Kháng chiến chống Nguyên - Mông',
    description: 'Chiến thắng ba lần trước quân Nguyên Mông.',
    nodes: [
      {
        title: 'Trận Bạch Đằng',
        dateText: 'Năm 1288',
      },
    ],
    mapPins: [
      {
        id: PIN_1_ID,
        title: 'Kinh thành Thăng Long',
        pinKind: TimelineMapPinKind.CAPITAL,
        latitude: 21.0285,
        longitude: 105.8542,
        summary: 'Trung tâm chính trị Đại Việt thời Trần.',
        precision: 'EXACT',
        timelineNode: { title: 'Hội nghị Diên Hồng', dateText: 'Tháng 12/1284' },
        metadata: {
          emoji: '🏯',
          timeLabel: '1285',
          sourceText: 'Đại Việt sử ký toàn thư',
          precision: 'EXACT',
        },
      },
      {
        id: PIN_2_ID,
        title: 'Sông Bạch Đằng',
        pinKind: TimelineMapPinKind.BATTLE,
        latitude: '20.95',
        longitude: '106.75',
        summary: 'Trận thủy chiến quyết định năm 1288.',
        precision: 'APPROXIMATE',
        timelineNode: { title: 'Trận Bạch Đằng', dateText: '09/04/1288' },
        metadata: {
          sourceText: 'Việt sử tiêu án',
          precision: 'APPROXIMATE',
        },
      },
    ],
    territories: [
      {
        id: TERRITORY_1_ID,
        name: 'Vùng kiểm soát Đại Việt',
        subtitle: 'Thế kỷ XIII',
        strokeColor: '#6B1A1F',
        fillColor: '#D98C62',
        fillOpacity: 0.35,
        dashed: true,
        labelLat: 20.9,
        labelLng: 106.1,
        boundaryScope: 'VIETNAM',
        boundaryIds: ['01', '31'],
        geoJson: SAMPLE_GEO_JSON,
      },
      {
        id: TERRITORY_2_ID,
        name: 'Biên giới phía Bắc',
        subtitle: '1285 – 1288',
        boundaryScope: 'VIETNAM',
        boundaryIds: ['04'],
        geoJson: null,
      },
    ],
    routes: [
      {
        id: ROUTE_1_ID,
        fromPinId: PIN_1_ID,
        toPinId: PIN_2_ID,
        style: MapRouteStyle.SEQUENCE,
        color: '#8B2635',
        linePattern: MapRouteLinePattern.DASHED,
        animated: true,
        label: 'Đường hành quân',
        curved: true,
      },
      {
        id: 'invalid-route',
        fromPinId: PIN_1_ID,
        toPinId: '',
        style: MapRouteStyle.SEQUENCE,
      },
    ],
  };
}

function getLatestCanvasProps(): AntiqueLeafletCanvasProps {
  const lastCall = mockCanvasRender.mock.calls.at(-1);
  if (!lastCall) {
    throw new Error('Expected AntiqueLeafletCanvas to have been rendered');
  }
  return lastCall[0];
}

describe('review timeline map preview', () => {
  beforeEach(() => {
    mockCanvasRender.mockClear();
    mockResolveBoundaryIdsToGeoJson.mockReset();
    mockResolveBoundaryIdsToGeoJson.mockResolvedValue(null);
  });

  it('resolveReviewPreviewModel preserves pin, territory, and route fields for TIMELINE', () => {
    const model = resolveReviewPreviewModel('TIMELINE', buildSampleTimelinePayload());

    expect(model.surface).toBe(ReviewPreviewSurface.TIMELINE);
    if (model.surface !== ReviewPreviewSurface.TIMELINE) return;

    expect(model.mapPins).toHaveLength(2);
    expect(model.mapPins?.[0]).toMatchObject({
      id: PIN_1_ID,
      title: 'Kinh thành Thăng Long',
      kindLabel: 'Kinh đô',
      pinKind: TimelineMapPinKind.CAPITAL,
      nodeTitle: 'Hội nghị Diên Hồng',
      sourceText: 'Đại Việt sử ký toàn thư',
      latitude: 21.0285,
      longitude: 105.8542,
      emoji: '🏯',
      dateLabel: '1285',
      summary: 'Trung tâm chính trị Đại Việt thời Trần.',
    });
    expect(model.mapPins?.[1]).toMatchObject({
      id: PIN_2_ID,
      title: 'Sông Bạch Đằng',
      kindLabel: 'Chiến trận',
      pinKind: TimelineMapPinKind.BATTLE,
      latitude: 20.95,
      longitude: 106.75,
      emoji: '',
      dateLabel: '09/04/1288',
      summary: 'Trận thủy chiến quyết định năm 1288.',
    });

    expect(model.territories).toHaveLength(2);
    expect(model.territories?.[0]).toMatchObject({
      id: TERRITORY_1_ID,
      name: 'Vùng kiểm soát Đại Việt',
      subtitle: 'Thế kỷ XIII',
      strokeColor: '#6B1A1F',
      fillColor: '#D98C62',
      fillOpacity: 0.35,
      dashed: true,
      labelLat: 20.9,
      labelLng: 106.1,
      boundaryScope: 'VIETNAM',
      boundaryIds: ['01', '31'],
      geoJson: SAMPLE_GEO_JSON,
    });
    expect(model.territories?.[1]).toMatchObject({
      id: TERRITORY_2_ID,
      name: 'Biên giới phía Bắc',
      subtitle: '1285 – 1288',
      strokeColor: '#7A1F24',
      fillColor: '#E89B73',
      boundaryScope: 'VIETNAM',
      boundaryIds: ['04'],
      geoJson: null,
    });

    expect(model.routes).toEqual([
      {
        id: ROUTE_1_ID,
        fromPinId: PIN_1_ID,
        toPinId: PIN_2_ID,
        style: MapRouteStyle.SEQUENCE,
        color: '#8B2635',
        linePattern: MapRouteLinePattern.DASHED,
        animated: true,
        label: 'Đường hành quân',
        curved: true,
      },
    ]);
  });

  it('passes mapped pins, territories, and routeEdges to AntiqueLeafletCanvas', () => {
    const model = resolveReviewPreviewModel('TIMELINE', buildSampleTimelinePayload());
    expect(model.surface).toBe(ReviewPreviewSurface.TIMELINE);
    if (model.surface !== ReviewPreviewSurface.TIMELINE) return;

    render(
      <ReviewTimelineMapPreview
        mapPins={model.mapPins}
        territories={model.territories}
        routes={model.routes}
      />,
    );

    const canvasProps = getLatestCanvasProps();
    expect(canvasProps.tilePreset).toBe(MapTilePreset.ANTIQUE_TERRAIN);
    expect(canvasProps.routeStyle).toBe(MapRouteStyle.NONE);
    expect(canvasProps.showRoute).toBe(true);
    expect(canvasProps.frameless).toBe(true);
    expect(canvasProps.scrollWheelZoom).toBe(true);
    expect(canvasProps.activePinId).toBeNull();

    expect(canvasProps.pins).toEqual([
      {
        id: PIN_1_ID,
        label: 'Kinh thành Thăng Long',
        description: 'Trung tâm chính trị Đại Việt thời Trần.',
        yearText: '1285',
        kind: MapPinKind.CAPITAL,
        emoji: '🏯',
        lat: 21.0285,
        lng: 105.8542,
      },
      {
        id: PIN_2_ID,
        label: 'Sông Bạch Đằng',
        description: 'Trận thủy chiến quyết định năm 1288.',
        yearText: '09/04/1288',
        kind: MapPinKind.BATTLE,
        emoji: null,
        lat: 20.95,
        lng: 106.75,
      },
    ]);

    expect(canvasProps.territories).toHaveLength(1);
    expect(canvasProps.territories?.[0]).toMatchObject({
      id: TERRITORY_1_ID,
      name: 'Vùng kiểm soát Đại Việt',
      subtitle: 'Thế kỷ XIII',
      strokeColor: '#6B1A1F',
      fillColor: '#D98C62',
      fillOpacity: 0.35,
      dashed: true,
      labelLat: 20.9,
      labelLng: 106.1,
      geoJson: SAMPLE_GEO_JSON,
    });

    expect(canvasProps.routeEdges).toEqual([
      {
        id: ROUTE_1_ID,
        fromPinId: PIN_1_ID,
        toPinId: PIN_2_ID,
        style: MapRouteStyle.SEQUENCE,
        color: '#8B2635',
        linePattern: MapRouteLinePattern.DASHED,
        animated: true,
        label: 'Đường hành quân',
        curved: true,
      },
    ]);
  });

  it('clicking a pin row updates activePinId passed to AntiqueLeafletCanvas', async () => {
    const model = resolveReviewPreviewModel('TIMELINE', buildSampleTimelinePayload());
    expect(model.surface).toBe(ReviewPreviewSurface.TIMELINE);
    if (model.surface !== ReviewPreviewSurface.TIMELINE) return;

    render(
      <ReviewTimelineMapPreview
        mapPins={model.mapPins}
        territories={model.territories}
        routes={model.routes}
      />,
    );

    const firstPinBtn = screen.getByRole('button', { name: /Kinh thành Thăng Long/i });
    const secondPinBtn = screen.getByRole('button', { name: /Sông Bạch Đằng/i });

    expect(firstPinBtn).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(firstPinBtn);

    await waitFor(() => {
      expect(getLatestCanvasProps().activePinId).toBe(PIN_1_ID);
    });
    expect(firstPinBtn).toHaveAttribute('aria-pressed', 'true');
    expect(secondPinBtn).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(secondPinBtn);
    await waitFor(() => {
      expect(getLatestCanvasProps().activePinId).toBe(PIN_2_ID);
    });
    expect(secondPinBtn).toHaveAttribute('aria-pressed', 'true');
  });

  it('does not render raw coordinates, UUIDs, or precision debug strings in the UI list', () => {
    const model = resolveReviewPreviewModel('TIMELINE', buildSampleTimelinePayload());
    expect(model.surface).toBe(ReviewPreviewSurface.TIMELINE);
    if (model.surface !== ReviewPreviewSurface.TIMELINE) return;

    const { container } = render(
      <ReviewTimelineMapPreview
        mapPins={model.mapPins}
        territories={model.territories}
        routes={model.routes}
      />,
    );

    const visibleText = container.textContent ?? '';
    expect(visibleText).toContain('🏯 Kinh thành Thăng Long');
    expect(visibleText).toContain('Kinh đô');
    expect(visibleText).toContain('Mốc: Hội nghị Diên Hồng');
    expect(visibleText).toContain('Nguồn: Đại Việt sử ký toàn thư');
    expect(visibleText).toContain('Vùng kiểm soát Đại Việt — Thế kỷ XIII');

    expect(visibleText).not.toContain('21.0285');
    expect(visibleText).not.toContain('105.8542');
    expect(visibleText).not.toContain('20.95');
    expect(visibleText).not.toContain('106.75');
    expect(visibleText).not.toContain(PIN_1_ID);
    expect(visibleText).not.toContain(PIN_2_ID);
    expect(visibleText).not.toContain(TERRITORY_1_ID);
    expect(visibleText).not.toContain(TERRITORY_2_ID);
    expect(visibleText).not.toContain(ROUTE_1_ID);
    expect(visibleText).not.toMatch(/\bEXACT\b|\bAPPROXIMATE\b/i);
  });
});
