import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ContentStatus, UserRole } from '@/constants/enums';
import { CmsPreviewKind } from '@/features/revisions/CmsContentPreviewModal';
import { TimelineMapPinKind, TimelineApiService, TopicApiService, type TimelineItem } from '@/services/entities/topic.service';
import { TimelineRowKind, type TimelineVisibleRow } from '@/features/timelines/utils/timeline-hierarchy.util';
import { TimelineSaveAction } from '@/features/timelines/utils/timeline-editor.util';

const mockUser = vi.hoisted(() => ({
  id: 'mod-1',
  role: 'MODERATOR',
  username: 'mod1',
  email: 'mod1@hisgo.vn',
}));

const capturedPreviewModalProps = vi.hoisted(() => ({
  current: null as null | { isOpen: boolean; kind: string; contentId: string | null },
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => '/timelines',
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock('@/services/auth/use-auth-session', () => ({
  useAuthSession: () => mockUser,
}));

vi.mock('@/hooks/useSmartBack', () => ({
  useSmartBack: () => vi.fn(),
  useRouteScrollRestoration: vi.fn(),
}));

vi.mock('@/utils/navigation-state.util', () => ({
  buildUrlWithReturnTo: (href: string) => href,
  getCurrentRelativeUrl: (href: string) => href,
  replaceCurrentUrlParams: vi.fn(),
  saveRouteScroll: vi.fn(),
  readCurrentSearchParams: () => new URLSearchParams(),
}));

vi.mock('@/components/common/AppToastHost', () => ({
  appToast: {
    promise: <T,>(promise: Promise<T>) => promise,
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

vi.mock('@/features/topics/components/TopicEditor', () => ({
  TopicPicker: () => <div data-testid="mock-topic-picker" />,
}));

vi.mock('@/features/timelines/components/TimelineMapPinsTab', () => ({
  TimelineMapPinsTab: () => <div data-testid="mock-map-tab" />,
}));

vi.mock('@/features/revisions/RevisionPanels', () => ({
  RevisionHistoryModal: () => null,
  EditorRevisionBanner: () => null,
}));

vi.mock('@/features/revisions/usePendingRevisionMap', () => ({
  usePendingRevisionMap: () => new Map(),
}));

vi.mock('@/features/revisions/CmsContentPreviewModal', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/revisions/CmsContentPreviewModal')>();
  return {
    ...actual,
    CmsContentPreviewModal: (props: { isOpen: boolean; kind: string; contentId: string | null }) => {
      capturedPreviewModalProps.current = props;
      return props.isOpen ? (
        <div
          data-testid="mock-cms-preview-modal"
          data-kind={props.kind}
          data-content-id={props.contentId ?? ''}
        />
      ) : null;
    },
  };
});

vi.mock('@/features/lessons/components/islands/AntiqueLeafletCanvas', () => ({
  default: () => <div data-testid="mock-leaflet-canvas" />,
}));

import { TimelineList } from '@/features/timelines/components/TimelineList';
import { TimelineTreeRow } from '@/features/timelines/components/TimelineTreeRow';
import { TimelineEditorToolbar } from '@/features/timelines/components/TimelineEditorParts';
import { TimelineEditor } from '@/features/timelines/components/TimelineEditor';

function makeTimeline(overrides?: Partial<TimelineItem>): TimelineItem {
  return {
    id: 'tl-draft-1',
    title: 'Bản nháp Nhà Lý',
    slug: 'ban-nhap-nha-ly',
    description: 'Mô tả bản nháp',
    coverImageUrl: null,
    displayOrder: 1,
    status: ContentStatus.DRAFT,
    topicId: 'topic-1',
    topic: { id: 'topic-1', name: 'Nhà Lý', slug: 'nha-ly' },
    authorId: 'mod-1',
    author: {
      id: 'mod-1',
      username: 'mod1',
      fullName: 'Biên tập viên 1',
      role: UserRole.MODERATOR,
    },
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    _count: { nodes: 1 },
    nodes: [
      {
        id: 'node-1',
        title: 'Chiếu dời đô',
        description: 'Năm 1010 dời đô ra Thăng Long',
        year: 1010,
        month: null,
        day: null,
        endYear: null,
        dateText: '1010',
        imageUrl: null,
        articleId: 'art-1',
        articles: [
          {
            article: {
              id: 'art-1',
              title: 'Phân tích Chiếu dời đô',
              slug: 'phan-tich-chieu-doi-do',
              status: ContentStatus.PUBLISHED,
            },
          },
        ],
      },
    ],
    ...overrides,
  };
}

function makeRow(timeline: TimelineItem): TimelineVisibleRow {
  return {
    key: `row-${timeline.id}`,
    rowKind: TimelineRowKind.NODE,
    nodeId: timeline.id,
    topicId: timeline.topicId ?? null,
    depth: 0,
    title: timeline.title,
    description: timeline.description ?? null,
    displayOrder: timeline.displayOrder,
    parentName: null,
    showParentBadge: false,
    timeline,
    isCollapsible: false,
    isCollapsed: false,
    childCount: 0,
    totalTimelines: 1,
    nodeCount: timeline._count?.nodes ?? 0,
    isUncategorized: false,
  };
}

describe('TimelineTreeRow preview & public link visibility', () => {
  it('shows ExternalLink only for PUBLISHED rows and avoids duplicate Eye buttons on non-editable rows', () => {
    const onPreview = vi.fn();
    const draftTl = makeTimeline({ id: 'tl-draft', status: ContentStatus.DRAFT });
    const { rerender } = render(
      <table>
        <tbody>
          <TimelineTreeRow
            row={makeRow(draftTl)}
            canCreate
            currentUserId="mod-1"
            onToggleCollapse={vi.fn()}
            onCreateUnderTopic={vi.fn()}
            onEditTimeline={vi.fn()}
            onPreviewTimeline={onPreview}
            onDeleteTimeline={vi.fn()}
          />
        </tbody>
      </table>,
    );

    expect(screen.queryByRole('button', { name: 'Xem trang công khai' })).toBeNull();
    expect(screen.queryByRole('link', { name: /ban-nhap-nha-ly/i })).toBeNull();
    expect(screen.getByRole('button', { name: 'Chỉnh sửa' })).toBeInTheDocument();

    const previewBtn = screen.getByRole('button', { name: 'Xem trước' });
    fireEvent.click(previewBtn);
    expect(onPreview).toHaveBeenCalledWith('tl-draft');

    const publishedOtherTl = makeTimeline({
      id: 'tl-pub',
      slug: 'dong-thoi-gian-pub',
      status: ContentStatus.PUBLISHED,
      authorId: 'other-user',
    });
    rerender(
      <table>
        <tbody>
          <TimelineTreeRow
            row={makeRow(publishedOtherTl)}
            canCreate
            currentUserId="mod-1"
            onToggleCollapse={vi.fn()}
            onCreateUnderTopic={vi.fn()}
            onEditTimeline={vi.fn()}
            onPreviewTimeline={onPreview}
            onDeleteTimeline={vi.fn()}
          />
        </tbody>
      </table>,
    );

    expect(screen.getByRole('button', { name: 'Xem trang công khai' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /dong-thoi-gian-pub/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Chỉnh sửa' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Xem chi tiết' })).toBeNull();

    const allEyeButtons = screen.getAllByRole('button', { name: /Xem/i }).filter(
      (btn) => btn.getAttribute('aria-label') !== 'Xem trang công khai',
    );
    expect(allEyeButtons).toHaveLength(1);
    fireEvent.click(allEyeButtons[0]);
    expect(onPreview).toHaveBeenCalledWith('tl-pub');
  });
});

describe('TimelineList opens CmsContentPreviewModal for DRAFT and PUBLISHED rows', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    capturedPreviewModalProps.current = null;
    vi.spyOn(TopicApiService, 'getTopicTree').mockResolvedValue([]);
  });

  it('opens CmsContentPreviewModal with kind=TIMELINE for both DRAFT and PUBLISHED timelines', async () => {
    const draftTl = makeTimeline({ id: 'tl-draft', title: 'NHÁP A', status: ContentStatus.DRAFT });
    const pubTl = makeTimeline({
      id: 'tl-pub',
      title: 'XUẤT BẢN B',
      slug: 'xuat-ban-b',
      status: ContentStatus.PUBLISHED,
    });
    vi.spyOn(TimelineApiService, 'list').mockResolvedValue({
      items: [draftTl, pubTl],
      total: 2,
      page: 1,
      limit: 100,
      totalPages: 1,
    });

    render(<TimelineList />);
    await screen.findByText('NHÁP A');

    const previewBtns = screen.getAllByRole('button', { name: 'Xem trước' });
    expect(previewBtns).toHaveLength(2);

    fireEvent.click(previewBtns[0]);
    await waitFor(() => {
      const modal = screen.getByTestId('mock-cms-preview-modal');
      expect(modal).toHaveAttribute('data-kind', CmsPreviewKind.TIMELINE);
      expect(modal).toHaveAttribute('data-content-id', 'tl-draft');
    });

    fireEvent.click(previewBtns[1]);
    await waitFor(() => {
      const modal = screen.getByTestId('mock-cms-preview-modal');
      expect(modal).toHaveAttribute('data-kind', CmsPreviewKind.TIMELINE);
      expect(modal).toHaveAttribute('data-content-id', 'tl-pub');
    });
  });
});

describe('TimelineEditor live draft preview', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('triggers onPreview when clicking "Xem trước" in TimelineEditorToolbar', () => {
    const onPreview = vi.fn();
    render(
      <TimelineEditorToolbar
        title="Bản nháp chưa lưu"
        status={ContentStatus.DRAFT}
        savedSlug={null}
        isArchived={false}
        canEdit
        isReviewer={false}
        saving={false}
        savingAction={null as TimelineSaveAction | null}
        onBack={vi.fn()}
        onSave={vi.fn()}
        onOpenHistory={vi.fn()}
        onPreview={onPreview}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Xem trước' }));
    expect(onPreview).toHaveBeenCalledTimes(1);
  });

  it('opens ContentReviewWorkspaceModal in read-only preview mode with live unsaved edits and map pins', async () => {
    const tl = makeTimeline({ id: 'tl-live', status: ContentStatus.DRAFT });
    vi.spyOn(TimelineApiService, 'get').mockResolvedValueOnce(tl);
    const listPinsSpy = vi.spyOn(TimelineApiService, 'listMapPins').mockResolvedValueOnce([
      {
        id: 'pin-1',
        slug: 'thang-long',
        title: 'Thăng Long',
        summary: 'Kinh đô mới',
        latitude: 21.0285,
        longitude: 105.8542,
        pinKind: TimelineMapPinKind.CAPITAL,
        topicId: 'topic-1',
        timelineId: 'tl-live',
        timelineNodeId: 'node-1',
        timelineNode: { id: 'node-1', title: 'Chiếu dời đô', dateText: '1010' },
        articleId: 'art-1',
        isPublished: true,
        displayOrder: 1,
        metadata: null,
      },
    ]);
    const listTerrSpy = vi.spyOn(TimelineApiService, 'getMapTerritories').mockResolvedValueOnce([]);
    const listRoutesSpy = vi.spyOn(TimelineApiService, 'getMapRoutes').mockResolvedValueOnce([]);

    render(<TimelineEditor timelineId="tl-live" />);

    const titleInput = await screen.findByPlaceholderText(
      'Nhà Trần và ba lần kháng chiến chống Nguyên Mông',
    );
    expect(listPinsSpy).not.toHaveBeenCalled();

    fireEvent.change(titleInput, { target: { value: 'Tiêu đề bản nháp chưa lưu' } });
    fireEvent.change(screen.getByPlaceholderText('Tiêu đề mốc *'), {
      target: { value: 'Mốc chưa lưu 1010' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Xem trước' }));

    await waitFor(() => {
      expect(listPinsSpy).toHaveBeenCalledWith('tl-live');
      expect(listTerrSpy).toHaveBeenCalledWith('tl-live');
      expect(listRoutesSpy).toHaveBeenCalledWith('tl-live');
    });

    const dialog = await screen.findByRole('dialog', { name: 'Tiêu đề bản nháp chưa lưu' });
    expect(dialog).toBeInTheDocument();
    expect(within(dialog).getByText('Mốc chưa lưu 1010')).toBeInTheDocument();
    expect(within(dialog).getByText('Phân tích Chiếu dời đô')).toBeInTheDocument();
    expect(within(dialog).getByText('Thăng Long')).toBeInTheDocument();
    expect(screen.queryByTestId('review-approve-btn')).toBeNull();
    expect(screen.queryByTestId('review-open-reject')).toBeNull();
  });
});
