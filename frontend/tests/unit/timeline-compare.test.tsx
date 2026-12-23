import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import {
  CompareCellDisplayKind,
  CompareYearFilterMode,
  buildCompareScopeOptions,
  buildCompareYearRows,
  collectCompareEntriesForScope,
  resolveCompareCellDisplayKind,
  resolveDefaultComparePair,
} from '@/components/timeline/timeline-compare.util';
import {
  normalizeVietnameseText,
  filterAndFlattenHierarchy,
  HIERARCHY_ALL_ROOTS_ID,
} from '@/components/common/hierarchy-tree-picker.util';
import { TimelineCompareView } from '@/components/timeline/TimelineCompareView';
import type { Era, TimeNode, TimelineEvent } from '@/components/timeline/sk-adapter';

function makeEvent(
  id: string,
  year: number,
  overrides: Partial<TimelineEvent> = {},
): TimelineEvent {
  return {
    id,
    dateLabel: `${year}`,
    year,
    era: 'Era',
    subEra: 'Sub',
    category: 'Sự kiện lịch sử',
    categoryCode: 'su-kien',
    title: `Sự kiện ${id}`,
    slug: id,
    summary: `Tóm tắt sự kiện ${id}`,
    content: '',
    tags: [],
    tagItems: [],
    relatedArticles: [],
    ...overrides,
  };
}

function makeNode(id: string, subEraId: string, year: number, events: TimelineEvent[]): TimeNode {
  return {
    id,
    subEraId,
    dateLabel: `${year}`,
    sortYear: year,
    events,
  };
}

function makeMockRootEras(): Era[] {
  const alphaEvents1945 = Array.from({ length: 20 }, (_, i) =>
    makeEvent(`a-1945-${i + 1}`, 1945, {
      title: `Mốc Alpha 1945 #${i + 1}`,
      dateLabel: i === 0 ? '19/8/1945' : '1945',
    }),
  );
  const alphaEvents1946 = [makeEvent('a-1946-1', 1946, { title: 'Mốc Alpha riêng 1946' })];

  const betaEvents1945 = [
    makeEvent('b-1945-1', 1945, {
      title: 'Mốc Beta 1945 #1',
      dateLabel: '19/8/1945',
    }),
    makeEvent('b-1945-2', 1945, { title: 'Mốc Beta 1945 #2' }),
  ];

  const gammaEvents1945 = [makeEvent('g-1945-1', 1945, { title: 'Mốc Gamma 1945' })];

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
          timeNodes: [
            makeNode('n-a-1945', 'sub-a1', 1945, alphaEvents1945),
            makeNode('n-a-1946', 'sub-a1', 1946, alphaEvents1946),
          ],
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
          timeNodes: [makeNode('n-b-1945', 'sub-b1', 1945, betaEvents1945)],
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
          timeNodes: [makeNode('n-g-1945', 'sub-g1', 1945, gammaEvents1945)],
        },
      ],
    },
  ];
}

