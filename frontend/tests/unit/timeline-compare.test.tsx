import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import {
  CompareCellDisplayKind,
  buildCompareScopeOptions,
  buildCompareScopeOptionsFromPeriods,
  buildCompareViewRows,
  formatCompareYearSpan,
  mapCompareItemToDetailPayload,
  parseOptionalYear,
  resolveCompareCellDisplayKind,
  resolveCompareNodeArticleCount,
  resolveCompareOptionAncestorPath,
  resolveDefaultComparePair,
} from '@/components/timeline/timeline-compare.util';
import type { PublicPeriodDto } from '@/services/entities/landing.dto';
import {
  normalizeVietnameseText,
  filterAndFlattenHierarchy,
  HIERARCHY_ALL_ROOTS_ID,
} from '@/components/common/hierarchy-tree-picker.util';
import { TimelineCompareView } from '@/components/timeline/TimelineCompareView';
import type { Era } from '@/components/timeline/sk-adapter';
import type { PublicTimelineCompareNodeItem } from '@/services/public/public-timeline-query.service';

const compareMock = vi.hoisted(() => vi.fn());

vi.mock('@/services/public/public-timeline-query.service', () => ({
  TimelineCompareMode: { OVERLAP_ONLY: 'OVERLAP_ONLY', ALL_YEARS: 'ALL_YEARS' },
  comparePublicTimelines: compareMock,
}));

function makeCompareItem(
  id: string,
  year: number,
  overrides: Partial<PublicTimelineCompareNodeItem> = {},
): PublicTimelineCompareNodeItem {
  return {
    id,
    title: `Sự kiện ${id}`,
    description: `Tóm tắt sự kiện ${id}`,
    imageUrl: null,
    year,
    endYear: null,
    dateText: null,
    dateLabel: String(year),
    timelineId: 'tl-alpha',
    timelineSlug: 'tl-alpha',
    timelineTitle: 'Dòng Alpha',
    topicId: null,
    topicName: 'Sự kiện lịch sử',
    primaryArticleSlug: id,
    ...overrides,
  };
}

function makeMockRootEras(): Era[] {
  return [
    {
      id: 'era-alpha',
      slug: 'era-alpha',
      title: 'Nhánh Alpha',
      periodLabel: '1900 – 2025',
      overview: '',
      subEras: [
        {
          id: 'sub-a1',
          eraId: 'era-alpha',
          slug: 'sub-a1',
          title: 'Giai đoạn Alpha 1',
          periodLabel: '1945 – 1946',
          summary: '',
          themeColor: 'green',
          timeNodes: [],
        },
      ],
    },
    {
      id: 'era-beta',
      slug: 'era-beta',
      title: 'Nhánh Beta',
      periodLabel: '1900 – 2025',
      overview: '',
      subEras: [
        {
          id: 'sub-b1',
          eraId: 'era-beta',
          slug: 'sub-b1',
          title: 'Giai đoạn Beta 1',
          periodLabel: '1945',
          summary: '',
          themeColor: 'amber',
          timeNodes: [],
        },
      ],
    },
    {
      id: 'era-gamma',
      slug: 'era-gamma',
      title: 'Nhánh Gamma',
      periodLabel: '1900 – 2025',
      overview: '',
      subEras: [
        {
          id: 'sub-g1',
          eraId: 'era-gamma',
          slug: 'sub-g1',
          title: 'Giai đoạn Gamma 1',
          periodLabel: '1945',
          summary: '',
          themeColor: 'green',
          timeNodes: [],
        },
      ],
    },
  ];
}

function makeMockCompareResponse() {
  const left = Array.from({ length: 20 }, (_, i) =>
    makeCompareItem(`a-1945-${i + 1}`, 1945, {
      title: `Mốc Alpha 1945 #${i + 1}`,
      dateLabel: i === 0 ? '19/8/1945' : '1945',
    }),
  );
  const right = [
    makeCompareItem('b-1945-1', 1945, {
      title: 'Mốc Beta 1945 #1',
      dateLabel: '19/8/1945',
      timelineId: 'tl-beta',
      timelineSlug: 'tl-beta',
      timelineTitle: 'Dòng Beta',
    }),
    makeCompareItem('b-1945-2', 1945, {
      title: 'Mốc Beta 1945 #2',
      timelineId: 'tl-beta',
      timelineSlug: 'tl-beta',
      timelineTitle: 'Dòng Beta',
    }),
  ];
  return {
    totalYears: 2,
    overlapYearsCount: 1,
    offset: 0,
    limit: 20,
    hasMore: false,
    rows: [{ year: 1945, yearLabel: '1945', left, right }],
  };
}

