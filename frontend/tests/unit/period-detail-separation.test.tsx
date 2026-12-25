import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import {
  extractConcurrentYearsLabel,
  PERIOD_ARCHIVE_HASH,
} from '@/features/period-detail/utils/period-detail-format.util';
import { EventStream } from '@/features/period-detail/components/PeriodDetailParts';
import { SameTopicTimelineStrip } from '@/features/period-detail/components/PeriodDetailView';
import { SubEraSection } from '@/components/timeline/TimelineSections';
import { buildArchiveArticleItems } from '@/services/entities/landing.service';
import { countUniqueNodeArticleSlugs } from '@/services/entities/landing-graph';
import type { PublicGraph } from '@/services/entities/landing-graph';
import type {
  PublicEventSummaryDto,
  PublicPeriodDetailDto,
} from '@/services/entities/landing.service';
import type { SubEra } from '@/components/timeline/sk-adapter';

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

vi.mock('@/hooks/useEventCategories', () => ({
  useEventCategories: () => [
    { id: 'cat-root', slug: 'su-kien', name: 'Sự kiện', parentId: null },
    { id: 'cat-trieu-dai', slug: 'trieu-dai', name: 'Triều đại phong kiến', parentId: 'cat-root' },
    { id: 'cat-nhan-vat', slug: 'nhan-vat', name: 'Quân chủ & Lãnh tụ', parentId: 'cat-root' },
  ],
}));

vi.mock('framer-motion', async () => {
  const React = await import('react');
  const motionProxy = new Proxy(
    {},
    {
      get: (_target, tag: string) =>
        React.forwardRef(
          (
            props: Record<string, unknown> & { children?: React.ReactNode },
            ref: React.Ref<HTMLElement>,
          ) => {
            const {
              initial: _initial,
              animate: _animate,
              exit: _exit,
              whileInView: _whileInView,
              viewport: _viewport,
              layout: _layout,
              onViewportEnter: _onViewportEnter,
              ...rest
            } = props;
            return React.createElement(tag, { ...rest, ref }, props.children);
          },
        ),
    },
  );
  return {
    motion: motionProxy,
    AnimatePresence: ({ children }: { children: React.ReactNode }) => children,
    useInView: () => true,
  };
});

function makeCuratedNode(index: number): PublicEventSummaryDto {
  return {
    id: `node-${index}`,
    slug: `moc-nguyen-${index}`,
    title: `Mốc Triều Nguyễn ${index}`,
    startYear: 1802 + (index - 1) * 8,
    endYear: 1802 + (index - 1) * 8 + 2,
    eventDateNote: `${1802 + (index - 1) * 8}`,
    location: null,
    description: `Mô tả biên niên số ${index}`,
    imageUrl: null,
    category: 'Triều đại phong kiến',
    categoryIds: ['cat-trieu-dai'],
    periodSlug: 'trieu-nguyen',
    topicId: 'topic-nguyen',
    figures: [],
    locations: [],
    relatedArticles: [],
    tagItems: [],
    isCuratedNode: true,
  };
}

function makeArchiveArticle(index: number, startYear = 1802 + index): PublicEventSummaryDto {
  return {
    id: `arch-${index}`,
    slug: `bai-viet-${index}`,
    title: index === 1 ? 'Thượng thư Vũ Xuân Cẩn (1772)' : `Bài viết tư liệu ${index}`,
    startYear: index === 1 ? 1772 : startYear,
    endYear: null,
    eventDateNote: index === 1 ? '1772 - 1852' : `${startYear}`,
    location: null,
    description: `Tóm tắt bài viết ${index}`,
    imageUrl: null,
    category: 'Quân chủ & Lãnh tụ',
    categoryIds: ['cat-nhan-vat'],
    periodSlug: 'trieu-nguyen',
    topicId: 'topic-nguyen',
    figures: [],
    locations: [],
    relatedArticles: [],
    tagItems: [],
    isCuratedNode: false,
  };
}

function makeBasePeriod(
  events: PublicEventSummaryDto[],
  archiveArticles: PublicEventSummaryDto[],
): PublicPeriodDetailDto {
  return {
    id: 'p-nguyen',
    parentId: 'p-can-dai',
    topicId: 'topic-nguyen',
    slug: 'trieu-nguyen',
    name: 'Nhà Nguyễn độc lập & Tổ chức quốc gia',
    timeLabel: 'Tập 5 · 1802 – 1858',
    startYear: 1802,
    endYear: 1858,
    description: 'Giai đoạn đầu triều Nguyễn.',
    coverImageUrl: null,
    topics: [],
    figures: [],
    events,
    archiveArticles,
    parent: null,
    children: [],
    locations: [],
    concurrentPeriods: [],
    concurrentEvents: [],
  };
}

