import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { MediaType } from '@/constants/enums';
import { isInternalUploadUrl, maskInternalUrlForInput } from '@/constants/api-url';
import { dateLabelOf, formatYear, sanitizeRichHtml } from '@/utils/common';
import { paginateItems } from '@/components/common/TablePaginationBar';
import { RevisionDocumentViewer } from '@/components/common/RevisionDocumentViewer';
import { ContentRevisionHistoryTrigger } from '@/components/common/ContentRevisionHistoryModal';
import { TimelineBlockItemEditor } from '@/features/lessons/components/builder/StructuredBlockEditors';
import { TimelineMediaRowEditor } from '@/features/lessons/components/builder/TimelineMediaRowEditor';
import { ImageBlockItemEditor } from '@/features/lessons/components/builder/RichBlockItemEditors';
import { timelineBlockPlugin } from '@/features/lessons/plugins/block-plugin.registry';
import {
  INTERACTIVE_VIDEO_PLACEHOLDER_ATTR,
  buildTimelineVideoIslandId,
  collectInteractiveBlocks,
} from '@/features/lessons/utils/interactive-media.strategy';
import {
  ImageSourceKind,
  LessonBlockItem,
  MediaAssetKind,
  TimelineSceneStyle,
  type ImageBlockData,
  type TimelineBlockData,
} from '@/features/lessons/types/block-builder.types';
import { LessonBlockType } from '@/features/lessons/types/editor.types';
import {
  formatQueueSubmittedTime,
  waitingLabel,
} from '@/features/review/components/ReviewQueueGroupedView';
import { ReviewHubView } from '@/features/review/components/ReviewHubView';
import { PendingRevisionBadge } from '@/features/revisions/PendingRevisionBadge';
import { usePendingRevisionMap } from '@/features/revisions/usePendingRevisionMap';
import { USER_ROLE } from '@/services/auth/public-auth.service';
import type { ContentRevisionItem } from '@/services/entities/content-revision.service';
import { ReviewQueueType, type ReviewQueueData } from '@/services/entities/dashboard.service';
import { PublicRevisionContentKind } from '@/services/public/public-content.service';

const mockUseAuthSession = vi.fn();
const mockPending = vi.fn();
const mockFetchPublicRevisionHistory = vi.fn();
const mockFetchPublicRevisionDiff = vi.fn();
const mockUploadMediaAssetFile = vi.fn();
const mockGetReviewQueue = vi.fn();
const mockRouterReplace = vi.fn();
const mockSearchParamsGet = vi.fn(() => null);

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mockRouterReplace, push: vi.fn(), back: vi.fn() }),
  usePathname: () => '/review',
  useSearchParams: () => ({ get: mockSearchParamsGet }),
}));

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

vi.mock('@/services/public/public-content.service', async () => {
  const actual = await vi.importActual<typeof import('@/services/public/public-content.service')>(
    '@/services/public/public-content.service',
  );
  return {
    ...actual,
    fetchPublicRevisionHistory: (...args: unknown[]) => mockFetchPublicRevisionHistory(...args),
    fetchPublicRevisionDiff: (...args: unknown[]) => mockFetchPublicRevisionDiff(...args),
  };
});

vi.mock('@/features/lessons/utils/interactive-media.strategy', async () => {
  const actual = await vi.importActual<
    typeof import('@/features/lessons/utils/interactive-media.strategy')
  >('@/features/lessons/utils/interactive-media.strategy');
  return {
    ...actual,
    uploadMediaAssetFile: (...args: unknown[]) => mockUploadMediaAssetFile(...args),
  };
});

vi.mock('@/services/entities/dashboard.service', async () => {
  const actual = await vi.importActual<typeof import('@/services/entities/dashboard.service')>(
    '@/services/entities/dashboard.service',
  );
  return {
    ...actual,
    DashboardApiService: {
      ...actual.DashboardApiService,
      getReviewQueue: () => mockGetReviewQueue(),
    },
  };
});

const YOUTUBE_URL = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';

function makeRevision(overrides: Partial<ContentRevisionItem> = {}): ContentRevisionItem {
  return {
    id: 'rev-1',
    contentType: 'ARTICLE',
    contentId: 'art-1',
    kind: 'PROPOSAL',
    status: 'PENDING',
    version: 2,
    title: 'Bài kiểm thử biên',
    payload: {},
    authorId: 'ed-1',
    reviewerId: null,
    reviewNote: null,
    reviewedAt: null,
    createdAt: '2026-12-29T10:00:00Z',
    updatedAt: '2026-12-29T10:00:00Z',
    author: { id: 'ed-1', username: 'editor1', role: USER_ROLE.MODERATOR },
    reviewer: null,
    ...overrides,
  };
}

