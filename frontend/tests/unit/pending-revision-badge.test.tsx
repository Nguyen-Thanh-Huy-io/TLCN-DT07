import React from 'react';
import { fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PendingRevisionBadge } from '@/features/revisions/PendingRevisionBadge';
import { usePendingRevisionMap } from '@/features/revisions/usePendingRevisionMap';
import { USER_ROLE } from '@/services/auth/public-auth.service';
import type { ContentRevisionItem } from '@/services/entities/content-revision.service';

const mockUseAuthSession = vi.fn();
const mockPending = vi.fn();

vi.mock('@/services/auth/use-auth-session', () => ({
  useAuthSession: () => mockUseAuthSession(),
}));

vi.mock('@/services/entities/content-revision.service', async () => {
  const actual = await vi.importActual<typeof import('@/services/entities/content-revision.service')>(
    '@/services/entities/content-revision.service',
  );
  return {
    ...actual,
    ContentRevisionApiService: {
      ...actual.ContentRevisionApiService,
      pending: () => mockPending(),
    },
  };
});

function makeRevision(overrides: Partial<ContentRevisionItem> = {}): ContentRevisionItem {
  return {
    id: 'rev-1',
    contentType: 'ARTICLE',
    contentId: 'art-1',
    kind: 'PROPOSAL',
    status: 'PENDING',
    version: 2,
    title: 'Chiến thắng Bạch Đằng',
    payload: {},
    authorId: 'editor-1',
    reviewerId: null,
    reviewNote: null,
    reviewedAt: null,
    createdAt: '2026-12-29T10:00:00Z',
    updatedAt: '2026-12-29T10:00:00Z',
    author: { id: 'editor-1', username: 'editor1', role: USER_ROLE.MODERATOR },
    reviewer: null,
    ...overrides,
  };
}

describe('PendingRevisionBadge', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders nothing when revision is missing', () => {
    mockUseAuthSession.mockReturnValue({ id: 'admin-1', role: USER_ROLE.ADMIN });
    const { container } = render(
      <PendingRevisionBadge revision={undefined} editHref="/articles/art-1" />,
    );
    expect(container.firstChild).toBeNull();
  });

  it('links reviewer (ADMIN) directly to the revision review detail route and stops propagation', () => {
    mockUseAuthSession.mockReturnValue({ id: 'admin-1', role: USER_ROLE.ADMIN });
    const onParentClick = vi.fn();

    render(
      <div onClick={onParentClick}>
        <PendingRevisionBadge revision={makeRevision()} editHref="/articles/art-1" />
      </div>,
    );

    const link = screen.getByRole('link', { name: 'Có bản sửa chờ duyệt' });
    expect(link).toHaveAttribute('href', '/review/revision/rev-1');

    fireEvent.click(link);
    expect(onParentClick).not.toHaveBeenCalled();
  });

  it('links editor (MODERATOR) to the provided editHref', () => {
    mockUseAuthSession.mockReturnValue({ id: 'editor-1', role: USER_ROLE.MODERATOR });

    render(
      <PendingRevisionBadge revision={makeRevision()} editHref="/articles/art-1" />,
    );

    const link = screen.getByRole('link', { name: 'Có bản sửa chờ duyệt' });
    expect(link).toHaveAttribute('href', '/articles/art-1');
  });

  it('renders a non-link badge when editor has no editHref', () => {
    mockUseAuthSession.mockReturnValue({ id: 'editor-1', role: USER_ROLE.MODERATOR });

    render(<PendingRevisionBadge revision={makeRevision()} />);

    expect(screen.getByText('Có bản sửa chờ duyệt').tagName).toBe('SPAN');
  });
});

describe('usePendingRevisionMap', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('filters by contentType and keeps all authors for reviewers', async () => {
    mockUseAuthSession.mockReturnValue({ id: 'admin-1', role: USER_ROLE.ADMIN });
    mockPending.mockResolvedValue([
      makeRevision({ id: 'rev-a1', contentType: 'ARTICLE', contentId: 'art-1', authorId: 'editor-1' }),
      makeRevision({ id: 'rev-a2', contentType: 'ARTICLE', contentId: 'art-2', authorId: 'editor-2' }),
      makeRevision({ id: 'rev-l1', contentType: 'LESSON', contentId: 'les-1', authorId: 'editor-1' }),
    ]);

    const { result } = renderHook(() => usePendingRevisionMap('ARTICLE'));

    await waitFor(() => {
      expect(result.current.size).toBe(2);
    });
    expect(result.current.get('art-1')?.id).toBe('rev-a1');
    expect(result.current.get('art-2')?.id).toBe('rev-a2');
    expect(result.current.has('les-1')).toBe(false);
  });

  it('filters to only own revisions for non-reviewers', async () => {
    mockUseAuthSession.mockReturnValue({ id: 'editor-1', role: USER_ROLE.MODERATOR });
    mockPending.mockResolvedValue([
      makeRevision({ id: 'rev-own', contentType: 'ARTICLE', contentId: 'art-1', authorId: 'editor-1' }),
      makeRevision({ id: 'rev-other', contentType: 'ARTICLE', contentId: 'art-2', authorId: 'editor-2' }),
    ]);

    const { result } = renderHook(() => usePendingRevisionMap('ARTICLE'));

    await waitFor(() => {
      expect(result.current.size).toBe(1);
    });
    expect(result.current.get('art-1')?.id).toBe('rev-own');
    expect(result.current.has('art-2')).toBe(false);
  });

  it('returns an empty map silently when the API fails', async () => {
    mockUseAuthSession.mockReturnValue({ id: 'editor-1', role: USER_ROLE.MODERATOR });
    mockPending.mockRejectedValue(new Error('403 Forbidden'));

    const { result } = renderHook(() => usePendingRevisionMap('TOPIC'));

    await waitFor(() => {
      expect(mockPending).toHaveBeenCalledTimes(1);
    });
    expect(result.current.size).toBe(0);
  });
});
