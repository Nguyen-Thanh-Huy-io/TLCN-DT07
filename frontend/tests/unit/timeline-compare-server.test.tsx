import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { TimelineCompareView } from '@/components/timeline/TimelineCompareView';
import type { PublicRelatedArticleChipDto } from '@/services/entities/landing.dto';
import type { PublicTimelineCompareNodeItem } from '@/services/public/public-timeline-query.service';
import type { Era } from '@/components/timeline/sk-adapter';

const compareMock = vi.hoisted(() => vi.fn());

vi.mock('@/services/public/public-timeline-query.service', () => ({
  TimelineCompareMode: { OVERLAP_ONLY: 'OVERLAP_ONLY', ALL_YEARS: 'ALL_YEARS' },
  comparePublicTimelines: compareMock,
}));

const REALMS = [
  { id: 'realm-vn', slug: 'viet-nam', title: 'Việt Nam', periodLabel: '', subEraCount: 0 },
  { id: 'realm-world', slug: 'the-gioi', title: 'Thế giới', periodLabel: '', subEraCount: 0 },
];

function makeArticles(count: number, prefix: string): PublicRelatedArticleChipDto[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: `${prefix}-art-${idx + 1}`,
    slug: `${prefix}-slug-${idx + 1}`,
    title: `Bài viết ${prefix} #${idx + 1}`,
    categoryName: 'Chuyên đề',
  }));
}

function makeItem(
  id: string,
  year: number,
  title: string,
  overrides: Partial<PublicTimelineCompareNodeItem> = {},
): PublicTimelineCompareNodeItem {
  return {
    id,
    title,
    description: `Mô tả ${title}`,
    imageUrl: null,
    year,
    endYear: null,
    dateText: null,
    dateLabel: String(year),
    timelineId: 'tl-1',
    timelineSlug: 'tl-1',
    timelineTitle: 'Dòng 1',
    topicId: null,
    topicName: null,
    primaryArticleSlug: null,
    ...overrides,
  };
}

function makePage(years: number[], hasMore: boolean, total = 40) {
  return {
    totalYears: total,
    overlapYearsCount: 3,
    offset: 0,
    limit: 20,
    hasMore,
    rows: years.map((year) => ({
      year,
      yearLabel: `Năm ${year}`,
      left: [makeItem(`l-${year}`, year, `Trái ${year}`)],
      right: [makeItem(`r-${year}`, year, `Phải ${year}`)],
    })),
  };
}

function renderView(onDetail = vi.fn()) {
  render(
    <TimelineCompareView
      rootEras={[] as readonly Era[]}
      realmSummaries={REALMS}
      matchesEventPredicate={() => true}
      onDetail={onDetail}
      onSave={vi.fn()}
      saved={[]}
    />,
  );
  return onDetail;
}

