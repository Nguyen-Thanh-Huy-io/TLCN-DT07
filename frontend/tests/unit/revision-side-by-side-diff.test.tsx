import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RevisionFieldKind, UserRole } from '@/constants/enums';
import {
  ContentRevisionApiService,
  type RevisionChange,
} from '@/services/entities/content-revision.service';
import { TimelineMapPinKind } from '@/services/entities/topic.service';

const mockUser = vi.hoisted(() => ({
  id: 'mod-1',
  username: 'editor_a',
  role: 'MODERATOR' as UserRole,
}));

vi.mock('@/services/auth/use-auth-session', () => ({
  useAuthSession: () => mockUser,
}));

vi.mock('@/features/revisions/ReviewTimelineMapPreview', () => ({
  ReviewTimelineMapPreview: ({
    mapPins = [],
    territories = [],
    routes = [],
  }: {
    mapPins?: unknown[];
    territories?: unknown[];
    routes?: unknown[];
  }) => (
    <div
      data-testid="mock-review-map-preview"
      data-pins={String(mapPins.length)}
      data-territories={String(territories.length)}
      data-routes={String(routes.length)}
    />
  ),
}));

vi.mock('@/services/entities/content-revision.service', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/entities/content-revision.service')>();
  return {
    ...actual,
    ContentRevisionApiService: {
      ...actual.ContentRevisionApiService,
      detail: vi.fn(),
      restore: vi.fn(),
    },
  };
});

import { RevisionDiff } from '@/features/revisions/RevisionDiff';
import { RevisionDetailModal } from '@/features/revisions/RevisionPanels';

