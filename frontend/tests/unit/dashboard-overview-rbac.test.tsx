import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ContentStatus, UserRole } from '@/constants/enums';
import {
  ContentStockCard,
  DashboardView,
  MyWorkCard,
  RecentActivityTable,
} from '@/features/dashboard/components/DashboardParts';
import {
  DashboardActivityType,
  DashboardApiService,
  DashboardContentType,
  ReviewQueueType,
  type DashboardOverviewData,
  type RecentActivityItem,
} from '@/services/entities/dashboard.service';

const mockRoleState = { role: UserRole.MODERATOR };

vi.mock('@/services/auth/use-cms-access', () => ({
  CmsAction: {
    READ: 'READ',
    CREATE: 'CREATE',
  },
  CmsResource: {
    REVIEW_QUEUE: 'REVIEW_QUEUE',
    ARTICLE: 'ARTICLE',
    LESSON: 'LESSON',
    QUIZ: 'QUIZ',
    TIMELINE: 'TIMELINE',
  },
  useCmsAccess: () => ({
    user: { userId: 'u-1', role: mockRoleState.role },
    can: (action: string, resource: string) => {
      if (action === 'READ' && resource === 'REVIEW_QUEUE') {
        return mockRoleState.role === UserRole.ADMIN;
      }
      return mockRoleState.role !== UserRole.SUPERADMIN;
    },
  }),
}));

vi.mock('@/services/entities/dashboard.service', async () => {
  const actual = await vi.importActual<
    typeof import('@/services/entities/dashboard.service')
  >('@/services/entities/dashboard.service');
  return {
    ...actual,
    DashboardApiService: {
      ...actual.DashboardApiService,
      getOverview: vi.fn(),
    },
  };
});

const sampleActivities: RecentActivityItem[] = [
  {
    id: 'tl-1',
    title: 'Dòng thời gian Nhà Trần',
    type: DashboardActivityType.TIMELINE,
    status: ContentStatus.PUBLISHED,
    authorName: 'author_tl',
    updatedAt: '2026-11-10T00:00:00.000Z',
  },
  {
    id: 't-1',
    title: 'Chủ đề Trung Đại',
    type: DashboardActivityType.TOPIC,
    status: ContentStatus.PUBLISHED,
    authorName: '—',
    updatedAt: '2026-11-11T00:00:00.000Z',
  },
  {
    id: 'l-1',
    title: 'Bài học Bạch Đằng',
    type: DashboardActivityType.LESSON,
    status: ContentStatus.PUBLISHED,
    authorName: 'author_l',
    updatedAt: '2026-11-09T00:00:00.000Z',
  },
];

const sampleOverview: DashboardOverviewData = {
  contentStats: [
    {
      type: DashboardContentType.ARTICLE,
      total: 12,
      byStatus: {
        [ContentStatus.PUBLISHED]: 10,
        [ContentStatus.PENDING_REVIEW]: 2,
        [ContentStatus.DRAFT]: 0,
        [ContentStatus.REJECTED]: 0,
        [ContentStatus.ARCHIVED]: 0,
      },
    },
  ],
  reviewCounts: {
    [ReviewQueueType.REVISION]: 1,
    [ReviewQueueType.ARTICLE]: 0,
    [ReviewQueueType.LESSON]: 0,
    [ReviewQueueType.LEARNING_PATH]: 0,
    [ReviewQueueType.TIMELINE]: 0,
    [ReviewQueueType.BLOG]: 0,
    [ReviewQueueType.REPORT]: 0,
  },
  myWork: {
    drafts: 1,
    pending: 1,
    rejectedCount: 1,
    rejected: [],
    pendingItems: [],
  },
  recentActivities: sampleActivities,
};

