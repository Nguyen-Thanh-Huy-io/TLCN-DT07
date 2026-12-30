import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RevisionFieldKind, UserRole } from '@/constants/enums';
import { RevisionDiff } from '@/features/revisions/RevisionDiff';
import { RevisionDetailModal } from '@/features/revisions/RevisionPanels';
import { ContentReviewWorkspaceModal } from '@/features/revisions/ContentReviewWorkspaceModal';
import {
  ReviewPreviewSurface,
  resolveReviewPreviewModel,
} from '@/features/revisions/review-preview.registry';
import {
  ContentRevisionApiService,
  type RevisionChange,
} from '@/services/entities/content-revision.service';

const mockUser = {
  id: 'reviewer-1',
  username: 'admin_hisgo',
  role: UserRole.ADMIN,
};

vi.mock('@/services/auth/use-auth-session', () => ({
  useAuthSession: () => mockUser,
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

describe('RevisionDiff enhancements', () => {
  it('hides empty OBJECT field (Hồ sơ mở rộng) when only null/empty/undefined/[] differ and updates field count', () => {
    const changes: RevisionChange[] = [
      {
        key: 'metadata',
        label: 'Hồ sơ mở rộng',
        kind: RevisionFieldKind.OBJECT,
        before: { note: null, tags: [], extra: '', nested: { ref: undefined } },
        after: { note: '', tags: null, extra: undefined, nested: { ref: '' } },
      },
      {
        key: 'title',
        label: 'Tiêu đề',
        kind: RevisionFieldKind.TEXT,
        before: 'Tên cũ',
        after: 'Tên mới',
      },
    ];

    render(<RevisionDiff changes={changes} />);

    expect(screen.queryByText('Hồ sơ mở rộng')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Thông tin' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Nội dung' })).toBeNull();
    expect(screen.getByText('Tiêu đề')).toBeInTheDocument();
  });

  it('shows empty state when the only change is an empty OBJECT diff', () => {
    const changes: RevisionChange[] = [
      {
        key: 'metadata',
        label: 'Hồ sơ mở rộng',
        kind: RevisionFieldKind.OBJECT,
        before: { foo: null, bar: [] },
        after: { foo: '' },
      },
    ];

    render(<RevisionDiff changes={changes} />);

    expect(screen.queryByText('Hồ sơ mở rộng')).not.toBeInTheDocument();
    expect(screen.getByText(/Không có khác biệt nào so với bản đang xuất bản/i)).toBeInTheDocument();
  });

  it('renders visual 1:1 compare directly for MAP block without noisy attribute dumps', () => {
    const changes: RevisionChange[] = [
      {
        key: 'content',
        label: 'Nội dung bài học',
        kind: RevisionFieldKind.BLOCKS,
        before: [
          {
            id: 'map-1',
            type: 'MAP',
            locationName: 'Sông Bạch Đằng',
            mode: 'GEO_MAP',
            width: 'FULL',
            showOnMobile: true,
            centerLat: 20.93,
            centerLng: 106.79,
            zoom: 10,
            mapImageUrl: 'http://localhost:5000/uploads/old-map.png',
            pins: [
              { id: 'p1', label: 'Bãi cọc Yên Giang', lat: 20.93, lng: 106.79, kind: 'BATTLE' },
            ],
            territories: [
              { id: 't1', name: 'Đại Cồ Việt', fillColor: '#7A1F24' },
            ],
            routeEdges: [],
          },
        ],
        after: [
          {
            id: 'map-1',
            type: 'MAP',
            locationName: 'Sông Bạch Đằng',
            mode: 'GEO_MAP',
            width: 'FULL',
            showOnMobile: true,
            centerLat: 20.93,
            centerLng: 106.79,
            zoom: 12,
            mapImageUrl: 'http://localhost:5000/uploads/new-map.png',
            pins: [
              { id: 'p1', label: 'Bãi cọc Yên Giang', lat: 20.93, lng: 106.79, kind: 'BATTLE' },
              { id: 'p2', label: 'Cửa Nam Triệu', lat: 20.89, lng: 106.77, roleLabel: 'Tiến quân' },
            ],
            territories: [
              { id: 't1', name: 'Đại Cồ Việt', fillColor: '#7A1F24' },
              { id: 't2', name: 'Vùng chiếm đóng Nam Hán', fillColor: '#999999' },
            ],
            routeEdges: [
              { id: 'r1', fromPinId: 'p2', toPinId: 'p1', style: 'ADVANCE' },
            ],
          },
        ],
      },
    ];

    render(<RevisionDiff changes={changes} />);

    expect(screen.getByTestId('block-visual-compare')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Xem chi tiết thay đổi' })).not.toBeInTheDocument();
    expect(screen.queryByText(/Độ rộng:\s*FULL/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Tâm & thu phóng/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/localhost:5000/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/\/uploads\//i)).not.toBeInTheDocument();
    expect(screen.getByText('Bản cũ (A)')).toBeInTheDocument();
    expect(screen.getByText('Bản mới (B)')).toBeInTheDocument();
  });

  it('renders visual 1:1 compare directly for MEDIA_GALLERY without leaking internal URLs', () => {
    const changes: RevisionChange[] = [
      {
        key: 'content',
        label: 'Nội dung bài học',
        kind: RevisionFieldKind.BLOCKS,
        before: [
          {
            id: 'img-1',
            type: 'MEDIA_GALLERY',
            galleryTitle: 'Tư liệu cổ',
            mediaItems: [
              {
                id: 'm1',
                kind: 'IMAGE',
                url: 'http://localhost:5000/uploads/old-doc.png',
                caption: 'flins',
                credit: 'Bảo tàng Lịch sử',
              },
            ],
          },
        ],
        after: [
          {
            id: 'img-1',
            type: 'MEDIA_GALLERY',
            galleryTitle: 'Tư liệu cổ',
            mediaItems: [
              {
                id: 'm1',
                kind: 'IMAGE',
                url: 'http://localhost:5000/uploads/new-doc.png',
                caption: 'flins đã biên tập',
                credit: 'Lưu trữ quốc gia',
              },
            ],
          },
        ],
      },
    ];

    render(<RevisionDiff changes={changes} />);

    expect(screen.getByTestId('block-visual-compare')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Xem chi tiết thay đổi' })).not.toBeInTheDocument();
    expect(screen.queryByText(/localhost:5000/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/\/uploads\//i)).not.toBeInTheDocument();
    expect(screen.getByText(/Tư liệu cổ/)).toBeInTheDocument();
  });
});

describe('Timeline preview & RevisionDetailModal header restore + split compare', () => {
  const topicUuid = '11111111-2222-3333-4444-555555555555';
  const articleUuid = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('resolves TIMELINE to ReviewPreviewSurface.TIMELINE without leaking unresolved UUIDs or displayOrder', () => {
    const model = resolveReviewPreviewModel(
      'TIMELINE',
      {
        title: 'Nhà Trần chống Nguyên Mông',
        topicId: topicUuid,
        displayOrder: 0,
        nodes: [
          {
            year: 1285,
            title: 'Trận Hàm Tử',
            description: '<p>Chiến thắng vang dội.</p>',
            articleIds: [articleUuid, '99999999-8888-7777-6666-555555555555'],
          },
        ],
      },
      {
        [topicUuid]: 'Thời Trần',
        [articleUuid]: 'Trần Nhật Duật',
      },
    );

    expect(model.surface).toBe(ReviewPreviewSurface.TIMELINE);
    if (model.surface === ReviewPreviewSurface.TIMELINE) {
      expect(model.topicName).toBe('Thời Trần');
      expect(model.nodes).toHaveLength(1);
      expect(model.nodes[0].dateLabel).toBe('1285');
      expect(model.nodes[0].linkedArticles).toEqual([
        { id: articleUuid, title: 'Trần Nhật Duật' },
      ]);
    }
  });

  it('renders vertical timeline, header restore with confirm, and 2-column comparison in RevisionDetailModal', async () => {
    const detailMock = vi.mocked(ContentRevisionApiService.detail);
    const restoreMock = vi.mocked(ContentRevisionApiService.restore);

    detailMock.mockResolvedValueOnce({
      revision: {
        id: 'rev-1',
        contentType: 'TIMELINE',
        contentId: 'tl-1',
        kind: 'SNAPSHOT',
        status: 'ARCHIVED',
        version: 1,
        title: 'Kháng chiến chống Pháp',
        payload: {
          title: 'Kháng chiến chống Pháp (bản v1)',
          topicId: topicUuid,
          displayOrder: 0,
          nodes: [
            {
              dateText: '1945',
              title: 'Tuyên ngôn Độc lập',
              description: 'Chủ tịch Hồ Chí Minh đọc tuyên ngôn.',
              thumbnailUrl: '/uploads/1945.jpg',
              articleIds: [articleUuid],
            },
          ],
        },
        authorId: 'author-1',
        reviewerId: null,
        reviewNote: null,
        reviewedAt: null,
        createdAt: '2026-12-20T08:00:00.000Z',
        updatedAt: '2026-12-20T08:00:00.000Z',
        author: { id: 'author-1', username: 'editor_a', role: UserRole.MODERATOR },
        reviewer: null,
      },
      currentPayload: {
        title: 'Kháng chiến chống Pháp (bản hiện tại)',
        topicId: topicUuid,
        displayOrder: 0,
        nodes: [
          {
            dateText: '1954',
            title: 'Chiến thắng Điện Biên Phủ',
            description: 'Lừng lẫy năm châu.',
            articleIds: [],
          },
        ],
      },
      changes: [
        {
          key: 'nodes',
          label: 'Các mốc thời gian',
          kind: RevisionFieldKind.BLOCKS,
          before: [{ id: 'n2', year: 1954, title: 'Chiến thắng Điện Biên Phủ' }],
          after: [{ id: 'n1', year: 1945, title: 'Tuyên ngôn Độc lập' }],
        },
      ],
      labels: {
        [topicUuid]: 'Lịch sử Hiện đại',
        [articleUuid]: 'Cách mạng Tháng Tám',
      },
    });
    restoreMock.mockResolvedValueOnce({ restoredVersion: 1 });

    const onDone = vi.fn();
    render(<RevisionDetailModal revisionId="rev-1" onClose={vi.fn()} onDone={onDone} />);

    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });

    const dialog = screen.getByRole('dialog');
    expect(dialog.className).toContain('h-[90dvh]');

    // 2 minimalist tabs only (no So sánh 2 bản)
    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual([
      'Thay đổi (1)',
      'Xem toàn bài',
    ]);
    expect(screen.queryByText(/So sánh 2 bản/i)).not.toBeInTheDocument();

    // Default is Thay đổi (Nội dung section shown), switching to Xem toàn bài shows vertical timeline
    expect(screen.getByRole('heading', { name: 'Nội dung' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Thông tin' })).toBeNull();

    fireEvent.click(screen.getByTestId('review-mode-preview'));
    expect(screen.getByText('Tuyên ngôn Độc lập')).toBeInTheDocument();
    expect(screen.queryByText(topicUuid)).not.toBeInTheDocument();
    expect(screen.queryByText(/Thứ tự:\s*0/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Danh sách thành phần/)).not.toBeInTheDocument();
    expect(screen.getAllByText('Lịch sử Hiện đại').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Cách mạng Tháng Tám')).toBeInTheDocument();

    // Restore button is inside header and has inline confirm
    const header = dialog.querySelector('header') as HTMLElement;
    const restoreBtn = within(header).getByTestId('review-restore-btn');
    expect(restoreBtn).toHaveTextContent('Khôi phục phiên bản v1');
    fireEvent.click(restoreBtn);
    expect(within(header).getByText('Hủy')).toBeInTheDocument();
    fireEvent.click(within(header).getByTestId('review-restore-confirm-btn'));

    await waitFor(() => {
      expect(restoreMock).toHaveBeenCalledWith('rev-1');
      expect(onDone).toHaveBeenCalled();
    });
  });

  it('shows identical-version badge in header when restoreDisabled is true', () => {
    render(
      <ContentReviewWorkspaceModal
        isOpen
        eyebrow="Dòng thời gian · Phiên bản v1"
        title="Dòng thời gian A"
        previewModel={resolveReviewPreviewModel('TIMELINE', { title: 'Dòng thời gian A', nodes: [] })}
        restoreLabel="Khôi phục phiên bản v1"
        restoreDisabled
        onClose={vi.fn()}
        onRestore={vi.fn()}
      />,
    );

    const header = screen.getByRole('dialog').querySelector('header') as HTMLElement;
    expect(within(header).getByTestId('review-restore-same-badge')).toHaveTextContent(
      'Đang giống bản hiện tại',
    );
    expect(within(header).queryByTestId('review-restore-btn')).not.toBeInTheDocument();
  });
});