describe('period-detail separation & concurrent label', () => {
  beforeEach(() => {
    window.history.replaceState({}, '', '/giai-doan/trieu-nguyen');
    Element.prototype.scrollIntoView = vi.fn();
  });

  it('extractConcurrentYearsLabel strips volume prefixes cleanly', () => {
    expect(extractConcurrentYearsLabel('Tập 5 · 1802 – 1858')).toBe('1802 – 1858');
    expect(extractConcurrentYearsLabel('Phần 2 - 1945 – 1975')).toBe('1945 – 1975');
    expect(extractConcurrentYearsLabel('1802 – 1858')).toBe('1802 – 1858');
  });

  it('separates curated milestones from archive articles into 2 tabs without year-clustering archive items', () => {
    const curated = Array.from({ length: 6 }, (_, i) => makeCuratedNode(i + 1));
    const archive = Array.from({ length: 25 }, (_, i) => makeArchiveArticle(i + 1));
    const period = makeBasePeriod(curated, archive);

    render(<EventStream period={period} />);

    // Default tab is Dòng mốc biên niên (6) — archive 1772 article is NOT mixed in
    expect(screen.getByRole('tab', { name: /Dòng mốc biên niên/i }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText('Mốc Triều Nguyễn 1')).toBeTruthy();
    expect(screen.getByText('Mốc Triều Nguyễn 6')).toBeTruthy();
    expect(screen.queryByText('Thượng thư Vũ Xuân Cẩn (1772)')).toBeNull();

    // Switch to Kho tư liệu giai đoạn (25)
    fireEvent.click(screen.getByRole('tab', { name: /Kho tư liệu giai đoạn/i }));
    expect(screen.getByText('Thượng thư Vũ Xuân Cẩn (1772)')).toBeTruthy();
    expect(screen.getByText(/Xem thêm 5 bài viết \(còn 5\)/i)).toBeTruthy();
    expect(screen.queryByText(/sự kiện cùng mốc/i)).toBeNull();
  });

  it('auto-opens Kho tư liệu giai đoạn when hash is #kho-tu-lieu', () => {
    window.history.replaceState({}, '', `/giai-doan/trieu-nguyen${PERIOD_ARCHIVE_HASH}`);
    const curated = [makeCuratedNode(1)];
    const archive = [makeArchiveArticle(1)];

    render(<EventStream period={makeBasePeriod(curated, archive)} />);

    expect(screen.getByRole('tab', { name: /Kho tư liệu giai đoạn/i }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText('Thượng thư Vũ Xuân Cẩn (1772)')).toBeTruthy();
  });

  it('falls back to Kho tư liệu giai đoạn when there are 0 curated milestones', () => {
    const archive = [makeArchiveArticle(1)];
    render(<EventStream period={makeBasePeriod([], archive)} />);

    expect(screen.getByText('Thượng thư Vũ Xuân Cẩn (1772)')).toBeTruthy();
  });

  it('SubEraSection expands all CMS nodes and links to #kho-tu-lieu with clear label', () => {
    const subEra: SubEra = {
      id: 'sub-nguyen',
      eraId: 'era-vn',
      slug: 'trieu-nguyen',
      topicId: 'topic-nguyen',
      title: 'Nhà Nguyễn độc lập',
      periodLabel: '1802 – 1858',
      summary: 'Giai đoạn đầu triều Nguyễn.',
      themeColor: 'green',
      totalItemCount: 257,
      timeNodes: Array.from({ length: 7 }, (_, i) => ({
        id: `tn-${i + 1}`,
        subEraId: 'sub-nguyen',
        dateLabel: `${1802 + i}`,
        sortYear: 1802 + i,
        events: [
          {
            id: `ev-${i + 1}`,
            slug: `ev-${i + 1}`,
            title: `Mốc giai đoạn ${i + 1}`,
            dateLabel: `${1802 + i}`,
            year: 1802 + i,
            era: 'Lịch sử Việt Nam',
            subEra: 'Nhà Nguyễn độc lập',
            category: 'Triều đại',
            categoryCode: 'trieu-dai',
            tags: [],
            tagItems: [],
            summary: 'Tóm tắt mốc',
            content: 'Nội dung mốc',
          },
        ],
      })),
    };

    render(
      <SubEraSection
        subEra={subEra}
        compact={false}
        onDetail={vi.fn()}
        onSave={vi.fn()}
        saved={[]}
        onActive={vi.fn()}
      />,
    );

    const portalLink = screen.getByRole('link', {
      name: /Khám phá kho 257 tư liệu giai đoạn này/i,
    });
    expect(portalLink.getAttribute('href')).toBe('/giai-doan/trieu-nguyen#kho-tu-lieu');

    expect(screen.getByText('Mốc giai đoạn 5')).toBeTruthy();
    expect(screen.queryByText('Mốc giai đoạn 6')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /\+ Xem thêm 2 mốc tiếp theo/i }));
    expect(screen.getByText('Mốc giai đoạn 7')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Thu gọn mốc giai đoạn/i })).toBeTruthy();
  });

  it('collects N-N TimelineNodeArticle items into archive without duplicates when topic has 0 direct articles', () => {
    const timeline = {
      id: 'tl-mong-co',
      slug: 'de-quoc-mong-co-han-quoc',
      title: 'Đế quốc Mông Cổ',
      description: null,
      coverImageUrl: null,
      displayOrder: 135,
      topicId: 'topic-mong-co',
      totalTopicArticles: 0,
      nodes: [
        {
          id: 'n1',
          title: 'Thành Cát Tư Hãn thống nhất thảo nguyên',
          year: 1206,
          month: null,
          day: null,
          endYear: null,
          dateText: null,
          articles: [
            {
              id: 'art-1',
              slug: 'thanh-cat-tu-han',
              title: 'Thành Cát Tư Hãn',
              summary: 'Người sáng lập Đế quốc Mông Cổ.',
              coverImageUrl: null,
              dateText: null,
              dateLabel: '1206',
              startYear: 1206,
              endYear: null,
              category: { id: 'cat-nhan-vat', slug: 'nhan-vat', name: 'Quân chủ & Lãnh tụ' },
              tags: [],
            },
            {
              id: 'art-2',
              slug: 'chien-luoc-ky-binh-mong-co',
              title: 'Chiến lược kỵ binh Mông Cổ',
              summary: 'Chiến thuật quân sự thảo nguyên.',
              coverImageUrl: null,
              dateText: null,
              dateLabel: '1211',
              startYear: 1211,
              endYear: null,
              category: { id: 'cat-trieu-dai', slug: 'trieu-dai', name: 'Triều đại phong kiến' },
              tags: [],
            },
          ],
        },
        {
          id: 'n2',
          title: 'Hốt Tất Liệt lập nhà Nguyên',
          year: 1271,
          month: null,
          day: null,
          endYear: null,
          dateText: null,
          articles: [
            {
              id: 'art-1',
              slug: 'thanh-cat-tu-han',
              title: 'Thành Cát Tư Hãn',
              summary: 'Người sáng lập Đế quốc Mông Cổ.',
              coverImageUrl: null,
              dateText: null,
              dateLabel: '1206',
              startYear: 1206,
              endYear: null,
              category: { id: 'cat-nhan-vat', slug: 'nhan-vat', name: 'Quân chủ & Lãnh tụ' },
              tags: [],
            },
          ],
        },
      ],
    };

    const graph = {
      categories: [{ id: 'cat-nhan-vat', slug: 'nhan-vat', name: 'Quân chủ & Lãnh tụ', parentId: null }],
      articles: [],
      timelines: [timeline],
      periods: [],
      topics: [],
      bySlug: new Map(),
      byId: new Map(),
      rootCategorySlugOf: () => '',
      eventTypeOf: () => undefined,
      periodSlugOf: () => null,
      rootTopicOf: () => undefined,
      descendantTopicIdsOf: () => new Set(),
      nodesOf: () => [],
    } as unknown as PublicGraph;

    const archive = buildArchiveArticleItems(
      graph,
      new Set(['de-quoc-mong-co-han-quoc']),
      new Set(['topic-mong-co']),
    );
    expect(archive.map((a) => a.slug)).toEqual([
      'thanh-cat-tu-han',
      'chien-luoc-ky-binh-mong-co',
    ]);
    expect(countUniqueNodeArticleSlugs(timeline as never)).toBe(2);
  });

  it('SameTopicTimelineStrip renders "Cùng chủ đề" pill strip with links to sibling timelines', () => {
    const { container, rerender } = render(<SameTopicTimelineStrip timelines={[]} />);
    expect(container.firstChild).toBeNull();

    rerender(
      <SameTopicTimelineStrip
        timelines={[
          { id: 'tl-2', slug: 'nha-tran-khang-chien', title: 'Kháng chiến Nguyên Mông', displayOrder: 2 },
          { id: 'tl-3', slug: 'nha-tran-van-hoa', title: 'Văn hóa thời Trần', displayOrder: 3 },
        ]}
      />,
    );

    expect(screen.getByText(/Cùng chủ đề/i)).toBeTruthy();
    const link1 = screen.getByRole('link', { name: /Kháng chiến Nguyên Mông/i });
    const link2 = screen.getByRole('link', { name: /Văn hóa thời Trần/i });
    expect(link1.getAttribute('href')).toBe('/giai-doan/nha-tran-khang-chien');
    expect(link2.getAttribute('href')).toBe('/giai-doan/nha-tran-van-hoa');
  });
});