describe('TimelineCompareView (server-driven)', () => {
  beforeEach(() => {
    compareMock.mockReset();
  });

  it('gọi server với 2 scope đã chọn + mode mặc định ALL_YEARS, tab không hiện số đếm', async () => {
    compareMock.mockResolvedValue(makePage([1945], false, 1));
    renderView();
    expect(screen.getByRole('status')).toBeTruthy();
    await screen.findByText('Trái 1945');
    expect(compareMock).toHaveBeenCalledTimes(1);
    expect(compareMock).toHaveBeenCalledWith(
      expect.objectContaining({
        leftScopeId: 'realm-vn',
        rightScopeId: 'realm-world',
        mode: 'ALL_YEARS',
        offset: 0,
        limit: 20,
      }),
    );
    expect(screen.getByRole('tab', { name: 'Chỉ năm giao thoa' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Tất cả các năm' })).toBeTruthy();
    expect(screen.getByPlaceholderText('Từ năm')).toBeTruthy();
    expect(screen.getByPlaceholderText('Đến năm')).toBeTruthy();
    expect(JSON.stringify(compareMock.mock.calls[0][0])).not.toContain('realm=all');
  });

  it('chuyển mode gọi lại server với OVERLAP_ONLY và hiện đúng thông báo khi chưa có năm giao thoa', async () => {
    compareMock.mockResolvedValueOnce(makePage([1945], false, 5));
    compareMock.mockResolvedValueOnce({ ...makePage([], false, 5), overlapYearsCount: 0 });
    renderView();
    await screen.findByText('Trái 1945');
    fireEvent.click(screen.getByRole('tab', { name: 'Chỉ năm giao thoa' }));
    await waitFor(() =>
      expect(compareMock).toHaveBeenLastCalledWith(
        expect.objectContaining({ mode: 'OVERLAP_ONLY' }),
      ),
    );
    await screen.findByText('Hai dòng thời gian này chưa có năm nào trùng nhau trong bộ lọc hiện tại');
    expect(screen.getByRole('button', { name: 'Xem tất cả 5 năm của hai bên' })).toBeTruthy();
  });

  it('hiển thị lỗi và cho phép thử lại', async () => {
    compareMock.mockRejectedValueOnce(new Error('boom'));
    compareMock.mockResolvedValueOnce(makePage([1954], false, 1));
    renderView();
    await screen.findByRole('alert');
    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    await screen.findByText('Trái 1954');
    expect(compareMock).toHaveBeenCalledTimes(2);
  });

  it('hiển thị trạng thái rỗng', async () => {
    compareMock.mockResolvedValue({ ...makePage([], false, 0), overlapYearsCount: 0 });
    renderView();
    await screen.findByText('Không tìm thấy dấu mốc phù hợp với bộ lọc hiện tại');
  });

  it('"+ Xem thêm 20 năm" nối thêm trang kế tiếp', async () => {
    const first = Array.from({ length: 20 }, (_, i) => 1000 + i);
    compareMock.mockResolvedValueOnce(makePage(first, true));
    compareMock.mockResolvedValueOnce(makePage([2000], false));
    renderView();
    await screen.findByText('Trái 1000');
    fireEvent.click(screen.getByRole('button', { name: '+ Xem thêm 20 năm' }));
    await screen.findByText('Trái 2000');
    expect(screen.getByText('Trái 1000')).toBeTruthy();
    expect(compareMock).toHaveBeenLastCalledWith(expect.objectContaining({ offset: 20 }));
    expect(screen.queryByRole('button', { name: '+ Xem thêm 20 năm' })).toBeNull();
  });

  it('bấm mốc mở chi tiết với payload ánh xạ từ node rút gọn', async () => {
    compareMock.mockResolvedValue(makePage([1945], false, 1));
    const onDetail = renderView();
    fireEvent.click((await screen.findByText('Trái 1945')).closest('[role="button"]')!);
    expect(onDetail).toHaveBeenCalledWith(
      expect.objectContaining({
        event: expect.objectContaining({ id: 'l-1945', title: 'Trái 1945', year: 1945 }),
        node: expect.objectContaining({ id: 'l-1945', sortYear: 1945 }),
      }),
    );
  });

  it('tự động quay về nhánh hợp lệ khi realmSummaries đổi và bỏ qua ID trùng/rỗng', async () => {
    compareMock.mockResolvedValue(makePage([1945], false, 1));
    const { rerender } = render(
      <TimelineCompareView
        rootEras={[] as readonly Era[]}
        realmSummaries={[
          { id: '', slug: 'empty', title: 'Rỗng', periodLabel: '', subEraCount: 0 },
          ...REALMS,
          { id: 'realm-vn', slug: 'vn-dup', title: 'Việt Nam Trùng', periodLabel: '', subEraCount: 0 },
        ]}
        matchesEventPredicate={() => true}
        onDetail={vi.fn()}
        onSave={vi.fn()}
        saved={[]}
      />,
    );
    await screen.findByText('Trái 1945');

    // Chọn một scope sẽ bị xóa ở lần rerender kế tiếp
    fireEvent.click(screen.getByRole('button', { name: 'Chọn dòng thời gian cột trái' }));
    fireEvent.click(screen.getByRole('option', { name: 'Thế giới' }));
    await waitFor(() =>
      expect(compareMock).toHaveBeenLastCalledWith(
        expect.objectContaining({ leftScopeId: 'realm-world', rightScopeId: 'realm-vn' }),
      ),
    );

    const nextRealms = [
      { id: 'realm-vn', slug: 'viet-nam', title: 'Việt Nam', periodLabel: '', subEraCount: 0 },
      { id: 'realm-local', slug: 'dia-phuong', title: 'Địa phương', periodLabel: '', subEraCount: 0 },
    ];
    rerender(
      <TimelineCompareView
        rootEras={[] as readonly Era[]}
        realmSummaries={nextRealms}
        matchesEventPredicate={() => true}
        onDetail={vi.fn()}
        onSave={vi.fn()}
        saved={[]}
      />,
    );
    await waitFor(() =>
      expect(compareMock).toHaveBeenLastCalledWith(
        expect.objectContaining({ leftScopeId: 'realm-vn', rightScopeId: 'realm-local' }),
      ),
    );
  });

  it('hiển thị đúng "3 bài viết" và truyền đủ 3 bài vào onDetail.event.relatedArticles', async () => {
    const articles = makeArticles(3, 'kp');
    compareMock.mockResolvedValue({
      totalYears: 1,
      overlapYearsCount: 1,
      offset: 0,
      limit: 20,
      hasMore: false,
      rows: [
        {
          year: 1945,
          yearLabel: '1945',
          left: [
            makeItem('multi-art-single', 1945, 'Mốc 3 bài viết đơn', {
              primaryArticleSlug: articles[0].slug,
              articleCount: 3,
              articles,
            }),
          ],
          right: [
            makeItem('multi-art-list-1', 1945, 'Mốc 3 bài viết danh sách 1', {
              primaryArticleSlug: articles[0].slug,
              articleCount: 3,
              articles,
            }),
            makeItem('multi-art-list-2', 1945, 'Mốc 1 bài viết danh sách 2', {
              primaryArticleSlug: 'only-one',
            }),
          ],
        },
      ],
    });

    const onDetail = renderView();
    const badges = await screen.findAllByText('3 bài viết');
    expect(badges).toHaveLength(2);
    expect(screen.getByText('1 bài viết')).toBeTruthy();

    fireEvent.click(screen.getByText('Mốc 3 bài viết đơn').closest('[role="button"]')!);
    expect(onDetail).toHaveBeenCalledWith(
      expect.objectContaining({
        event: expect.objectContaining({
          id: 'multi-art-single',
          relatedArticles: articles,
        }),
      }),
    );

    fireEvent.click(screen.getByText('Mốc 3 bài viết danh sách 1').closest('[role="button"]')!);
    expect(onDetail).toHaveBeenLastCalledWith(
      expect.objectContaining({
        event: expect.objectContaining({
          id: 'multi-art-list-1',
          relatedArticles: articles,
        }),
      }),
    );
  });

  it('hiển thị khoảng năm cho mốc nhiều năm khi dateLabel chưa chứa năm kết thúc và tránh lặp text', async () => {
    compareMock.mockResolvedValue({
      totalYears: 1,
      overlapYearsCount: 1,
      offset: 0,
      limit: 20,
      hasMore: false,
      rows: [
        {
          year: -2879,
          yearLabel: '2879 TCN',
          left: [
            makeItem('span-show-card', 1945, 'Kháng chiến chống Pháp', {
              endYear: 1954,
              dateLabel: '1945',
            }),
          ],
          right: [
            makeItem('span-hide-plain', -2879, 'Đã có năm kết thúc thường', {
              endYear: -258,
              dateLabel: '2879 – 258 TCN',
            }),
            makeItem('span-hide-dotted', -2879, 'Đã có năm kết thúc dấu chấm', {
              endYear: -1790,
              dateLabel: '2.879 – 1.790 TCN',
            }),
            makeItem('span-show-list', -2000, 'Chưa có năm kết thúc', {
              endYear: -1500,
              dateLabel: '2000 TCN',
            }),
          ],
        },
      ],
    });

    const onDetail = renderView();
    await screen.findByText('Kháng chiến chống Pháp');
    expect(screen.getByText('1945 – 1954')).toBeTruthy();
    expect(screen.getByText('2000 TCN – 1500 TCN')).toBeTruthy();
    expect(screen.queryByText('2879 TCN – 258 TCN')).toBeNull();
    expect(screen.queryByText('2879 TCN – 1790 TCN')).toBeNull();

    fireEvent.click(screen.getByText('Kháng chiến chống Pháp').closest('[role="button"]')!);
    expect(onDetail).toHaveBeenCalledWith(
      expect.objectContaining({
        event: expect.objectContaining({
          endYear: 1954,
          spanLabel: '1945 – 1954 · 9 năm',
        }),
      }),
    );
  });
});
