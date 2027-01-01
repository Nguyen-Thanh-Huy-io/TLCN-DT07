import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { listMock } = vi.hoisted(() => ({ listMock: vi.fn() }));

vi.mock('next/link', () => ({
  default: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('@/hooks/useSmartBack', () => ({ useRouteScrollRestoration: vi.fn() }));
vi.mock('@/utils/navigation-state.util', () => ({
  buildUrlWithReturnTo: (href: string) => href,
  getCurrentRelativeUrl: (href: string) => href,
  replaceCurrentUrlParams: vi.fn(),
  saveRouteScroll: vi.fn(),
}));
vi.mock('@/components/common/CommonUi', () => ({ ConfirmDeleteModal: () => null }));
vi.mock('@/components/common/AppToastHost', () => ({ appToast: { promise: vi.fn() } }));
vi.mock('@/services/auth/use-auth-session', () => ({
  useAuthSession: () => ({ id: 'me', role: 'ADMIN' }),
}));
vi.mock('@/services/auth/use-cms-access', () => ({
  CmsAction: { CREATE: 'create', ARCHIVE: 'archive', REVIEW: 'review' },
  CmsResource: { TIMELINE: 'timeline' },
  useCmsAccess: () => ({ can: () => false }),
}));
vi.mock('@/services/entities/topic.service', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/entities/topic.service')>();
  return {
    ...actual,
    TimelineApiService: { list: listMock, remove: vi.fn() },
    TopicApiService: { getTopicTree: vi.fn().mockResolvedValue([]) },
  };
});
vi.mock('@/features/timelines/components/TimelineTreeRow', () => ({
  TimelineTreeRow: () => null,
}));

import { TimelineList } from '@/features/timelines/components/TimelineList';

describe('TimelineList perf: lọc mine=true ở server', () => {
  beforeEach(() => {
    listMock.mockReset();
    listMock.mockResolvedValue({ items: [], total: 0, page: 1, limit: 100, totalPages: 1 });
  });

  it('gọi TimelineApiService.list với mine=true và không tải timeline của tác giả khác', async () => {
    render(<TimelineList />);
    await waitFor(() => expect(listMock).toHaveBeenCalled());
    await screen.findByText('Chưa có dòng thời gian nào của bạn.');

    expect(listMock).toHaveBeenCalledTimes(1);
    expect(listMock).toHaveBeenCalledWith(
      expect.objectContaining({ mine: true, page: 1, limit: 100 }),
    );
    for (const [arg] of listMock.mock.calls) {
      expect(arg.mine).toBe(true);
    }
  });
});