describe('Dashboard overview RBAC & metrics', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRoleState.role = UserRole.MODERATOR;
    vi.mocked(DashboardApiService.getOverview).mockResolvedValue(sampleOverview);
  });

  it('MyWorkCard hiển thị badge "Bản sửa" và trỏ link về trang sửa nội dung gốc theo contentType + contentId', () => {
    render(
      <MyWorkCard
        work={{
          drafts: 0,
          pending: 2,
          rejectedCount: 2,
          rejected: [
            {
              id: 'rev-r1',
              type: ReviewQueueType.REVISION,
              title: 'Sửa bài học Lý Thường Kiệt',
              rejectionReason: 'Thiếu chú thích nguồn',
              updatedAt: '2026-11-10T00:00:00.000Z',
              contentType: 'LESSON',
              contentId: 'lesson-101',
            },
            {
              id: 'rev-r2',
              type: ReviewQueueType.REVISION,
              title: 'Sửa lộ trình Hiện đại',
              rejectionReason: null,
              updatedAt: '2026-11-09T00:00:00.000Z',
              contentType: 'LEARNING_PATH',
              contentId: 'lp-77',
            },
          ],
          pendingItems: [
            {
              id: 'rev-p1',
              type: ReviewQueueType.REVISION,
              title: 'Sửa bài viết Ngô Quyền',
              updatedAt: '2026-11-12T00:00:00.000Z',
              contentType: 'ARTICLE',
              contentId: 'article-55',
            },
            {
              id: 'rev-p2',
              type: ReviewQueueType.REVISION,
              title: 'Sửa dòng thời gian Tây Sơn',
              updatedAt: '2026-11-11T00:00:00.000Z',
              contentType: 'TIMELINE',
              contentId: 'tl-88',
            },
          ],
        }}
      />,
    );

    expect(screen.getAllByText('Bản sửa')).toHaveLength(2);
    expect(
      screen.getByRole('link', { name: 'Sửa bài học Lý Thường Kiệt' }),
    ).toHaveAttribute('href', '/lessons/lesson-101');
    expect(
      screen.getByRole('link', { name: 'Sửa lộ trình Hiện đại' }),
    ).toHaveAttribute('href', '/curriculum?pathId=lp-77');

    fireEvent.click(screen.getByRole('button', { name: /Chờ duyệt/i }));

    expect(
      screen.getByRole('link', { name: 'Sửa bài viết Ngô Quyền' }),
    ).toHaveAttribute('href', '/articles/article-55');
    expect(
      screen.getByRole('link', { name: 'Sửa dòng thời gian Tây Sơn' }),
    ).toHaveAttribute('href', '/timelines/tl-88');
  });

  it('RecentActivityTable hiển thị "Cập nhật gần đây của bạn", ẩn cột "Người tạo" và "Chủ đề" với MODERATOR', () => {
    render(<RecentActivityTable items={sampleActivities} isReviewer={false} />);

    expect(
      screen.getByRole('heading', { name: 'Cập nhật gần đây của bạn' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('columnheader', { name: 'Người tạo' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText('author_tl')).not.toBeInTheDocument();
    expect(screen.queryByText('author_l')).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Dòng thời gian' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Chủ đề' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText('Chủ đề Trung Đại')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Dòng thời gian' }));
    expect(screen.getByText('Dòng thời gian Nhà Trần')).toBeInTheDocument();
    expect(screen.queryByText('Bài học Bạch Đằng')).not.toBeInTheDocument();
  });

  it('RecentActivityTable hiển thị "Cập nhật gần đây", cột "Người tạo", cả "Dòng thời gian" và "Chủ đề" với ADMIN', () => {
    render(<RecentActivityTable items={sampleActivities} isReviewer />);

    expect(
      screen.getByRole('heading', { name: 'Cập nhật gần đây' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Cập nhật gần đây của bạn' }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('columnheader', { name: 'Người tạo' }),
    ).toBeInTheDocument();
    expect(screen.getByText('author_tl')).toBeInTheDocument();
    expect(screen.getByText('author_l')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Dòng thời gian' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Chủ đề' })).toBeInTheDocument();
    expect(screen.getByText('Chủ đề Trung Đại')).toBeInTheDocument();
  });

  it('ContentStockCard ẩn các trạng thái có số lượng bằng 0 trong chú thích', () => {
    render(<ContentStockCard stat={sampleOverview.contentStats[0]} />);

    expect(screen.getByText(/Xuất bản 10/i)).toBeInTheDocument();
    expect(screen.getByText(/Chờ duyệt 2/i)).toBeInTheDocument();
    expect(screen.queryByText(/Bản nháp/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Từ chối/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Lưu trữ/i)).not.toBeInTheDocument();
  });

  it('DashboardView đổi nhãn phạm vi Kho nội dung theo vai trò MODERATOR vs ADMIN', async () => {
    const { rerender } = render(<DashboardView />);

    await waitFor(() => {
      expect(screen.getByText('Kho nội dung công khai')).toBeInTheDocument();
    });
    expect(
      screen.getByRole('heading', { name: 'Cập nhật gần đây của bạn' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('columnheader', { name: 'Người tạo' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Chủ đề' }),
    ).not.toBeInTheDocument();

    mockRoleState.role = UserRole.ADMIN;
    rerender(<DashboardView />);

    await waitFor(() => {
      expect(
        screen.getByText('Kho nội dung xuất bản & chờ duyệt'),
      ).toBeInTheDocument();
    });
    expect(
      screen.getByRole('heading', { name: 'Cập nhật gần đây' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('columnheader', { name: 'Người tạo' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Chủ đề' })).toBeInTheDocument();
  });
});
