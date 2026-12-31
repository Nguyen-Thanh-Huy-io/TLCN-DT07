import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { motionValue } from 'framer-motion';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { Era, SubEra, TimeNode } from '@/components/timeline/sk-adapter';
import {
  collapseBreadcrumbSegments,
  formatHorizontalSubLabel,
  resolveSubEraAncestors,
} from '@/components/timeline/timeline-breadcrumb.util';
import {
  resolveCompareOptionAncestorPath,
  type CompareScopeOption,
} from '@/components/timeline/timeline-compare.util';
import { SubEraSection } from '@/components/timeline/TimelineSections';
import { TimelineStickyProgressBar } from '@/components/timeline/TimelineStickyProgressBar';
import { HorizontalTimelineRuler } from '@/components/timeline/HorizontalTimelineRuler';

function makeNode(id: string, subEraId: string, year: number, title: string): TimeNode {
  return {
    id,
    subEraId,
    dateLabel: `Năm ${year}`,
    sortYear: year,
    events: [
      {
        id: `ev-${id}`,
        dateLabel: `Năm ${year}`,
        year,
        era: 'Lịch sử Việt Nam',
        subEra: 'Giai đoạn mẫu',
        category: 'Sự kiện',
        categoryCode: 'su-kien',
        title,
        summary: 'Tóm tắt mẫu',
        tags: [],
        tagItems: [],
      },
    ],
  };
}

function makeSub(overrides: Partial<SubEra> & Pick<SubEra, 'id' | 'title'>): SubEra {
  return {
    slug: overrides.id,
    eraId: 'era-vn',
    periodLabel: '',
    summary: '',
    themeColor: 'amber',
    timeNodes: [makeNode(`n-${overrides.id}`, overrides.id, 1000, `Sự kiện ${overrides.id}`)],
    ...overrides,
  };
}

const DEEP_SUBS: SubEra[] = [
  makeSub({ id: 'lvl-2', parentId: 'era-vn', title: 'Cổ đại & Trung đại', topicName: 'Cổ đại & Trung đại' }),
  makeSub({ id: 'lvl-3', parentId: 'lvl-2', title: 'Bắc thuộc', topicName: 'Thời kỳ Bắc thuộc' }),
  makeSub({ id: 'lvl-4', parentId: 'lvl-3', title: 'Khởi nghĩa địa phương', topicName: 'Khởi nghĩa địa phương' }),
  makeSub({ id: 'lvl-5', parentId: 'lvl-4', title: 'Nhà Ngô', topicName: 'Nhà Ngô' }),
  makeSub({
    id: 'lvl-6',
    parentId: 'lvl-5',
    title: 'Chiến dịch 938',
    topicName: 'Ngô Quyền & Bạch Đằng',
  }),
];

const DEEP_ERA: Era = {
  id: 'era-vn',
  topicId: 'topic-vn',
  slug: 'lich-su-viet-nam',
  title: 'Lịch sử Việt Nam',
  periodLabel: '',
  overview: '',
  subEras: DEEP_SUBS,
  tocSubEras: DEEP_SUBS,
};