describe('RevisionDiff side-by-side / unified & timeline map compare', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUser.id = 'mod-1';
    mockUser.role = UserRole.MODERATOR;
  });

  it('defaults to Song song mode, toggles to Hợp nhất, and toggles Chỉ hiển thị nội dung thay đổi', () => {
    const currentPayload = {
      title: 'Trận Bạch Đằng 938',
      summary: 'Ngô Quyền đánh bại quân Nam Hán.',
      coverCaption: 'Tranh minh họa giữ nguyên',
    };
    const proposedPayload = {
      title: 'Chiến thắng Bạch Đằng năm 938',
      summary: 'Ngô Quyền lãnh đạo quân dân đánh bại quân Nam Hán.',
      coverCaption: 'Tranh minh họa giữ nguyên',
    };
    const changes: RevisionChange[] = [
      {
        key: 'title',
        label: 'Tiêu đề',
        kind: RevisionFieldKind.TEXT,
        before: currentPayload.title,
        after: proposedPayload.title,
      },
      {
        key: 'summary',
        label: 'Tóm tắt',
        kind: RevisionFieldKind.LONGTEXT,
        before: currentPayload.summary,
        after: proposedPayload.summary,
      },
    ];

    render(
      <RevisionDiff
        contentType="ARTICLE"
        changes={changes}
        currentPayload={currentPayload}
        proposedPayload={proposedPayload}
        beforeLabel="Bản hiện hành"
        afterLabel="Bản chỉnh sửa"
        headerTitle="Bản hiện hành → Bản chỉnh sửa"
        statusBadge={{ text: 'Chờ duyệt', cls: 'bg-amber-100 text-amber-800' }}
      />,
    );

    expect(screen.getByTestId('revision-side-by-side-view')).toBeInTheDocument();
    expect(screen.getByText('Bản hiện hành')).toBeInTheDocument();
    expect(screen.getByText('Bản chỉnh sửa')).toBeInTheDocument();
    expect(screen.getByText('Chờ duyệt')).toBeInTheDocument();
    expect(screen.queryByText('Tranh minh họa giữ nguyên')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('diff-only-changes-checkbox'));
    expect(screen.getAllByText('Tranh minh họa giữ nguyên').length).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByTestId('diff-layout-unified'));
    expect(screen.queryByTestId('revision-side-by-side-view')).not.toBeInTheDocument();
    expect(screen.getByText('được thêm')).toBeInTheDocument();
  });

  it('renders 2 side-by-side maps and clean Ghim/Vùng/Tuyến sections without Mốc mislabeling', () => {
    const currentPayload = {
      title: 'Dòng thời gian Trần',
      nodes: [],
      mapPins: [
        {
          id: 'pin-1',
          title: 'TEST - Hà Nội',
          latitude: 21.0285,
          longitude: 105.8542,
          pinKind: TimelineMapPinKind.CAPITAL,
          metadata: { sourceText: 'xyz' },
        },
      ],
      territories: [],
      routes: [],
    };
    const proposedPayload = {
      title: 'Dòng thời gian Trần',
      nodes: [],
      mapPins: [
        {
          id: 'pin-1',
          title: 'TEST - Hà Nội 2',
          latitude: 21.0285,
          longitude: 105.8542,
          pinKind: TimelineMapPinKind.CAPITAL,
          metadata: { sourceText: 'xyz' },
        },
      ],
      territories: [
        {
          id: 'terr-1',
          name: 'Đại Việt',
          strokeColor: '#7A1F24',
          fillColor: '#E89B73',
          boundaryScope: 'VIETNAM',
          boundaryIds: ['vn-hn'],
        },
      ],
      routes: [
        {
          id: 'r-1',
          fromPinId: 'pin-1',
          toPinId: 'pin-1',
          style: 'ADVANCE',
          label: 'Hướng tiến quân',
        },
      ],
    };
    const changes: RevisionChange[] = [
      {
        key: 'mapPins',
        label: 'Ghim bản đồ',
        kind: RevisionFieldKind.BLOCKS,
        before: currentPayload.mapPins,
        after: proposedPayload.mapPins,
      },
      {
        key: 'territories',
        label: 'Ranh giới lãnh thổ',
        kind: RevisionFieldKind.BLOCKS,
        before: currentPayload.territories,
        after: proposedPayload.territories,
      },
      {
        key: 'routes',
        label: 'Tuyến đường bản đồ',
        kind: RevisionFieldKind.BLOCKS,
        before: currentPayload.routes,
        after: proposedPayload.routes,
      },
    ];

    render(
      <RevisionDiff
        contentType="TIMELINE"
        changes={changes}
        currentPayload={currentPayload}
        proposedPayload={proposedPayload}
        beforeLabel="Bản hiện hành"
        afterLabel="Phiên bản v2"
      />,
    );

    const maps = screen.getAllByTestId('mock-review-map-preview');
    expect(maps).toHaveLength(2);
    expect(screen.getByText('Ghim bản đồ')).toBeInTheDocument();
    expect(screen.getByText('Ranh giới lãnh thổ')).toBeInTheDocument();
    expect(screen.getByText('Tuyến đường bản đồ')).toBeInTheDocument();
    expect(screen.queryByText(/Mốc: \(chưa đặt tiêu đề\)/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/chuyển giữa dạng văn bản HTML/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('diff-layout-unified'));
    expect(screen.getAllByTestId('mock-review-map-preview')).toHaveLength(2);
    expect(screen.queryByText(/Mốc: TEST - Hà Nội/i)).not.toBeInTheDocument();
  });

  it('switches to Toàn bộ mode showing both full previews and hiding diff-only-changes checkbox', () => {
    const currentPayload = {
      title: 'Dòng thời gian hiện hành',
      description: 'Mô tả bản hiện hành đầy đủ.',
      nodes: [
        {
          id: 'n-1',
          year: 1285,
          title: 'Trận Hàm Tử',
          description: 'Chiến thắng Hàm Tử.',
        },
      ],
    };
    const proposedPayload = {
      title: 'Dòng thời gian chỉnh sửa',
      description: 'Mô tả bản chỉnh sửa đầy đủ.',
      nodes: [
        {
          id: 'n-1',
          year: 1285,
          title: 'Trận Hàm Tử',
          description: 'Chiến thắng Hàm Tử.',
        },
        {
          id: 'n-2',
          year: 1288,
          title: 'Chiến thắng Bạch Đằng',
          description: 'Trận quyết chiến cuối cùng.',
        },
      ],
    };
    const changes: RevisionChange[] = [
      {
        key: 'title',
        label: 'Tiêu đề',
        kind: RevisionFieldKind.TEXT,
        before: currentPayload.title,
        after: proposedPayload.title,
      },
    ];

    render(
      <RevisionDiff
        contentType="TIMELINE"
        changes={changes}
        currentPayload={currentPayload}
        proposedPayload={proposedPayload}
        beforeLabel="Bản hiện hành"
        afterLabel="Bản chỉnh sửa"
      />,
    );

    expect(screen.getByTestId('diff-only-changes-checkbox')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('diff-layout-full'));

    const fullView = screen.getByTestId('revision-full-compare-view');
    expect(fullView).toBeInTheDocument();
    expect(within(fullView).getByText('Bản hiện hành')).toBeInTheDocument();
    expect(within(fullView).getByText('Bản chỉnh sửa')).toBeInTheDocument();
    expect(within(fullView).getByText('Dòng thời gian hiện hành')).toBeInTheDocument();
    expect(within(fullView).getByText('Dòng thời gian chỉnh sửa')).toBeInTheDocument();
    expect(within(fullView).getByText('Chiến thắng Bạch Đằng')).toBeInTheDocument();
    expect(screen.queryByTestId('diff-only-changes-checkbox')).not.toBeInTheDocument();
    expect(screen.queryByTestId('revision-side-by-side-view')).not.toBeInTheDocument();
  });

  it('shows "Dùng bản v2" for MODERATOR with tooltip and calls onUseSnapshot instead of restore API', async () => {
    const revPayload = { title: 'Bản cũ v2', nodes: [] };
    vi.mocked(ContentRevisionApiService.detail).mockResolvedValueOnce({
      revision: {
        id: 'snap-2',
        contentType: 'TIMELINE',
        contentId: 'tl-1',
        kind: 'SNAPSHOT',
        status: 'ARCHIVED',
        version: 2,
        title: 'Bản cũ v2',
        payload: revPayload,
        authorId: 'mod-1',
        reviewerId: null,
        reviewNote: null,
        reviewedAt: null,
        createdAt: '2026-12-30T00:00:00Z',
        updatedAt: '2026-12-30T00:00:00Z',
        author: { id: 'mod-1', username: 'editor_a', role: UserRole.MODERATOR },
        reviewer: null,
      },
      currentPayload: { title: 'Bản hiện hành', nodes: [] },
      changes: [
        {
          key: 'title',
          label: 'Tiêu đề',
          kind: RevisionFieldKind.TEXT,
          before: 'Bản hiện hành',
          after: 'Bản cũ v2',
        },
      ],
      labels: {},
    });

    const onUseSnapshot = vi.fn();
    const onClose = vi.fn();
    render(
      <RevisionDetailModal
        revisionId="snap-2"
        onClose={onClose}
        onDone={vi.fn()}
        onUseSnapshot={onUseSnapshot}
      />,
    );

    await waitFor(() => expect(screen.getByRole('dialog')).toBeInTheDocument());
    const header = screen.getByRole('dialog').querySelector('header') as HTMLElement;
    const useBtn = within(header).getByTestId('review-use-snapshot-btn');
    expect(useBtn).toHaveTextContent('Dùng bản v2');
    expect(useBtn).toHaveAttribute(
      'title',
      'Nạp nội dung phiên bản này vào trình soạn thảo để chỉnh sửa',
    );
    expect(within(header).queryByTestId('review-restore-btn')).not.toBeInTheDocument();

    fireEvent.click(useBtn);
    expect(onUseSnapshot).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(ContentRevisionApiService.restore).not.toHaveBeenCalled();
  });

  it('shows "Khôi phục phiên bản v2" for ADMIN', async () => {
    mockUser.id = 'admin-1';
    mockUser.role = UserRole.ADMIN;
    vi.mocked(ContentRevisionApiService.detail).mockResolvedValueOnce({
      revision: {
        id: 'snap-2',
        contentType: 'TIMELINE',
        contentId: 'tl-1',
        kind: 'SNAPSHOT',
        status: 'ARCHIVED',
        version: 2,
        title: 'Bản cũ v2',
        payload: { title: 'Bản cũ v2', nodes: [] },
        authorId: 'mod-1',
        reviewerId: null,
        reviewNote: null,
        reviewedAt: null,
        createdAt: '2026-12-30T00:00:00Z',
        updatedAt: '2026-12-30T00:00:00Z',
        author: { id: 'mod-1', username: 'editor_a', role: UserRole.MODERATOR },
        reviewer: null,
      },
      currentPayload: { title: 'Bản hiện hành', nodes: [] },
      changes: [
        {
          key: 'title',
          label: 'Tiêu đề',
          kind: RevisionFieldKind.TEXT,
          before: 'Bản hiện hành',
          after: 'Bản cũ v2',
        },
      ],
      labels: {},
    });

    render(
      <RevisionDetailModal
        revisionId="snap-2"
        onClose={vi.fn()}
        onDone={vi.fn()}
        onUseSnapshot={vi.fn()}
      />,
    );

    await waitFor(() => expect(screen.getByRole('dialog')).toBeInTheDocument());
    const header = screen.getByRole('dialog').querySelector('header') as HTMLElement;
    expect(within(header).getByTestId('review-restore-btn')).toHaveTextContent(
      'Khôi phục phiên bản v2',
    );
    expect(within(header).queryByTestId('review-use-snapshot-btn')).not.toBeInTheDocument();
  });
});