describe('timeline-compare.util & TimelineCompareView', () => {
  it('supports arbitrary dynamic root eras without hardcoding Vietnam or World', () => {
    const options = buildCompareScopeOptions(makeMockRootEras());
    const roots = options.filter((o) => o.depth === 0);
    expect(roots.map((r) => r.title)).toEqual(['Nhánh Alpha', 'Nhánh Beta', 'Nhánh Gamma']);
    const [left, right] = resolveDefaultComparePair(options);
    expect([left, right]).toEqual(['root:era-alpha', 'root:era-beta']);
  });

  it('applies cell display kinds, overlap filtering, shared date badges, and year bounds', () => {
    expect(resolveCompareCellDisplayKind(0)).toBe(CompareCellDisplayKind.EMPTY);
    expect(resolveCompareCellDisplayKind(1)).toBe(CompareCellDisplayKind.DETAIL_CARD);
    expect(resolveCompareCellDisplayKind(5)).toBe(CompareCellDisplayKind.COMPACT_LIST);

    const eras = makeMockRootEras();
    const options = buildCompareScopeOptions(eras);
    const leftOpt = options.find((o) => o.id === 'root:era-alpha');
    const rightOpt = options.find((o) => o.id === 'root:era-beta');

    const leftEntries = collectCompareEntriesForScope(eras, leftOpt, () => true);
    const rightEntries = collectCompareEntriesForScope(eras, rightOpt, () => true);

    const overlap = buildCompareYearRows(leftEntries, rightEntries, {
      filterMode: CompareYearFilterMode.OVERLAP_ONLY,
    });
    expect(overlap.summary.totalYears).toBe(2);
    expect(overlap.summary.overlapYears).toBe(1);
    expect(overlap.rows.map((r) => r.year)).toEqual([1945]);
    expect(overlap.rows[0].sharedDateLabels).toEqual(['19/8']);
    expect(overlap.rows[0].left[0].matchesOppositeDate).toBe(true);
    expect(overlap.rows[0].right[0].matchesOppositeDate).toBe(true);

    const allYears = buildCompareYearRows(leftEntries, rightEntries, {
      filterMode: CompareYearFilterMode.ALL_YEARS,
    });
    expect(allYears.rows.map((r) => r.year)).toEqual([1945, 1946]);
    expect(allYears.rows[1].right).toHaveLength(0);

    const bounded = buildCompareYearRows(leftEntries, rightEntries, {
      filterMode: CompareYearFilterMode.ALL_YEARS,
      yearFrom: 1946,
      yearTo: 1946,
    });
    expect(bounded.rows.map((r) => r.year)).toEqual([1946]);
  });

  it('renders 20 vs 2 cell truncation, triggers onDetail, swaps sides, and has no hardcoded presets', () => {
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

    // No hardcoded suggestion/preset buttons
    expect(screen.queryByText(/gợi ý|Chống Nguyên Mông|Chiến tranh Lạnh/i)).toBeNull();

    // 20 events on left are capped to 5 initially (sorted: #1 matched date first, then #10, #11, #12, #13)
    expect(screen.getByText('Mốc Alpha 1945 #1')).toBeTruthy();
    expect(screen.getByText('Mốc Alpha 1945 #10')).toBeTruthy();
    expect(screen.queryByText('Mốc Alpha 1945 #2')).toBeNull();
    expect(screen.getByRole('button', { name: /Xem thêm 10 mốc/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Xem tất cả \(20\)/i })).toBeTruthy();

    // Expand all 20
    fireEvent.click(screen.getByRole('button', { name: /Xem tất cả \(20\)/i }));
    expect(screen.getByText('Mốc Alpha 1945 #2')).toBeTruthy();
    expect(screen.getByText('Mốc Alpha 1945 #20')).toBeTruthy();

    // Click an event opens detail rightbar callback
    fireEvent.click(screen.getByText('Mốc Beta 1945 #1'));
    expect(onDetail).toHaveBeenCalledTimes(1);
    expect(onDetail.mock.calls[0][0].event.id).toBe('b-1945-1');

    // Swap columns flips left/right HierarchyTreePicker triggers without `└`
    const leftTrigger = screen.getByRole('button', { name: 'Chọn dòng thời gian cột trái' });
    const rightTrigger = screen.getByRole('button', { name: 'Chọn dòng thời gian cột phải' });
    expect(leftTrigger.getAttribute('data-selected-value')).toBe('root:era-alpha');
    expect(rightTrigger.getAttribute('data-selected-value')).toBe('root:era-beta');
    expect(leftTrigger.textContent).not.toContain('└');
    expect(leftTrigger.textContent).toContain('Nhánh Alpha');

    fireEvent.click(screen.getByRole('button', { name: 'Hoán đổi hai cột so sánh' }));
    expect(leftTrigger.getAttribute('data-selected-value')).toBe('root:era-beta');
    expect(rightTrigger.getAttribute('data-selected-value')).toBe('root:era-alpha');
  });

  it('supports HierarchyTreePicker metadata, accent-insensitive search, root pills, branch toggle, and Escape close', () => {
    const options = buildCompareScopeOptions(makeMockRootEras());
    const alphaRoot = options.find((o) => o.id === 'root:era-alpha')!;
    const alphaChild = options.find((o) => o.id === 'sub:sub-a1')!;
    expect(alphaRoot.parentId).toBeNull();
    expect(alphaRoot.hasChildren).toBe(true);
    expect(alphaChild.parentId).toBe('root:era-alpha');
    expect(alphaChild.parentTitle).toBe('Nhánh Alpha');
    expect(alphaChild.hasChildren).toBe(false);

    expect(normalizeVietnameseText('Giai đoạn Đồng bằng Đổi mới')).toBe(
      'giai doan dong bang doi moi',
    );
    const filtered = filterAndFlattenHierarchy(
      options.map((opt) => ({
        id: opt.id,
        parentId: opt.parentId,
        rootId: opt.rootId,
        title: opt.title,
        subtitle: opt.periodLabel,
        depth: opt.depth,
        badgeCount: opt.nodeCount,
        hasChildren: opt.hasChildren,
      })),
      {
        query: 'giai doan beta',
        rootFilterId: HIERARCHY_ALL_ROOTS_ID,
        expandedIds: new Set<string>(),
      },
    );
    expect(filtered.matchedCount).toBe(1);
    expect(filtered.visibleItems.map((item) => item.id)).toEqual([
      'root:era-beta',
      'sub:sub-b1',
    ]);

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

    // Dynamic root pills rendered inside popover
    const pillGroup = screen.getByRole('group', { name: 'Lọc theo nhánh gốc' });
    fireEvent.click(within(pillGroup).getByRole('button', { name: 'Nhánh Beta' }));
    const listbox = screen.getByRole('listbox', { name: 'Chọn dòng thời gian cột trái' });
    expect(within(listbox).queryByText('Nhánh Alpha')).toBeNull();
    expect(within(listbox).getByText('Nhánh Beta')).toBeTruthy();

    // Collapse & re-expand branch
    fireEvent.click(within(listbox).getByRole('button', { name: 'Thu gọn Nhánh Beta' }));
    expect(within(listbox).queryByText('Giai đoạn Beta 1')).toBeNull();
    fireEvent.click(within(listbox).getByRole('button', { name: 'Mở rộng Nhánh Beta' }));
    expect(within(listbox).getByText('Giai đoạn Beta 1')).toBeTruthy();

    // Accent-insensitive search keeps ancestor & selects nested node
    const searchInput = screen.getByLabelText('Tìm kiếm trong Chọn dòng thời gian cột trái');
    fireEvent.change(searchInput, { target: { value: 'giai doan beta' } });
    fireEvent.click(within(listbox).getByText('Giai đoạn Beta 1'));
    expect(screen.queryByRole('listbox', { name: 'Chọn dòng thời gian cột trái' })).toBeNull();
    expect(leftTrigger.getAttribute('data-selected-value')).toBe('sub:sub-b1');
    expect(leftTrigger.textContent).toContain('Nhánh Beta ›');
    expect(leftTrigger.textContent).toContain('Giai đoạn Beta 1');

    // Escape closes open popover
    fireEvent.click(leftTrigger);
    expect(screen.getByRole('listbox', { name: 'Chọn dòng thời gian cột trái' })).toBeTruthy();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('listbox', { name: 'Chọn dòng thời gian cột trái' })).toBeNull();
  });
});