describe('Wave 5 Timeline Navigation UX', () => {
  beforeAll(() => {
    if (typeof globalThis.IntersectionObserver === 'undefined') {
      class MockIntersectionObserver implements IntersectionObserver {
        readonly root: Element | Document | null = null;
        readonly rootMargin = '';
        readonly thresholds: ReadonlyArray<number> = [];
        observe(): void {}
        unobserve(): void {}
        disconnect(): void {}
        takeRecords(): IntersectionObserverEntry[] {
          return [];
        }
      }
      globalThis.IntersectionObserver = MockIntersectionObserver;
    }
  });

  it('resolveSubEraAncestors chống chu trình và collapseBreadcrumbSegments rút gọn cấp sâu', () => {
    const ancestors = resolveSubEraAncestors(DEEP_SUBS[4], DEEP_ERA);
    expect(ancestors.map((s) => s.title)).toEqual([
      'Cổ đại & Trung đại',
      'Thời kỳ Bắc thuộc',
      'Khởi nghĩa địa phương',
      'Nhà Ngô',
    ]);

    const collapsed = collapseBreadcrumbSegments(ancestors, 2);
    expect(collapsed.visible.map((s) => s.title)).toEqual(['Cổ đại & Trung đại', 'Nhà Ngô']);
    expect(collapsed.collapsed.map((s) => s.title)).toEqual([
      'Thời kỳ Bắc thuộc',
      'Khởi nghĩa địa phương',
    ]);
    expect(collapsed.fullPathLabel).toBe(
      'Cổ đại & Trung đại › Thời kỳ Bắc thuộc › Khởi nghĩa địa phương › Nhà Ngô',
    );

    // Chống chu trình self/mutual
    const cyclicA = makeSub({ id: 'cyc-a', parentId: 'cyc-b', title: 'A' });
    const cyclicB = makeSub({ id: 'cyc-b', parentId: 'cyc-a', title: 'B' });
    const cyclicEra: Era = { ...DEEP_ERA, subEras: [cyclicA, cyclicB], tocSubEras: [cyclicA, cyclicB] };
    expect(resolveSubEraAncestors(cyclicA, cyclicEra).map((s) => s.id)).toEqual(['cyc-b']);

    // formatHorizontalSubLabel
    const formatted = formatHorizontalSubLabel(DEEP_SUBS[4], DEEP_ERA);
    expect(formatted.pathLabel).toBe(
      'Lịch sử Việt Nam › Cổ đại & Trung đại › Thời kỳ Bắc thuộc › Khởi nghĩa địa phương › Nhà Ngô › Ngô Quyền & Bạch Đằng',
    );
    expect(formatted.badgeLabel).toBe('Ngô Quyền & Bạch Đằng · Chiến dịch 938');
  });

  it('SubEraSection cố định H3 theo topicName cho node đa timeline và render breadcrumb bấm được', () => {
    const onFocusToc = vi.fn();
    const sibling1 = makeSub({ id: 'tl-333', title: '333', topicName: 'Cổ đại & Trung đại' });
    const sibling2 = makeSub({ id: 'tl-456', title: '456', topicName: 'Cổ đại & Trung đại' });
    const groupedSub: SubEra = {
      ...sibling1,
      parentId: 'lvl-2',
      alternateTimelines: [sibling1, sibling2],
    };
    const ancestors = resolveSubEraAncestors(DEEP_SUBS[4], DEEP_ERA);

    const { container } = render(
      <SubEraSection
        subEra={groupedSub}
        compact={false}
        onDetail={vi.fn()}
        onSave={vi.fn()}
        saved={[]}
        onActive={vi.fn()}
        ancestors={ancestors}
        onFocusToc={onFocusToc}
      />,
    );

    expect(screen.getByRole('heading', { level: 3, name: 'Cổ đại & Trung đại' })).toBeInTheDocument();
    expect(container.querySelector('.sk-sub-marker-nested')).not.toBeNull();
    const nav = screen.getByRole('navigation', { name: 'Phân cấp giai đoạn' });
    expect(nav).toHaveTextContent('…');
    fireEvent.click(screen.getByRole('button', { name: 'Nhà Ngô' }));
    expect(onFocusToc).toHaveBeenCalledWith('sub:lvl-5');
  });

  it('TimelineStickyProgressBar ẩn ở đầu trang, hiện breadcrumb sạch khi alwaysVisible và khử trùng tên Tổng quan', () => {
    const onFocusToc = vi.fn();
    const progress = motionValue(0.5);

    const { rerender } = render(
      <TimelineStickyProgressBar
        eras={[DEEP_ERA]}
        active="lvl-6"
        progress={progress}
        onFocusToc={onFocusToc}
      />,
    );

    // Mặc định ẩn khi scrollY = 0
    expect(screen.queryByRole('region', { name: 'Tiến trình dòng thời gian' })).toBeNull();

    // Khi alwaysVisible: hiện breadcrumb sạch, không có bộ đếm 5/5 hay nút Mục lục
    rerender(
      <TimelineStickyProgressBar
        eras={[DEEP_ERA]}
        active="lvl-6"
        progress={progress}
        onFocusToc={onFocusToc}
        alwaysVisible
      />,
    );
    expect(screen.getByRole('region', { name: 'Tiến trình dòng thời gian' })).toBeInTheDocument();
    expect(screen.queryByText('5/5')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Mục lục' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Lịch sử Việt Nam' }));
    expect(onFocusToc).toHaveBeenCalledWith('era:era-vn');

    // Khử trùng "Tổng quan Lịch sử Việt Nam" › "Lịch sử Việt Nam" khi cùng topicId
    const overviewSub = makeSub({
      id: 'tl-123',
      title: '123',
      topicId: 'topic-vn',
      topicName: 'Lịch sử Việt Nam',
    });
    const overviewEra: Era = {
      id: 'tl-123',
      topicId: 'topic-vn',
      slug: '123',
      title: 'Tổng quan Lịch sử Việt Nam',
      periodLabel: '',
      overview: '',
      subEras: [overviewSub],
    };
    rerender(
      <TimelineStickyProgressBar
        eras={[overviewEra]}
        active="tl-123"
        progress={progress}
        onFocusToc={onFocusToc}
        alwaysVisible
      />,
    );
    const nav = screen.getByRole('navigation', { name: 'Đường dẫn thời kỳ đang xem' });
    expect(nav).toHaveTextContent(/^Tổng quan Lịch sử Việt Nam$/);
  });

  it('HorizontalTimelineRuler hiển thị breadcrumb pathLabel, badgeLabel và thanh tiến trình', () => {
    const sub = DEEP_SUBS[4];
    const node1 = sub.timeNodes[0];
    render(
      <HorizontalTimelineRuler
        visibleNodes={[node1]}
        selectedNode={node1}
        onSelectNode={vi.fn()}
        subs={[sub]}
        eras={[DEEP_ERA]}
        onDetail={vi.fn()}
        onSave={vi.fn()}
        saved={[]}
      />,
    );

    expect(screen.getByText(/Lịch sử Việt Nam › .* › Ngô Quyền & Bạch Đằng/)).toBeInTheDocument();
    expect(screen.getByText('Ngô Quyền & Bạch Đằng · Chiến dịch 938')).toBeInTheDocument();
    expect(screen.getByTestId('ruler-progress-bar')).toHaveStyle({ width: '100%' });
  });

  it('resolveCompareOptionAncestorPath rút gọn đường dẫn tổ tiên và chống chu trình', () => {
    const options: CompareScopeOption[] = [
      { id: 'r1', parentId: null, rootId: 'r1', title: 'Việt Nam', depth: 0 },
      { id: 'r2', parentId: 'r1', rootId: 'r1', title: 'Cổ đại', depth: 1 },
      { id: 'r3', parentId: 'r2', rootId: 'r1', title: 'Bắc thuộc', depth: 2 },
      { id: 'r4', parentId: 'r3', rootId: 'r1', title: 'Nhà Ngô', depth: 3 },
      { id: 'r5', parentId: 'r4', rootId: 'r1', title: 'Bạch Đằng', depth: 4 },
    ];
    const map = new Map(options.map((o) => [o.id, o]));
    expect(resolveCompareOptionAncestorPath('r1', map)).toBeNull();
    expect(resolveCompareOptionAncestorPath('r3', map)).toBe('Việt Nam › Cổ đại');
    expect(resolveCompareOptionAncestorPath('r5', map)).toBe('Việt Nam › … › Nhà Ngô');
  });
});
