import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useTimelineMapData } from '@/features/timelines/hooks/useTimelineMapData';
import {
  MAP_PROPOSAL_SAVED_MSG,
  overlayPendingMapDraft,
} from '@/features/timelines/utils/timeline-map-proposal.util';
import {
  TIMELINE_MAP_PIN_PRECISION,
  TimelineApiService,
  TimelineMapPinKind,
  type TimelineMapPinItem,
} from '@/services/entities/topic.service';
import { MapRouteStyle } from '@/features/lessons/types/block-builder.types';
import {
  ContentRevisionApiService,
  type ContentRevisionItem,
} from '@/services/entities/content-revision.service';
import { appToast } from '@/components/common/AppToastHost';

vi.mock('@/components/common/AppToastHost', () => ({
  appToast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

vi.mock('@/services/entities/topic.service', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/entities/topic.service')>();
  return {
    ...actual,
    TimelineApiService: {
      ...actual.TimelineApiService,
      listMapPins: vi.fn(),
      getMapTerritories: vi.fn(),
      getMapRoutes: vi.fn(),
      createMapPin: vi.fn(),
      updateMapPin: vi.fn(),
      deleteMapPin: vi.fn(),
      saveMapTerritories: vi.fn(),
      saveMapRoutes: vi.fn(),
      update: vi.fn(),
    },
  };
});

vi.mock('@/services/entities/content-revision.service', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/entities/content-revision.service')>();
  return {
    ...actual,
    ContentRevisionApiService: {
      ...actual.ContentRevisionApiService,
      openDraft: vi.fn(),
    },
  };
});

const LIVE_PIN: TimelineMapPinItem = {
  id: 'pin-live-1',
  slug: 'ha-noi',
  title: 'Hà Nội',
  summary: 'Kinh đô cũ',
  latitude: 21.0285,
  longitude: 105.8542,
  pinKind: TimelineMapPinKind.CAPITAL,
  topicId: 'topic-1',
  timelineId: 'tl-1',
  timelineNodeId: 'node-1',
  timelineNode: { id: 'node-1', title: 'Mốc 1', dateText: '1010' },
  articleId: 'art-1',
  article: { id: 'art-1', title: 'Chiếu dời đô', slug: 'chieu-doi-do' },
  articles: [{ id: 'art-1', title: 'Chiếu dời đô', slug: 'chieu-doi-do' }],
  isPublished: true,
  displayOrder: 1,
  metadata: null,
};

describe('Timeline map edits via ContentRevision PROPOSAL', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(TimelineApiService.listMapPins).mockResolvedValue([LIVE_PIN]);
    vi.mocked(TimelineApiService.getMapTerritories).mockResolvedValue([]);
    vi.mocked(TimelineApiService.getMapRoutes).mockResolvedValue([]);
    vi.mocked(ContentRevisionApiService.openDraft).mockResolvedValue(null);
  });

  it('routes savePin to TimelineApiService.update({ mapPins }) instead of createMapPin when proposeChangesOnly is true', async () => {
    const mockRevision = {
      id: 'rev-1',
      contentType: 'TIMELINE',
      contentId: 'tl-1',
      kind: 'PROPOSAL',
      status: 'PENDING',
      version: 2,
      title: 'Dòng thời gian',
      payload: {},
      authorId: 'mod-1',
      reviewerId: null,
      reviewNote: null,
      reviewedAt: null,
      createdAt: '2026-12-31T00:00:00Z',
      updatedAt: '2026-12-31T00:00:00Z',
      author: null,
      reviewer: null,
    } satisfies ContentRevisionItem;
    vi.mocked(TimelineApiService.update).mockResolvedValue({
      revisionPending: true,
      message: MAP_PROPOSAL_SAVED_MSG,
      revision: mockRevision,
    });
    const onRevisionProposed = vi.fn();

    const { result } = renderHook(() =>
      useTimelineMapData({
        timelineId: 'tl-1',
        loadBoundaries: false,
        proposeChangesOnly: true,
        onRevisionProposed,
      }),
    );

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.pins).toHaveLength(1);

    let ok = false;
    await act(async () => {
      ok = await result.current.savePin({
        form: {
          title: 'Huế',
          summary: 'Kinh đô nhà Nguyễn',
          latitude: '16.4637',
          longitude: '107.5909',
          pinKind: TimelineMapPinKind.CAPITAL,
          emoji: '🏯',
          roleLabel: 'Kinh đô',
          timeLabel: '1802',
          timelineNodeId: 'node-1',
          articles: [],
          isPublished: true,
          coordsConfirmed: true,
          sourceText: 'Đại Nam thực lục',
          sourceUrl: '',
          precision: TIMELINE_MAP_PIN_PRECISION.EXACT,
        },
        editingPinId: null,
        parsedLat: 16.4637,
        parsedLng: 107.5909,
        hasValidDraftCoords: true,
        keepOpen: false,
      });
    });

    expect(ok).toBe(true);
    expect(TimelineApiService.createMapPin).not.toHaveBeenCalled();
    expect(TimelineApiService.update).toHaveBeenCalledTimes(1);
    const [calledId, calledPayload] = vi.mocked(TimelineApiService.update).mock.calls[0];
    expect(calledId).toBe('tl-1');
    expect(Array.isArray(calledPayload.mapPins)).toBe(true);
    expect(calledPayload.mapPins).toHaveLength(2);
    expect(String(calledPayload.mapPins?.[1].id)).toMatch(/^draft-pin-/);
    expect(calledPayload.mapPins?.[1].title).toBe('Huế');
    expect(onRevisionProposed).toHaveBeenCalledWith(mockRevision, MAP_PROPOSAL_SAVED_MSG);
    expect(appToast.success).toHaveBeenCalledWith(MAP_PROPOSAL_SAVED_MSG);
    expect(result.current.pins).toHaveLength(2);
    expect(result.current.pins[1].title).toBe('Huế');
  });

  it('overlays pending draft mapPins/territories/routes and hydrates article & node info from live pins', () => {
    const overlaid = overlayPendingMapDraft({
      livePins: [LIVE_PIN],
      liveTerritories: [],
      liveRoutes: [],
      draft: {
        mapPins: [
          {
            id: 'pin-live-1',
            title: 'Thăng Long',
            summary: 'Đổi tên',
            latitude: 21.0285,
            longitude: 105.8542,
            pinKind: TimelineMapPinKind.CAPITAL,
            timelineNodeId: 'node-1',
            articleId: 'art-1',
            isPublished: true,
            displayOrder: 1,
            metadata: { articleIds: ['art-1'] },
          },
        ],
        routes: [
          {
            id: 'route-1',
            fromPinId: 'pin-live-1',
            toPinId: 'draft-pin-2',
            style: MapRouteStyle.ADVANCE,
          },
        ],
      },
    });

    expect(overlaid.pins[0].title).toBe('Thăng Long');
    expect(overlaid.pins[0].article?.title).toBe('Chiếu dời đô');
    expect(overlaid.pins[0].timelineNode?.title).toBe('Mốc 1');
    expect(overlaid.routes).toHaveLength(1);
  });
});
