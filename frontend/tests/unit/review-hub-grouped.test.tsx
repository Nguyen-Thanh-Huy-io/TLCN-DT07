import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { APP_ROUTES } from '@/constants/routes';
import { ReviewHubView } from '@/features/review/components/ReviewHubView';
import {
  REVIEW_TYPE_LABELS,
  ReviewQueueGroupedView,
} from '@/features/review/components/ReviewQueueGroupedView';
import {
  DashboardApiService,
  ReviewQueueType,
  type ReviewQueueData,
  type ReviewQueueItem,
} from '@/services/entities/dashboard.service';
import { TimelineApiService, type TimelineItem } from '@/services/entities/topic.service';
import { ContentRevisionApiService } from '@/services/entities/content-revision.service';

const mockReplace = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mockReplace }),
  usePathname: () => APP_ROUTES.REVIEW,
  useSearchParams: () => new URLSearchParams(),
}));

const DAY_MS = 24 * 60 * 60 * 1000;
const COLLAPSE_ALL_LABEL = 'Thu gọn tất cả';
const EXPAND_ALL_LABEL = 'Mở tất cả';

const makeItem = (
  overrides: Partial<ReviewQueueItem> & Pick<ReviewQueueItem, 'id' | 'type' | 'title'>,
): ReviewQueueItem => ({
  submitterId: 'user-1',
  submitterName: 'Nguyễn Văn A',
  submittedAt: new Date(Date.now() - DAY_MS).toISOString(),
  ...overrides,
});

const SAMPLE_MULTI_GROUP_ITEMS: ReviewQueueItem[] = [
  makeItem({
    id: 'rev-1',
    type: ReviewQueueType.REVISION,
    title: 'Bản sửa Bạch Đằng',
    submitterId: 'user-a',
    submitterName: 'Nguyễn Văn A',
    submittedAt: new Date(Date.now() - 4 * DAY_MS).toISOString(),
  }),
  makeItem({
    id: 'rev-2',
    type: ReviewQueueType.REVISION,
    title: 'Bản sửa Chi Lăng',
    submitterId: 'user-a',
    submitterName: 'Nguyễn Văn A',
    submittedAt: new Date(Date.now() - 2 * DAY_MS).toISOString(),
  }),
  makeItem({
    id: 'tl-1',
    type: ReviewQueueType.TIMELINE,
    title: 'Dòng thời gian Thời Trần',
    submitterId: 'user-a',
    submitterName: 'Nguyễn Văn A',
    submittedAt: new Date(Date.now() - DAY_MS).toISOString(),
  }),
  makeItem({
    id: 'blog-1',
    type: ReviewQueueType.BLOG,
    title: 'Blog Đại Việt',
    submitterId: 'user-a',
    submitterName: 'Nguyễn Văn A',
    submittedAt: new Date(Date.now() - 0.5 * DAY_MS).toISOString(),
  }),
  makeItem({
    id: 'art-1',
    type: ReviewQueueType.ARTICLE,
    title: 'Bài viết Ngô Quyền',
    submitterId: 'user-b',
    submitterName: 'Trần Thị B',
    submittedAt: new Date(Date.now() - DAY_MS).toISOString(),
  }),
];

const makeManyItems = (count: number): ReviewQueueItem[] =>
  Array.from({ length: count }, (_, idx) =>
    makeItem({
      id: `item-${idx + 1}`,
      type: idx % 2 === 0 ? ReviewQueueType.ARTICLE : ReviewQueueType.TIMELINE,
      title: `Nội dung số ${idx + 1}`,
      submitterId: `user-${(idx % 3) + 1}`,
      submitterName: `Tác giả ${(idx % 3) + 1}`,
      submittedAt: new Date(Date.now() - (count - idx) * 60 * 60 * 1000).toISOString(),
    }),
  );

