import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ContentStatus, UserRole } from '@/constants/enums';
import { TimelineApiService, type TimelineItem } from '@/services/entities/topic.service';

const mockUser = vi.hoisted(() => ({
  id: 'admin-1',
  role: 'ADMIN',
  username: 'admin1',
  email: 'admin1@hisgo.vn',
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => '/timelines/tl-1',
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock('@/services/auth/use-auth-session', () => ({
  useAuthSession: () => mockUser,
}));

vi.mock('@/hooks/useSmartBack', () => ({
  useSmartBack: () => vi.fn(),
}));

vi.mock('@/components/common/AppToastHost', () => ({
  appToast: {
    promise: <T,>(promise: Promise<T>) => promise,
    success: vi.fn(),
    error: vi.fn(),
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

import { TimelineEditor } from '@/features/timelines/components/TimelineEditor';

function buildTimeline(overrides?: Partial<TimelineItem>): TimelineItem {
  return {
    id: 'tl-1',
    title: 'Dòng thời gian Nhà Trần',
    slug: 'dong-thoi-gian-nha-tran',
    description: 'Mô tả mẫu',
    coverImageUrl: null,
    displayOrder: 1,
    status: ContentStatus.PUBLISHED,
    topicId: 'topic-1',
    topic: { id: 'topic-1', name: 'Nhà Trần', slug: 'nha-tran' },
    authorId: 'mod-1',
    author: {
      id: 'mod-1',
      username: 'mod1',
      fullName: 'Biên tập viên 1',
      role: UserRole.MODERATOR,
    },
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    nodes: [],
    ...overrides,
  };
}

describe('TimelineEditor archive governance', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('gửi chỉ { status, archiveReason } khi ADMIN lưu trữ dòng thời gian của MODERATOR', async () => {
    const timeline = buildTimeline();
    vi.spyOn(TimelineApiService, 'get').mockResolvedValueOnce(timeline);
    const updateSpy = vi
      .spyOn(TimelineApiService, 'update')
      .mockResolvedValueOnce({ ...timeline, status: ContentStatus.ARCHIVED });

    render(<TimelineEditor timelineId={timeline.id} />);

    const archiveBtn = await screen.findByRole('button', { name: /Lưu trữ/i });
    fireEvent.click(archiveBtn);

    const dialog = await screen.findByRole('dialog');
    const reasonInput = dialog.querySelector('textarea');
    expect(reasonInput).not.toBeNull();
    fireEvent.change(reasonInput as HTMLTextAreaElement, {
      target: { value: '  Tạm gỡ để rà soát niên đại  ' },
    });

    const confirmBtn = Array.from(dialog.querySelectorAll('button')).find(
      (btn) => btn.textContent?.trim() === 'Lưu trữ',
    );
    expect(confirmBtn).toBeDefined();
    fireEvent.click(confirmBtn as HTMLButtonElement);

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledTimes(1);
    });
    expect(updateSpy).toHaveBeenCalledWith(timeline.id, {
      status: ContentStatus.ARCHIVED,
      archiveReason: 'Tạm gỡ để rà soát niên đại',
    });
  });

  it('ẩn nút Lưu trữ khi ADMIN xem dòng thời gian của ADMIN đồng cấp khác', async () => {
    const peerTimeline = buildTimeline({
      authorId: 'admin-2',
      author: {
        id: 'admin-2',
        username: 'reviewer2',
        fullName: 'Quang Khải Đặng',
        role: UserRole.ADMIN,
      },
    });
    vi.spyOn(TimelineApiService, 'get').mockResolvedValueOnce(peerTimeline);

    render(<TimelineEditor timelineId={peerTimeline.id} />);

    await screen.findByText('Quang Khải Đặng');
    expect(
      screen.queryByRole('button', { name: /Lưu trữ/i }),
    ).not.toBeInTheDocument();
  });

  it('MODERATOR mở dòng thời gian ARCHIVED của mình thấy lý do lưu trữ, sửa được và gửi duyệt lại', async () => {
    const prevRole = mockUser.role;
    const prevId = mockUser.id;
    mockUser.id = 'mod-1';
    mockUser.role = 'MODERATOR';
    try {
      const archivedTimeline = buildTimeline({
        status: ContentStatus.ARCHIVED,
        rejectionReason: 'Cần cập nhật lại mốc năm 1288',
      });
      vi.spyOn(TimelineApiService, 'get').mockResolvedValueOnce(archivedTimeline);
      const updateSpy = vi
        .spyOn(TimelineApiService, 'update')
        .mockResolvedValueOnce({
          ...archivedTimeline,
          status: ContentStatus.PENDING_REVIEW,
          rejectionReason: null,
        });

      render(<TimelineEditor timelineId={archivedTimeline.id} />);

      const banner = await screen.findByText('Lý do lưu trữ:');
      expect(banner.parentElement?.textContent).toContain(
        'Cần cập nhật lại mốc năm 1288',
      );
      expect(
        screen.getByRole('button', { name: /Lưu thay đổi/i }),
      ).toBeInTheDocument();

      const fieldset = document.querySelector('fieldset');
      expect(fieldset).not.toBeNull();
      expect(fieldset).not.toBeDisabled();

      fireEvent.click(screen.getByRole('button', { name: /Gửi duyệt lại/i }));

      await waitFor(() => {
        expect(updateSpy).toHaveBeenCalledTimes(1);
      });
      expect(updateSpy).toHaveBeenCalledWith(
        archivedTimeline.id,
        expect.objectContaining({ status: ContentStatus.PENDING_REVIEW }),
      );
    } finally {
      mockUser.id = prevId;
      mockUser.role = prevRole;
    }
  });

  it('MODERATOR mở URL dòng thời gian PUBLISHED của người khác bị chặn bằng EditorAccessDeniedView', async () => {
    const prevRole = mockUser.role;
    const prevId = mockUser.id;
    mockUser.id = 'mod-other';
    mockUser.role = 'MODERATOR';
    try {
      const otherTimeline = buildTimeline({
        authorId: 'mod-owner',
        slug: 'nha-tran-public',
        status: ContentStatus.PUBLISHED,
      });
      vi.spyOn(TimelineApiService, 'get').mockResolvedValueOnce(otherTimeline);

      render(<TimelineEditor timelineId={otherTimeline.id} />);

      expect(
        await screen.findByText('Không có quyền mở trang biên tập'),
      ).toBeInTheDocument();
      expect(document.querySelector('fieldset')).toBeNull();
      expect(
        screen.getByRole('link', { name: /Xem công khai/i }),
      ).toHaveAttribute('href', '/giai-doan/nha-tran-public');
    } finally {
      mockUser.id = prevId;
      mockUser.role = prevRole;
    }
  });
});