describe('timeline-compare.util & TimelineCompareView', () => {
  beforeEach(() => {
    compareMock.mockReset();
    compareMock.mockResolvedValue(makeMockCompareResponse());
  });

  it('supports arbitrary dynamic root eras and realmSummaries in pre-order DFS tree order', () => {
    const options = buildCompareScopeOptions(makeMockRootEras(), [
      { id: 'realm-only', slug: 'realm-only', title: 'Nhánh Chưa Tải', periodLabel: '', subEraCount: 0 },
    ]);
    const roots = options.filter((o) => o.depth === 0);
    expect(roots.map((r) => r.title)).toEqual([
      'Nhánh Chưa Tải',
      'Nhánh Alpha',
      'Nhánh Beta',
      'Nhánh Gamma',
    ]);
    // Con của từng nhánh gốc phải nằm ngay sau chính nhánh cha của nó (pre-order DFS),
    // không bị dồn xuống cuối sau các nhánh gốc khác.
    expect(options.map((o) => o.id)).toEqual([
      'realm-only',
      'era-alpha',
      'sub-a1',
      'era-beta',
      'sub-b1',
      'era-gamma',
      'sub-g1',
    ]);
    expect(resolveDefaultComparePair(options)).toEqual(['realm-only', 'era-alpha']);
  });

  it('applies cell display kinds, shared date badges, year parsing, and detail mapping', () => {
    expect(resolveCompareCellDisplayKind(0)).toBe(CompareCellDisplayKind.EMPTY);
    expect(resolveCompareCellDisplayKind(1)).toBe(CompareCellDisplayKind.DETAIL_CARD);
    expect(resolveCompareCellDisplayKind(5)).toBe(CompareCellDisplayKind.COMPACT_LIST);
    expect(parseOptionalYear(' -500 ')).toBe(-500);
    expect(parseOptionalYear('0')).toBeUndefined();
    expect(parseOptionalYear('')).toBeUndefined();

    const viewRows = buildCompareViewRows(makeMockCompareResponse().rows);
    expect(viewRows).toHaveLength(1);
    expect(viewRows[0].isOverlap).toBe(true);
    expect(viewRows[0].sharedDateLabels).toEqual(['19/8']);
    expect(viewRows[0].left[0].matchesOppositeDate).toBe(true);
    expect(viewRows[0].right[0].matchesOppositeDate).toBe(true);
    expect(viewRows[0].left[1].matchesOppositeDate).toBe(false);

    const payload = mapCompareItemToDetailPayload(viewRows[0].right[0].item);
    expect(payload.event.id).toBe('b-1945-1');
    expect(payload.event.year).toBe(1945);
    expect(payload.node.subEraId).toBe('tl-beta');
  });

  it('renders 20 vs 2 cell truncation, triggers onDetail, swaps sides, and has no hardcoded presets', async () => {
    const onDetail = vi.fn();
    render(
      <TimelineCompareView
        rootEras={makeMockRootEras()}
        matchesEventPredicate={() => true}
        onDetail={onDetail}
        onSave={vi.fn()}
        saved={[]}
      />,
    );

    await screen.findByText('Mốc Alpha 1945 #1');
    expect(screen.queryByText(/gợi ý|Chống Nguyên Mông|Chiến tranh Lạnh/i)).toBeNull();
    expect(screen.queryByText('Mốc Alpha 1945 #6')).toBeNull();
    expect(screen.getByRole('button', { name: /Xem thêm 10 mốc/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Xem tất cả \(20\)/i })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Xem tất cả \(20\)/i }));
    expect(screen.getByText('Mốc Alpha 1945 #20')).toBeTruthy();

    fireEvent.click(screen.getByText('Mốc Beta 1945 #1'));
    expect(onDetail).toHaveBeenCalledTimes(1);
    expect(onDetail.mock.calls[0][0].event.id).toBe('b-1945-1');

    const leftTrigger = screen.getByRole('button', { name: 'Chọn dòng thời gian cột trái' });
    const rightTrigger = screen.getByRole('button', { name: 'Chọn dòng thời gian cột phải' });
    expect(leftTrigger.getAttribute('data-selected-value')).toBe('era-alpha');
    expect(rightTrigger.getAttribute('data-selected-value')).toBe('era-beta');

    fireEvent.click(screen.getByRole('button', { name: 'Hoán đổi hai cột so sánh' }));
    await screen.findByText('Mốc Alpha 1945 #1');
    expect(leftTrigger.getAttribute('data-selected-value')).toBe('era-beta');
    expect(rightTrigger.getAttribute('data-selected-value')).toBe('era-alpha');
  });

  it('supports HierarchyTreePicker metadata, accent-insensitive search, root pills, branch toggle, and Escape close', async () => {
    const options = buildCompareScopeOptions(makeMockRootEras());
    const alphaRoot = options.find((o) => o.id === 'era-alpha')!;
    const alphaChild = options.find((o) => o.id === 'sub-a1')!;
    expect(alphaRoot.parentId).toBeNull();
    expect(alphaRoot.hasChildren).toBe(true);
    expect(alphaChild.parentId).toBe('era-alpha');
    expect(alphaChild.parentTitle).toBe('Nhánh Alpha');

    expect(normalizeVietnameseText('Giai đoạn Đồng bằng Đổi mới')).toBe(
      'giai doan dong bang doi moi',
    );
    const filtered = filterAndFlattenHierarchy(options, {
      query: 'giai doan beta',
      rootFilterId: HIERARCHY_ALL_ROOTS_ID,
      expandedIds: new Set<string>(),
    });
    expect(filtered.matchedCount).toBe(1);
    expect(filtered.visibleItems.map((item) => item.id)).toEqual(['era-beta', 'sub-b1']);

    render(
      <TimelineCompareView
        rootEras={makeMockRootEras()}
        matchesEventPredicate={() => true}
        onDetail={vi.fn()}
        onSave={vi.fn()}
        saved={[]}
      />,
    );

    const leftTrigger = screen.getByRole('button', { name: 'Chọn dòng thời gian cột trái' });
    fireEvent.click(leftTrigger);

    const pillGroup = screen.getByRole('group', { name: 'Lọc theo nhánh gốc' });
    fireEvent.click(within(pillGroup).getByRole('button', { name: 'Nhánh Beta' }));
    const listbox = screen.getByRole('listbox', { name: 'Chọn dòng thời gian cột trái' });
    expect(within(listbox).queryByText('Nhánh Alpha')).toBeNull();
    expect(within(listbox).getByText('Nhánh Beta')).toBeTruthy();

    fireEvent.click(within(listbox).getByRole('button', { name: 'Thu gọn Nhánh Beta' }));
    expect(within(listbox).queryByText('Giai đoạn Beta 1')).toBeNull();
    fireEvent.click(within(listbox).getByRole('button', { name: 'Mở rộng Nhánh Beta' }));
    expect(within(listbox).getByText('Giai đoạn Beta 1')).toBeTruthy();

    const searchInput = screen.getByLabelText('Tìm kiếm trong Chọn dòng thời gian cột trái');
    fireEvent.change(searchInput, { target: { value: 'giai doan beta' } });
    fireEvent.click(within(listbox).getByText('Giai đoạn Beta 1'));
    expect(screen.queryByRole('listbox', { name: 'Chọn dòng thời gian cột trái' })).toBeNull();
    expect(leftTrigger.getAttribute('data-selected-value')).toBe('sub-b1');

    fireEvent.click(leftTrigger);
    expect(screen.getByRole('listbox', { name: 'Chọn dòng thời gian cột trái' })).toBeTruthy();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('listbox', { name: 'Chọn dòng thời gian cột trái' })).toBeNull();
    await screen.findByText('Mốc Alpha 1945 #1');
  });

  it('prevents self-nesting and duplicate IDs when tocSubEras contains topicId === era.id', () => {
    const vnEra: Era = {
      id: 'vn-root',
      slug: 'lich-su-viet-nam',
      title: 'Lịch sử Việt Nam',
      periodLabel: '2879 TCN – nay',
      overview: '',
      subEras: [],
      tocSubEras: [
        {
          id: 'tl-vn-self',
          topicId: 'vn-root',
          parentId: null,
          eraId: 'vn-root',
          slug: 'tl-vn-self',
          title: 'Lịch sử Việt Nam',
          periodLabel: '2879 TCN – nay',
          summary: '',
          themeColor: 'green',
          timeNodes: [],
        },
        {
          id: 'sub-van-lang',
          topicId: 'topic-van-lang',
          parentId: 'tl-vn-self',
          eraId: 'vn-root',
          slug: 'van-lang',
          title: 'Văn Lang – Âu Lạc',
          periodLabel: '2879 – 179 TCN',
          summary: '',
          themeColor: 'green',
          timeNodes: [],
        },
      ],
    };
    const options = buildCompareScopeOptions([vnEra]);
    const ids = options.map((o) => o.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(options.filter((o) => o.parentId === o.id)).toEqual([]);
    expect(options.find((o) => o.id === 'vn-root')?.depth).toBe(0);
    const child = options.find((o) => o.id === 'topic-van-lang');
    expect(child?.parentId).toBe('vn-root');
    expect(child?.depth).toBe(1);

    const selfOnlyEra: Era = {
      ...vnEra,
      id: 'self-only',
      tocSubEras: [{ ...vnEra.tocSubEras![0], id: 'tl-self-only', topicId: 'self-only', eraId: 'self-only' }],
    };
    const selfOnlyOptions = buildCompareScopeOptions([selfOnlyEra]);
    expect(selfOnlyOptions).toHaveLength(1);
    expect(selfOnlyOptions[0].hasChildren).toBeUndefined();
  });

  it('deduplicates sibling timelines sharing topicId and falls back unresolved parentId to era.id', () => {
    const era: Era = {
      id: 'era-dup',
      slug: 'era-dup',
      title: 'Nhánh Trùng',
      periodLabel: '1900 – 2025',
      overview: '',
      subEras: [],
      tocSubEras: [
        {
          id: 'tl-alt-1',
          topicId: 'shared-topic',
          parentId: 'missing-parent',
          eraId: 'era-dup',
          slug: 'alt-1',
          title: 'Dòng chính',
          periodLabel: '1945 – 1954',
          summary: '',
          themeColor: 'green',
          timeNodes: [],
        },
        {
          id: 'tl-alt-2',
          topicId: 'shared-topic',
          parentId: 'tl-alt-1',
          eraId: 'era-dup',
          slug: 'alt-2',
          title: 'Dòng phụ',
          periodLabel: '1945 – 1954',
          summary: '',
          themeColor: 'amber',
          timeNodes: [],
        },
        {
          id: 'tl-child-before-parent',
          topicId: 'child-topic',
          parentId: 'tl-later-parent',
          eraId: 'era-dup',
          slug: 'child-before-parent',
          title: 'Mục con đến trước',
          periodLabel: '1950',
          summary: '',
          themeColor: 'green',
          timeNodes: [],
        },
        {
          id: 'tl-later-parent',
          topicId: 'later-parent-topic',
          parentId: null,
          eraId: 'era-dup',
          slug: 'later-parent',
          title: 'Mục cha đến sau',
          periodLabel: '1945 – 1975',
          summary: '',
          themeColor: 'green',
          timeNodes: [],
        },
        {
          id: '   ',
          topicId: '   ',
          parentId: null,
          eraId: 'era-dup',
          slug: 'empty',
          title: 'Trống',
          periodLabel: '',
          summary: '',
          themeColor: 'green',
          timeNodes: [],
        },
      ],
    };

    const options = buildCompareScopeOptions([era]);
    expect(options.map((o) => o.id)).toEqual([
      'era-dup',
      'shared-topic',
      'child-topic',
      'later-parent-topic',
    ]);
    expect(options.filter((o) => o.parentId === o.id)).toEqual([]);
    expect(options.find((o) => o.id === 'shared-topic')?.parentId).toBe('era-dup');
    expect(options.find((o) => o.id === 'child-topic')?.parentId).toBe('era-dup');
    expect(options.find((o) => o.id === 'child-topic')?.depth).toBe(1);
  });

  it('preserves realmSummaries order ahead of standalone eras and prioritizes major realms for defaults', () => {
    const standalone: Era = {
      id: 'standalone-test',
      slug: 'standalone-test',
      title: 'Test Time',
      periodLabel: '2020',
      overview: '',
      subEras: [],
    };
    const [alpha, beta] = makeMockRootEras();
    const optionsWithRealms = buildCompareScopeOptions(
      [standalone, alpha, beta],
      [
        { id: '', slug: 'empty', title: 'Rỗng', periodLabel: '', subEraCount: 0 },
        { id: 'era-beta', slug: 'era-beta', title: 'Nhánh Beta', periodLabel: '1900 – 2025', subEraCount: 1 },
        { id: 'era-alpha', slug: 'era-alpha', title: 'Nhánh Alpha', periodLabel: '1900 – 2025', subEraCount: 1 },
        { id: 'era-beta', slug: 'era-beta-dup', title: 'Nhánh Beta Trùng', periodLabel: '', subEraCount: 0 },
      ],
    );
    const roots = optionsWithRealms.filter((o) => o.depth === 0);
    expect(roots.map((r) => r.id)).toEqual(['era-beta', 'era-alpha', 'standalone-test']);
    expect(resolveDefaultComparePair(optionsWithRealms)).toEqual(['era-beta', 'era-alpha']);

    const optionsWithoutRealms = buildCompareScopeOptions([standalone, alpha, beta]);
    expect(resolveDefaultComparePair(optionsWithoutRealms)).toEqual(['era-alpha', 'era-beta']);
  });

  it('buildCompareScopeOptionsFromPeriods dựng đủ mũi tên xổ xuống cho mọi nhánh gốc và giữ thứ tự pre-order DFS', async () => {
    const realms = [
      { id: 'r-vn', slug: 'vn', title: 'Lịch sử Việt Nam', periodLabel: 'Bộ 15 tập', subEraCount: 2 },
      { id: 'r-world', slug: 'world', title: 'Lịch sử & Văn minh Thế giới', periodLabel: 'Nhân loại', subEraCount: 1 },
      { id: 'r-local', slug: 'local', title: 'Lịch sử Địa phương Việt Nam', periodLabel: '34 tỉnh', subEraCount: 1 },
    ];
    const makePeriod = (
      id: string,
      name: string,
      parentId: string | null,
      topicId: string | null,
      timeLabel = '',
    ): PublicPeriodDto => ({
      id,
      slug: id,
      name,
      parentId,
      topicId,
      timeLabel,
      summary: '',
      eyebrow: null,
      displayOrder: 0,
      hasChildren: false,
      coverImageUrl: null,
      nodeCount: 0,
      articleCount: 0,
      children: [],
    } as unknown as PublicPeriodDto);

    const periods: PublicPeriodDto[] = [
      makePeriod('r-vn', 'Lịch sử Việt Nam', null, 'topic-vn'),
      makePeriod('r-world', 'Lịch sử & Văn minh Thế giới', null, 'topic-world'),
      makePeriod('r-local', 'Lịch sử Địa phương Việt Nam', null, 'topic-local'),
      // Nút trung gian trùng id với realm (phải không làm rớt nút con phía dưới)
      makePeriod('vn-dup', 'Bản sao VN', 'r-vn', 'r-vn'),
      makePeriod('vn-c1', 'Cổ đại & Trung đại', 'vn-dup', 'topic-vn-c1'),
      makePeriod('w-c1', 'Thế giới Cận đại', 'r-world', 'topic-w-c1'),
      makePeriod('w-c1-1', 'Cách mạng Pháp', 'w-c1', 'topic-w-c1-1'),
      makePeriod('l-c1', 'Bắc Bộ', 'r-local', 'topic-l-c1'),
    ];

    const options = buildCompareScopeOptionsFromPeriods(periods, realms);
    expect(options.map((o) => o.id)).toEqual([
      'r-vn',
      'topic-vn-c1',
      'r-world',
      'topic-w-c1',
      'topic-w-c1-1',
      'r-local',
      'topic-l-c1',
    ]);
    expect(options.find((o) => o.id === 'r-vn')?.hasChildren).toBe(true);
    expect(options.find((o) => o.id === 'r-world')?.hasChildren).toBe(true);
    expect(options.find((o) => o.id === 'r-local')?.hasChildren).toBe(true);
    expect(options.find((o) => o.id === 'topic-w-c1')?.hasChildren).toBe(true);
    expect(options.find((o) => o.id === 'topic-w-c1-1')?.depth).toBe(2);
    expect(options.filter((o) => o.parentId === o.id)).toEqual([]);

    // Khi chỉ truyền 1 realm trong rootEras nhưng có compareScopeOptions đầy đủ,
    // picker vẫn phải hiển thị nút Thu gọn/Mở rộng cho nhánh Thế giới ngay từ đầu.
    render(
      <TimelineCompareView
        rootEras={[]}
        realmSummaries={realms}
        compareScopeOptions={options}
        matchesEventPredicate={() => true}
        onDetail={vi.fn()}
        onSave={vi.fn()}
        saved={[]}
      />,
    );

    const leftTrigger = screen.getByRole('button', { name: 'Chọn dòng thời gian cột trái' });
    fireEvent.click(leftTrigger);
    const listbox = screen.getByRole('listbox', { name: 'Chọn dòng thời gian cột trái' });
    expect(
      within(listbox).getByRole('button', { name: 'Thu gọn Lịch sử & Văn minh Thế giới' }),
    ).toBeTruthy();
    expect(
      within(listbox).getByRole('button', { name: 'Thu gọn Lịch sử Địa phương Việt Nam' }),
    ).toBeTruthy();
    await screen.findByText('Mốc Alpha 1945 #1');
  });

  it('formats year spans, resolves article counts, and maps relatedArticles + spanLabel to detail payload', () => {
    expect(formatCompareYearSpan(1945, null)).toBeNull();
    expect(formatCompareYearSpan(1945, 1945)).toBeNull();
    expect(formatCompareYearSpan(1945, 1940)).toBeNull();
    expect(formatCompareYearSpan(1945, 1954)).toBe('1945 – 1954');
    expect(formatCompareYearSpan(1945, 1954, true)).toBe('1945 – 1954 · 9 năm');
    expect(formatCompareYearSpan(-1, 1, true)).toBe('1 TCN – 1 · 1 năm');
    expect(formatCompareYearSpan(-2879, -258, true)).toBe('2879 TCN – 258 TCN · 2621 năm');

    const articles = [
      { id: 'a1', slug: 's1', title: 'Bài 1', categoryName: 'Chuyên đề' },
      { id: 'a2', slug: 's2', title: 'Bài 2', categoryName: 'Chuyên đề' },
      { id: 'a3', slug: 's3', title: 'Bài 3', categoryName: null },
    ];
    const multiItem = makeCompareItem('multi-1', -1, {
      endYear: 1,
      dateLabel: '1 TCN',
      articleCount: 3,
      articles,
    });
    expect(resolveCompareNodeArticleCount(multiItem)).toBe(3);
    expect(resolveCompareNodeArticleCount(makeCompareItem('len-only', 1945, { articles }))).toBe(3);
    expect(resolveCompareNodeArticleCount(makeCompareItem('slug-only', 1945))).toBe(1);
    expect(
      resolveCompareNodeArticleCount(
        makeCompareItem('none', 1945, { primaryArticleSlug: null }),
      ),
    ).toBe(0);

    const payload = mapCompareItemToDetailPayload(multiItem);
    expect(payload.event.relatedArticles).toEqual(articles);
    expect(payload.event.spanLabel).toBe('1 TCN – 1 · 1 năm');
    expect(payload.event.endYear).toBe(1);

    const singleYearPayload = mapCompareItemToDetailPayload(makeCompareItem('single-1', 1945));
    expect(singleYearPayload.event.relatedArticles).toEqual([]);
    expect(singleYearPayload.event.spanLabel).toBeUndefined();
  });

  it('exposes individual child timelines under topics with 2+ real timelines for direct search and selection', () => {
    const realms = [
      { id: 'tl-vn-root', topicId: 'topic-vn-root', slug: 'vn', title: 'Lịch sử Việt Nam', periodLabel: 'Bộ 15 tập', subEraCount: 2 },
    ];
    const makePeriod = (
      id: string,
      name: string,
      parentId: string | null,
      topicId: string | null,
      topicName: string,
      isVirtualTopic = false,
    ): PublicPeriodDto => ({
      id,
      slug: id,
      name,
      parentId,
      topicId,
      topicName,
      timeLabel: '',
      summary: '',
      eyebrow: null,
      displayOrder: 0,
      hasChildren: false,
      coverImageUrl: null,
      nodeCount: 0,
      articleCount: 0,
      isVirtualTopic,
      children: [],
    } as unknown as PublicPeriodDto);

    const periods: PublicPeriodDto[] = [
      makePeriod('tl-vn-root', 'Lịch sử Việt Nam', null, 'topic-vn-root', 'Lịch sử Việt Nam'),
      // Chủ đề chỉ có 1 timeline thật -> giữ gọn, KHÔNG sinh dòng thời gian con
      makePeriod('tl-solo', 'Dòng đơn lẻ', 'tl-vn-root', 'topic-solo', 'Thời kỳ Nguyên thủy'),
      // Chủ đề có 2 timeline thật -> xổ thêm 2 dòng thời gian con bên dưới để search/chọn thẳng
      makePeriod('tl-kccm-main', 'Kháng chiến chống Mỹ (Chính)', 'tl-vn-root', 'topic-kccm', 'Kháng chiến chống Mỹ & Đại thắng mùa Xuân 1975'),
      makePeriod('tl-kccm-demo', 'Đối chiếu Việt Nam hiện đại (1945 – 1975)', 'tl-vn-root', 'topic-kccm', 'Kháng chiến chống Mỹ & Đại thắng mùa Xuân 1975'),
    ];

    const options = buildCompareScopeOptionsFromPeriods(periods, realms);
    expect(options.map((o) => o.id)).toEqual([
      'topic-vn-root',
      'topic-solo',
      'topic-kccm',
      'tl-kccm-main',
      'tl-kccm-demo',
    ]);

    const soloTopic = options.find((o) => o.id === 'topic-solo');
    expect(soloTopic?.hasChildren).toBeUndefined();

    const kccmTopic = options.find((o) => o.id === 'topic-kccm');
    expect(kccmTopic?.hasChildren).toBe(true);

    const demoChild = options.find((o) => o.id === 'tl-kccm-demo');
    expect(demoChild).toMatchObject({
      id: 'tl-kccm-demo',
      parentId: 'topic-kccm',
      title: 'Đối chiếu Việt Nam hiện đại (1945 – 1975)',
      subtitle: 'Dòng thời gian',
      depth: 2,
    });

    const filtered = filterAndFlattenHierarchy(options, {
      query: 'doi chieu viet nam',
      rootFilterId: HIERARCHY_ALL_ROOTS_ID,
      expandedIds: new Set<string>(),
    });
    expect(filtered.matchedCount).toBe(1);
    expect(filtered.visibleItems.map((item) => item.id)).toEqual([
      'topic-vn-root',
      'topic-kccm',
      'tl-kccm-demo',
    ]);

    const optionById = new Map(options.map((o) => [o.id, o]));
    expect(resolveCompareOptionAncestorPath('tl-kccm-demo', optionById)).toBe(
      'Lịch sử Việt Nam › Kháng chiến chống Mỹ & Đại thắng mùa Xuân 1975',
    );
  });
});