describe('ReviewHubView tab count badges & direct modal', () => {
  beforeEach(() => {
    mockReplace.mockReset();
    vi.restoreAllMocks();
  });

  it('hides 0 badges after loading while keeping positive counts visible', async () => {
    const mockQueue: ReviewQueueData = {
      counts: {
        [ReviewQueueType.REVISION]: 2,
        [ReviewQueueType.ARTICLE]: 0,
        [ReviewQueueType.LESSON]: 0,
        [ReviewQueueType.LEARNING_PATH]: 0,
        [ReviewQueueType.TIMELINE]: 1,
        [ReviewQueueType.BLOG]: 1,
        [ReviewQueueType.REPORT]: 0,
      },
      total: 4,
      items: SAMPLE_MULTI_GROUP_ITEMS.slice(0, 4),
    };

    vi.spyOn(DashboardApiService, 'getReviewQueue').mockResolvedValue(mockQueue);

    render(<ReviewHubView />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Tất cả/ })).toHaveTextContent('4');
    });

    const allTab = screen.getByRole('button', { name: /^Tất cả/ });
    const revisionTab = screen.getByRole('button', {
      name: new RegExp(`^${REVIEW_TYPE_LABELS[ReviewQueueType.REVISION]}`),
    });
    const articleTab = screen.getByRole('button', {
      name: new RegExp(`^${REVIEW_TYPE_LABELS[ReviewQueueType.ARTICLE]}`),
    });
    const lessonTab = screen.getByRole('button', {
      name: new RegExp(`^${REVIEW_TYPE_LABELS[ReviewQueueType.LESSON]}`),
    });
    const timelineTab = screen.getByRole('button', {
      name: new RegExp(`^${REVIEW_TYPE_LABELS[ReviewQueueType.TIMELINE]}`),
    });
    const blogTab = screen.getByRole('button', {
      name: new RegExp(`^${REVIEW_TYPE_LABELS[ReviewQueueType.BLOG]}`),
    });
    const reportTab = screen.getByRole('button', {
      name: new RegExp(`^${REVIEW_TYPE_LABELS[ReviewQueueType.REPORT]}`),
    });

    expect(within(allTab).getByText('4')).toBeInTheDocument();
    expect(within(revisionTab).getByText('2')).toBeInTheDocument();
    expect(within(timelineTab).getByText('1')).toBeInTheDocument();
    expect(within(blogTab).getByText('1')).toBeInTheDocument();

    expect(within(articleTab).queryByText('0')).not.toBeInTheDocument();
    expect(within(lessonTab).queryByText('0')).not.toBeInTheDocument();
    expect(within(reportTab).queryByText('0')).not.toBeInTheDocument();
  });

  it('shows ellipsis badges while loading and hides all badges when queue total is 0', async () => {
    let resolveQueue: ((value: ReviewQueueData) => void) | undefined;
    const pendingPromise = new Promise<ReviewQueueData>((resolve) => {
      resolveQueue = resolve;
    });

    vi.spyOn(DashboardApiService, 'getReviewQueue').mockReturnValue(pendingPromise);

    render(<ReviewHubView />);

    await waitFor(() => {
      expect(screen.getAllByText('…').length).toBeGreaterThan(0);
    });

    resolveQueue?.({
      counts: {
        [ReviewQueueType.REVISION]: 0,
        [ReviewQueueType.ARTICLE]: 0,
        [ReviewQueueType.LESSON]: 0,
        [ReviewQueueType.LEARNING_PATH]: 0,
        [ReviewQueueType.TIMELINE]: 0,
        [ReviewQueueType.BLOG]: 0,
        [ReviewQueueType.REPORT]: 0,
      },
      total: 0,
      items: [],
    });

    await waitFor(() => {
      expect(screen.queryByText('…')).not.toBeInTheDocument();
    });

    expect(screen.queryByText('0')).not.toBeInTheDocument();
  });

  it('renders Link to dedicated timeline review page instead of inline modal', async () => {
    const timelineItem = SAMPLE_MULTI_GROUP_ITEMS[2];
    const mockQueue: ReviewQueueData = {
      counts: {
        [ReviewQueueType.REVISION]: 0,
        [ReviewQueueType.ARTICLE]: 0,
        [ReviewQueueType.LESSON]: 0,
        [ReviewQueueType.LEARNING_PATH]: 0,
        [ReviewQueueType.TIMELINE]: 1,
        [ReviewQueueType.BLOG]: 0,
        [ReviewQueueType.REPORT]: 0,
      },
      total: 1,
      items: [timelineItem],
    };

    vi.spyOn(DashboardApiService, 'getReviewQueue').mockResolvedValue(mockQueue);
    const getTimelineSpy = vi.spyOn(TimelineApiService, 'get').mockResolvedValue({
      id: timelineItem.id,
      title: timelineItem.title,
      slug: 'dong-thoi-gian-thoi-tran',
      description: 'Mô tả dòng thời gian',
      coverImageUrl: null,
      displayOrder: 0,
      status: 'PENDING_REVIEW',
      createdAt: timelineItem.submittedAt,
      updatedAt: timelineItem.submittedAt,
      nodes: [],
    } as TimelineItem);

    render(<ReviewHubView />);

    await waitFor(() => {
      expect(screen.getByText(timelineItem.title)).toBeInTheDocument();
    });

    const link = screen.getByRole('link', { name: /Xem & duyệt/ });
    expect(link).toHaveAttribute('href', `/review/timeline/${timelineItem.id}`);
    expect(getTimelineSpy).not.toHaveBeenCalled();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('renders Link to dedicated revision review page instead of inline modal', async () => {
    const revItem = SAMPLE_MULTI_GROUP_ITEMS[0];
    vi.spyOn(DashboardApiService, 'getReviewQueue').mockResolvedValue({
      counts: {
        [ReviewQueueType.REVISION]: 1,
        [ReviewQueueType.ARTICLE]: 0,
        [ReviewQueueType.LESSON]: 0,
        [ReviewQueueType.LEARNING_PATH]: 0,
        [ReviewQueueType.TIMELINE]: 0,
        [ReviewQueueType.BLOG]: 0,
        [ReviewQueueType.REPORT]: 0,
      },
      total: 1,
      items: [revItem],
    });
    const detailSpy = vi
      .spyOn(ContentRevisionApiService, 'detail')
      .mockReturnValue(new Promise(() => undefined));

    render(<ReviewHubView />);

    await waitFor(() => {
      expect(screen.getByText(revItem.title)).toBeInTheDocument();
    });

    const link = screen.getByRole('link', { name: /Xem & duyệt/ });
    expect(link).toHaveAttribute('href', `/review/revision/${revItem.id}`);
    expect(detailSpy).not.toHaveBeenCalled();
    expect(mockReplace).not.toHaveBeenCalled();
  });
});