function makeEmptyQueue(): ReviewQueueData {
  return {
    total: 1,
    counts: {
      [ReviewQueueType.REVISION]: 0,
      [ReviewQueueType.ARTICLE]: 1,
      [ReviewQueueType.LESSON]: 0,
      [ReviewQueueType.LEARNING_PATH]: 0,
      [ReviewQueueType.TIMELINE]: 0,
      [ReviewQueueType.BLOG]: 0,
      [ReviewQueueType.REPORT]: 0,
    },
    items: [
      {
        id: 'art-99',
        type: ReviewQueueType.ARTICLE,
        title: 'Bài chờ duyệt sau khi mạng phục hồi',
        submitterId: 'ed-1',
        submitterName: 'Biên tập viên 1',
        submittedAt: '2026-12-30T00:00:00.000Z',
      },
    ],
  };
}

describe('adversarial-resilience (Frontend)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseAuthSession.mockReturnValue({ id: 'ed-1', role: USER_ROLE.MODERATOR });
  });

  describe('1. Null / undefined / empty / malformed inputs', () => {
    it('handles null/undefined/blank inputs safely in URL helpers and sanitizeRichHtml', () => {
      for (const empty of [null, undefined, '', '   ']) {
        expect(isInternalUploadUrl(empty)).toBe(false);
        expect(maskInternalUrlForInput(empty)).toBe(empty ?? '');
      }
      expect(sanitizeRichHtml(null)).toBe('');
      expect(sanitizeRichHtml(undefined)).toBe('');
      expect(sanitizeRichHtml('')).toBe('');
    });

    it('collectInteractiveBlocks handles empty and partial TIMELINE blocks safely', () => {
      const blocks: LessonBlockItem[] = [
        {
          id: 'tl-empty',
          type: LessonBlockType.TIMELINE,
          title: 'Trống',
          subtitle: '',
          nodes: [],
        },
        {
          id: 'tl-partial',
          type: LessonBlockType.TIMELINE,
          title: 'Thiếu mediaList',
          subtitle: '',
          nodes: [
            { id: 'n1', year: '1945', title: 'A', description: '', mediaList: undefined },
            {
              id: 'n2',
              year: '1954',
              title: 'B',
              description: '',
              mediaList: [{ id: 'm1', type: MediaType.VIDEO, url: '' }],
            },
          ],
        },
      ];
      expect(collectInteractiveBlocks([])).toEqual([]);
      expect(collectInteractiveBlocks(blocks)).toEqual([]);
    });

    it('RevisionDocumentViewer renders safely with empty blocks, sources, changes, and null previousDocument', () => {
      const { container } = render(
        <RevisionDocumentViewer
          document={{
            title: 'Bản rỗng',
            summary: '',
            dateText: '',
            coverImageUrl: '',
            blocks: [],
            sources: [],
          }}
          previousDocument={null}
          showChanges={true}
          changes={[]}
          contentKind={PublicRevisionContentKind.ARTICLE}
        />,
      );
      expect(container).toBeTruthy();
      expect(screen.getByText('Bản rỗng')).toBeInTheDocument();
    });
  });

  describe('2. Negative / boundary / overflow values', () => {
    it('formatYear and dateLabelOf handle 0, negative, huge, NaN, and Infinity safely', () => {
      expect(formatYear(0)).toBe('');
      expect(formatYear(-179)).toBe('179 TCN');
      expect(formatYear(-100000)).toBe('100000 TCN');
      expect(formatYear(Number.MAX_SAFE_INTEGER)).toBe(String(Number.MAX_SAFE_INTEGER));
      expect(formatYear(Number.MIN_SAFE_INTEGER)).toBe(`${Math.abs(Number.MIN_SAFE_INTEGER)} TCN`);
      expect(formatYear(Number.NaN)).toBe('');
      expect(formatYear(Number.POSITIVE_INFINITY)).toBe('');
      expect(formatYear(Number.NEGATIVE_INFINITY)).toBe('');

      expect(dateLabelOf({ startYear: Number.NaN, endYear: Number.POSITIVE_INFINITY })).toBe('');
      expect(dateLabelOf({ startYear: -179, endYear: 938 })).toBe('179 TCN – 938');
    });

    it('formatQueueSubmittedTime and waitingLabel handle invalid, empty, epoch 0, and future dates', () => {
      const now = Date.UTC(2026, 11, 30, 8, 0, 0);
      expect(formatQueueSubmittedTime('not-a-date', now)).toEqual({ text: '—', overdue: false });
      expect(formatQueueSubmittedTime('', now)).toEqual({ text: '—', overdue: false });
      expect(waitingLabel('not-a-date', now)).toEqual({ text: '—', overdue: false });
      expect(waitingLabel('', now)).toEqual({ text: '—', overdue: false });

      const future = new Date(now + 86_400_000).toISOString();
      expect(formatQueueSubmittedTime(future, now).text).not.toContain('NaN');
      expect(waitingLabel(future, now)).toEqual({ text: 'Hôm nay', overdue: false });

      const epoch = new Date(0).toISOString();
      const epochResult = formatQueueSubmittedTime(epoch, now);
      expect(epochResult.text).not.toContain('NaN');
      expect(epochResult.overdue).toBe(true);
    });

    it('paginateItems clamps page/pageSize against 0, negative, NaN, and overflow values', () => {
      const items = [1, 2, 3, 4, 5];
      for (const page of [0, -5, Number.NaN, 999999]) {
        for (const pageSize of [0, -1, Number.NaN, 1_000_000]) {
          const result = paginateItems(items, page, pageSize);
          expect(Number.isNaN(result.currentPage)).toBe(false);
          expect(Number.isNaN(result.totalPages)).toBe(false);
          expect(result.currentPage).toBeGreaterThanOrEqual(1);
          expect(result.currentPage).toBeLessThanOrEqual(result.totalPages);
          expect(result.pageItems.length).toBeGreaterThan(0);
        }
      }
      expect(paginateItems([], Number.NaN, Number.NaN)).toEqual({
        pageItems: [],
        currentPage: 1,
        totalPages: 1,
        startIndex: 0,
        endIndex: 0,
        totalItems: 0,
      });
    });

    it('TimelineBlockItemEditor handles 0 media and legacy 5 media without crashing', () => {
      const zeroBlock: TimelineBlockData = {
        id: 'tl-0',
        type: LessonBlockType.TIMELINE,
        title: '',
        subtitle: '',
        nodes: [{ id: 'n0', year: '1945', title: 'Trống', description: '', mediaList: [] }],
      };
      const fiveBlock: TimelineBlockData = {
        id: 'tl-5',
        type: LessonBlockType.TIMELINE,
        title: '',
        subtitle: '',
        nodes: [
          {
            id: 'n5',
            year: '1954',
            title: '5 tư liệu cũ',
            description: '',
            mediaList: Array.from({ length: 5 }, (_, idx) => ({
              id: `m-${idx}`,
              type: MediaType.IMAGE,
              url: `https://example.com/${idx}.jpg`,
              caption: `Tư liệu ${idx + 1}`,
            })),
          },
        ],
      };

      const { rerender } = render(<TimelineBlockItemEditor data={zeroBlock} onChange={vi.fn()} />);
      expect(screen.getByRole('button', { name: '+ Ảnh' })).toBeInTheDocument();

      rerender(<TimelineBlockItemEditor data={fiveBlock} onChange={vi.fn()} />);
      expect(screen.queryByRole('button', { name: '+ Ảnh' })).not.toBeInTheDocument();
      expect(screen.getByDisplayValue('Tư liệu 1')).toBeInTheDocument();
      expect(screen.getByDisplayValue('Tư liệu 5')).toBeInTheDocument();
    });
  });

  describe('3. Malicious strings (XSS / spoofed URLs / injection)', () => {
    it('does not misclassify spoofed external/protocol URLs as internal uploads', () => {
      expect(isInternalUploadUrl('https://evil.com/uploads/x.mp3')).toBe(false);
      expect(isInternalUploadUrl('http://localhost:5000.evil.com/uploads/x.mp3')).toBe(false);
      expect(isInternalUploadUrl("javascript:alert('/uploads/a.mp3')")).toBe(false);
      expect(isInternalUploadUrl('data:text/html,/uploads/x')).toBe(false);
    });

    it('strips evil iframes, onerror handlers, and javascript: URLs while preserving Timeline YouTube islands', () => {
      const strippedIframe = sanitizeRichHtml('<iframe src="https://evil.com/phish"></iframe><p>OK</p>');
      expect(strippedIframe).not.toContain('<iframe');
      expect(strippedIframe).toContain('OK');

      const xssBlock: TimelineBlockData = {
        id: 'tl-xss',
        type: LessonBlockType.TIMELINE,
        title: 'XSS test',
        subtitle: '',
        displayConfig: { sceneStyle: TimelineSceneStyle.CHRONO_MINIMAL, showImage: true },
        nodes: [
          {
            id: 'nx',
            year: '1975',
            title: 'Kiểm thử',
            description: 'Mô tả',
            mediaList: [
              {
                id: 'mx-img',
                type: MediaType.IMAGE,
                url: 'javascript:alert(1)',
                caption: '<img src=x onerror=alert(1)>',
              },
              {
                id: 'mx-vid',
                type: MediaType.VIDEO,
                url: 'javascript:alert(2)',
                caption: 'Video xấu',
              },
              {
                id: 'mx-yt',
                type: MediaType.VIDEO,
                url: YOUTUBE_URL,
                caption: 'Video hợp lệ',
              },
            ],
          },
        ],
      };

      const safeHtml = sanitizeRichHtml(timelineBlockPlugin.toHtml(xssBlock));
      const wrapper = document.createElement('div');
      wrapper.innerHTML = safeHtml;

      expect(wrapper.querySelectorAll('iframe').length).toBe(0);
      expect(wrapper.querySelectorAll('[onerror]').length).toBe(0);
      expect(wrapper.querySelectorAll('figcaption img').length).toBe(0);
      wrapper.querySelectorAll('[src], [href]').forEach((el) => {
        expect((el.getAttribute('src') ?? '').toLowerCase()).not.toContain('javascript:');
        expect((el.getAttribute('href') ?? '').toLowerCase()).not.toContain('javascript:');
      });
      expect(safeHtml).toContain(
        `${INTERACTIVE_VIDEO_PLACEHOLDER_ATTR}="${buildTimelineVideoIslandId('tl-xss', 0, 2)}"`,
      );
    });
  });

  describe('4. RBAC & authorization boundaries in UI', () => {
    it('usePendingRevisionMap restricts EDITOR to own authorId while ADMIN sees all', async () => {
      const revMine = makeRevision({ id: 'r1', contentId: 'a1', authorId: 'ed-1' });
      const revOther = makeRevision({ id: 'r2', contentId: 'a2', authorId: 'ed-2' });
      mockPending.mockResolvedValue([revMine, revOther]);

      mockUseAuthSession.mockReturnValue({ id: 'ed-1', role: USER_ROLE.MODERATOR });
      const editorHook = renderHook(() => usePendingRevisionMap('ARTICLE'));
      await waitFor(() => expect(editorHook.result.current.size).toBe(1));
      expect(editorHook.result.current.has('a1')).toBe(true);
      expect(editorHook.result.current.has('a2')).toBe(false);

      mockUseAuthSession.mockReturnValue({ id: 'admin-1', role: USER_ROLE.ADMIN });
      const adminHook = renderHook(() => usePendingRevisionMap('ARTICLE'));
      await waitFor(() => expect(adminHook.result.current.size).toBe(2));
      expect(adminHook.result.current.has('a1')).toBe(true);
      expect(adminHook.result.current.has('a2')).toBe(true);
    });

    it('PendingRevisionBadge never exposes /review/revision/ link to EDITOR', () => {
      const rev = makeRevision({ id: 'rev-secret' });

      mockUseAuthSession.mockReturnValue({ id: 'ed-1', role: USER_ROLE.MODERATOR });
      const { rerender } = render(
        <PendingRevisionBadge revision={rev} editHref="/articles/art-1" />,
      );
      const editorLink = screen.getByRole('link', { name: 'Có bản sửa chờ duyệt' });
      expect(editorLink).toHaveAttribute('href', '/articles/art-1');
      expect(editorLink.getAttribute('href')).not.toContain('/review/revision/');

      mockUseAuthSession.mockReturnValue({ id: 'admin-1', role: USER_ROLE.ADMIN });
      rerender(<PendingRevisionBadge revision={rev} editHref="/articles/art-1" />);
      expect(screen.getByRole('link', { name: 'Có bản sửa chờ duyệt' })).toHaveAttribute(
        'href',
        '/review/revision/rev-secret',
      );
    });
  });

  describe('5. Network failures, timeouts, and flaky dependencies', () => {
    it('usePendingRevisionMap degrades gracefully on timeout, 503, or null payload', async () => {
      mockPending.mockRejectedValueOnce(Object.assign(new Error('timeout'), { code: 'ECONNABORTED' }));
      const timeoutHook = renderHook(() => usePendingRevisionMap('ARTICLE'));
      await waitFor(() => expect(mockPending).toHaveBeenCalledTimes(1));
      expect(timeoutHook.result.current.size).toBe(0);

      mockPending.mockRejectedValueOnce(Object.assign(new Error('503'), { response: { status: 503 } }));
      const errHook = renderHook(() => usePendingRevisionMap('LESSON'));
      await waitFor(() => expect(mockPending).toHaveBeenCalledTimes(2));
      expect(errHook.result.current.size).toBe(0);

      mockPending.mockResolvedValueOnce(null);
      const nullHook = renderHook(() => usePendingRevisionMap('TOPIC'));
      await waitFor(() => expect(mockPending).toHaveBeenCalledTimes(3));
      expect(nullHook.result.current.size).toBe(0);
    });

    it('ContentRevisionHistoryTrigger shows fallback history and recovers via Quay lại danh sách on diff timeout', async () => {
      mockFetchPublicRevisionHistory.mockRejectedValueOnce(new Error('timeout'));
      mockFetchPublicRevisionDiff.mockRejectedValueOnce(new Error('503'));

      render(
        <ContentRevisionHistoryTrigger
          contentKind={PublicRevisionContentKind.ARTICLE}
          slug="bach-dang"
          title="Chiến thắng Bạch Đằng"
          publishedAt="2026-12-01T00:00:00Z"
        />,
      );

      fireEvent.click(screen.getByRole('button', { name: 'Lịch sử' }));
      await waitFor(() =>
        expect(
          screen.getByText('Đang hiển thị mốc xuất bản cơ bản do chưa thể kết nối danh sách chi tiết.'),
        ).toBeInTheDocument(),
      );

      fireEvent.click(screen.getByRole('button', { name: 'Xem phiên bản' }));
      await waitFor(() =>
        expect(
          screen.getByText('Chưa thể tải nội dung chi tiết cho phiên bản này.'),
        ).toBeInTheDocument(),
      );

      fireEvent.click(screen.getByRole('button', { name: 'Quay lại danh sách' }));
      expect(screen.getByText(/Phiên bản hiện hành/i)).toBeInTheDocument();
    });

    it('TimelineMediaRowEditor and ImageBlockItemEditor show Vietnamese error and unlock upload button on timeout/502', async () => {
      const file = new File(['abc'], 'photo.png', { type: 'image/png' });

      mockUploadMediaAssetFile.mockRejectedValueOnce(
        Object.assign(new Error('timeout'), { code: 'ECONNABORTED' }),
      );
      const { container: tlContainer } = render(
        <TimelineMediaRowEditor
          item={{ id: 'm1', type: MediaType.IMAGE, url: '' }}
          onChange={vi.fn()}
          onRemove={vi.fn()}
        />,
      );
      const tlFileInput = tlContainer.querySelector('input[type="file"]') as HTMLInputElement;
      fireEvent.change(tlFileInput, { target: { files: [file] } });
      await waitFor(() => expect(screen.getByRole('alert')).toBeInTheDocument());
      expect(screen.getByRole('button', { name: 'Tải ảnh' })).not.toBeDisabled();

      mockUploadMediaAssetFile.mockRejectedValueOnce(
        Object.assign(new Error('Bad Gateway'), { response: { status: 502 } }),
      );
      const imgData: ImageBlockData = {
        id: 'img-1',
        type: LessonBlockType.IMAGE,
        src: '',
        sourceType: ImageSourceKind.UPLOAD,
        mediaKind: MediaAssetKind.IMAGE,
      };
      const { container: imgContainer } = render(
        <ImageBlockItemEditor data={imgData} onChange={vi.fn()} />,
      );
      const imgFileInput = imgContainer.querySelector('input[type="file"]') as HTMLInputElement;
      fireEvent.change(imgFileInput, { target: { files: [file] } });
      await waitFor(() => expect(screen.getByText(/Lỗi kết nối khi tải tệp lên\.|Bad Gateway/i)).toBeInTheDocument());
      expect(screen.getByRole('button', { name: 'Tải tệp lên' })).not.toBeDisabled();
    });

    it('ReviewHubView shows role=alert on initial 503 and recovers when clicking Làm mới', async () => {
      mockGetReviewQueue
        .mockRejectedValueOnce({ response: { status: 503, data: { message: 'Hệ thống bận' } } })
        .mockResolvedValueOnce(makeEmptyQueue());

      render(<ReviewHubView />);
      await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Hệ thống bận'));

      fireEvent.click(screen.getByRole('button', { name: /Làm mới/i }));
      await waitFor(() =>
        expect(screen.getByText('Bài chờ duyệt sau khi mạng phục hồi')).toBeInTheDocument(),
      );
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
  });
});