describe('ReviewQueueGroupedView', () => {
  it('hides redundant badges and Chờ lâu nhất when expanded, shows per-type chips when collapsed', () => {
    const singleGroupItems = SAMPLE_MULTI_GROUP_ITEMS.slice(0, 4);
    render(<ReviewQueueGroupedView items={singleGroupItems} onOpenItem={vi.fn()} />);

    const headerButton = screen.getByRole('button', { name: /Nguyễn Văn A/ });
    expect(headerButton).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Bản sửa Bạch Đằng')).toBeInTheDocument();
    expect(within(headerButton).getByText('(4)')).toBeInTheDocument();
    expect(within(headerButton).queryByText('4 mục')).not.toBeInTheDocument();
    expect(within(headerButton).queryByText(/Chờ lâu nhất/)).not.toBeInTheDocument();
    expect(
      within(headerButton).queryByText(`2 ${REVIEW_TYPE_LABELS[ReviewQueueType.REVISION]}`),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: COLLAPSE_ALL_LABEL })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: EXPAND_ALL_LABEL })).not.toBeInTheDocument();

    fireEvent.click(headerButton);

    expect(headerButton).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('Bản sửa Bạch Đằng')).not.toBeInTheDocument();
    expect(
      within(headerButton).getByText(`2 ${REVIEW_TYPE_LABELS[ReviewQueueType.REVISION]}`),
    ).toBeInTheDocument();
    expect(
      within(headerButton).getByText(`1 ${REVIEW_TYPE_LABELS[ReviewQueueType.TIMELINE]}`),
    ).toBeInTheDocument();
    expect(
      within(headerButton).getByText(`1 ${REVIEW_TYPE_LABELS[ReviewQueueType.BLOG]}`),
    ).toBeInTheDocument();
    expect(within(headerButton).getByText(/Chờ lâu nhất/)).toBeInTheDocument();
  });

  it('toggles expand/collapse all and reveals type breakdown chips only when collapsed', () => {
    render(<ReviewQueueGroupedView items={SAMPLE_MULTI_GROUP_ITEMS} onOpenItem={vi.fn()} />);

    const groupAButton = screen.getByRole('button', { name: /Nguyễn Văn A/ });
    const groupBButton = screen.getByRole('button', { name: /Trần Thị B/ });
    expect(groupAButton).toHaveAttribute('aria-expanded', 'true');
    expect(groupBButton).toHaveAttribute('aria-expanded', 'true');

    fireEvent.click(screen.getByRole('button', { name: COLLAPSE_ALL_LABEL }));

    expect(groupAButton).toHaveAttribute('aria-expanded', 'false');
    expect(groupBButton).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('Bản sửa Bạch Đằng')).not.toBeInTheDocument();
    expect(screen.queryByText('Bài viết Ngô Quyền')).not.toBeInTheDocument();
    expect(
      within(groupAButton).getByText(`2 ${REVIEW_TYPE_LABELS[ReviewQueueType.REVISION]}`),
    ).toBeInTheDocument();
    expect(
      within(groupBButton).getByText(`1 ${REVIEW_TYPE_LABELS[ReviewQueueType.ARTICLE]}`),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: EXPAND_ALL_LABEL }));

    expect(groupAButton).toHaveAttribute('aria-expanded', 'true');
    expect(groupBButton).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Bản sửa Bạch Đằng')).toBeInTheDocument();
    expect(
      within(groupAButton).queryByText(`2 ${REVIEW_TYPE_LABELS[ReviewQueueType.REVISION]}`),
    ).not.toBeInTheDocument();

    fireEvent.click(groupAButton);
    expect(screen.getByRole('button', { name: COLLAPSE_ALL_LABEL })).toBeInTheDocument();
    fireEvent.click(groupBButton);
    expect(screen.getByRole('button', { name: EXPAND_ALL_LABEL })).toBeInTheDocument();
  });

  it('calls onOpenItem for REPORT items while rendering dedicated Links for reviewable types', () => {
    const onOpenItem = vi.fn();
    const onOpen = vi.fn();
    const reportItem = makeItem({ id: 'rep-1', type: ReviewQueueType.REPORT, title: 'Báo cáo vi phạm' });
    const articleItem = SAMPLE_MULTI_GROUP_ITEMS[4];
    const { rerender } = render(
      <ReviewQueueGroupedView items={[reportItem, articleItem]} onOpenItem={onOpenItem} onOpen={onOpen} />,
    );

    expect(screen.getByRole('link', { name: /Xem & duyệt/ })).toHaveAttribute(
      'href',
      `/review/article/${articleItem.id}`,
    );
    fireEvent.click(screen.getByRole('button', { name: /Xem & duyệt/ }));
    expect(onOpenItem).toHaveBeenCalledWith(reportItem);
    expect(onOpen).not.toHaveBeenCalled();

    rerender(<ReviewQueueGroupedView items={[reportItem]} onOpen={onOpen} />);
    fireEvent.click(screen.getByRole('button', { name: /Xem & duyệt/ }));
    expect(onOpen).toHaveBeenCalledWith(ReviewQueueType.REPORT);
  });

  it('paginates sorted items before grouping when total exceeds 10', () => {
    const manyItems = makeManyItems(12);
    render(<ReviewQueueGroupedView items={manyItems} onOpenItem={vi.fn()} />);

    expect(screen.getByText('Nội dung số 1')).toBeInTheDocument();
    expect(screen.getByText('Nội dung số 10')).toBeInTheDocument();
    expect(screen.queryByText('Nội dung số 11')).not.toBeInTheDocument();
    expect(screen.queryByText('Nội dung số 12')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '2' }));

    expect(screen.queryByText('Nội dung số 1')).not.toBeInTheDocument();
    expect(screen.getByText('Nội dung số 11')).toBeInTheDocument();
    expect(screen.getByText('Nội dung số 12')).toBeInTheDocument();
  });
});

describe('ReviewHubView QueueTable pagination', () => {
  beforeEach(() => {
    mockReplace.mockReset();
    vi.restoreAllMocks();
  });

  it('renders TablePaginationBar in oldest-first view and pages cleanly', async () => {
    const manyItems = makeManyItems(12);
    vi.spyOn(DashboardApiService, 'getReviewQueue').mockResolvedValue({
      counts: {
        [ReviewQueueType.REVISION]: 0,
        [ReviewQueueType.ARTICLE]: 6,
        [ReviewQueueType.LESSON]: 0,
        [ReviewQueueType.LEARNING_PATH]: 0,
        [ReviewQueueType.TIMELINE]: 6,
        [ReviewQueueType.BLOG]: 0,
        [ReviewQueueType.REPORT]: 0,
      },
      total: 12,
      items: manyItems,
    });

    render(<ReviewHubView />);

    await waitFor(() => {
      expect(screen.getByRole('tab', { name: 'Chờ lâu nhất' })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('tab', { name: 'Chờ lâu nhất' }));

    expect(screen.getByText('Nội dung số 1')).toBeInTheDocument();
    expect(screen.getByText('Nội dung số 10')).toBeInTheDocument();
    expect(screen.queryByText('Nội dung số 11')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '2' }));

    expect(screen.queryByText('Nội dung số 1')).not.toBeInTheDocument();
    expect(screen.getByText('Nội dung số 11')).toBeInTheDocument();
    expect(screen.getByText('Nội dung số 12')).toBeInTheDocument();
  });

  it('uses unified queue view on Blog and Timeline tabs without inline approve buttons or sub-tabs', async () => {
    vi.spyOn(DashboardApiService, 'getReviewQueue').mockResolvedValue({
      counts: {
        [ReviewQueueType.REVISION]: 0,
        [ReviewQueueType.ARTICLE]: 0,
        [ReviewQueueType.LESSON]: 0,
        [ReviewQueueType.LEARNING_PATH]: 0,
        [ReviewQueueType.TIMELINE]: 1,
        [ReviewQueueType.BLOG]: 1,
        [ReviewQueueType.REPORT]: 0,
      },
      total: 2,
      items: [SAMPLE_MULTI_GROUP_ITEMS[2], SAMPLE_MULTI_GROUP_ITEMS[3]],
    });

    const { rerender } = render(<ReviewHubView />);
    await waitFor(() => {
      expect(screen.getByText('Blog Đại Việt')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${REVIEW_TYPE_LABELS[ReviewQueueType.BLOG]}`) }));
    expect(mockReplace).toHaveBeenCalledWith(`${APP_ROUTES.REVIEW}?tab=BLOG`);
    rerender(<ReviewHubView />);

    // Verify Blog tab via mocked search params using a fresh wrapper
    const nav = await import('next/navigation');
    vi.spyOn(nav, 'useSearchParams').mockReturnValue(new URLSearchParams('tab=BLOG') as ReturnType<typeof nav.useSearchParams>);
    rerender(<ReviewHubView />);
    expect(await screen.findByText('Blog Đại Việt')).toBeInTheDocument();
    expect(screen.queryByText('Dòng thời gian Thời Trần')).toBeNull();
    expect(screen.getByRole('link', { name: 'Xem & duyệt' })).toHaveAttribute('href', '/review/blog/blog-1');
    expect(screen.queryByRole('button', { name: 'Duyệt & Xuất bản' })).toBeNull();
    expect(screen.queryByText('Đã duyệt')).toBeNull();
    expect(screen.queryByText('Cần sửa')).toBeNull();

    vi.spyOn(nav, 'useSearchParams').mockReturnValue(new URLSearchParams('tab=TIMELINE') as ReturnType<typeof nav.useSearchParams>);
    rerender(<ReviewHubView />);
    expect(await screen.findByText('Dòng thời gian Thời Trần')).toBeInTheDocument();
    expect(screen.queryByText('Blog Đại Việt')).toBeNull();
    expect(screen.getByRole('link', { name: 'Xem & duyệt' })).toHaveAttribute('href', '/review/timeline/tl-1');
  });
});
