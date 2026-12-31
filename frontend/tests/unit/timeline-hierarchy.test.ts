import { describe, expect, it } from 'vitest';
import { ContentStatus } from '@/constants/enums';
import { paginateItems } from '@/components/common/TablePaginationBar';
import type { TimelineItem } from '@/services/entities/topic.service';
import type { TopicItem } from '@/types/models';
import {
  TimelineRowKind,
  TimelineStatusFilter,
  UNCATEGORIZED_TIMELINE_GROUP_ID,
  buildTimelineTree,
  collectCollapsibleNodeIds,
  filterTimelines,
  flattenTimelineTree,
} from '@/features/timelines/utils/timeline-hierarchy.util';

const MOCK_TREE: TopicItem[] = [
  {
    id: 'era-vn',
    name: 'Lịch sử Việt Nam',
    description: 'Tiến trình dựng nước và giữ nước',
    displayOrder: 1,
    children: [
      {
        id: 'era-vn-ancient',
        parentId: 'era-vn',
        name: 'Lịch sử Cổ đại & Trung đại',
        displayOrder: 1,
        children: [
          {
            id: 'topic-van-lang',
            parentId: 'era-vn-ancient',
            name: 'Văn Lang – Âu Lạc',
            displayOrder: 1,
          },
          {
            id: 'topic-primitive',
            parentId: 'era-vn-ancient',
            name: 'Thời kỳ Nguyên thủy',
            displayOrder: 2,
          },
        ],
      },
      {
        id: 'topic-modern',
        parentId: 'era-vn',
        name: 'Lịch sử Cận đại & Hiện đại',
        displayOrder: 2,
      },
    ],
  },
  {
    id: 'era-world',
    name: 'Lịch sử Thế giới',
    displayOrder: 2,
    children: [],
  },
];

function makeTimeline(overrides: Partial<TimelineItem>): TimelineItem {
  return {
    id: 'tl-default',
    title: 'Dòng thời gian mẫu',
    slug: 'dong-thoi-gian-mau',
    description: null,
    coverImageUrl: null,
    displayOrder: 1,
    status: ContentStatus.PUBLISHED,
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-10T00:00:00Z',
    _count: { nodes: 5 },
    ...overrides,
  };
}

describe('timeline-hierarchy.util', () => {
  it('dựng cây 2 tầng đồng nhất: mọi Topic đều là hàng NODE, mọi Timeline đều là EXTRA_TIMELINE ở depth + 1', () => {
    const items = [
      makeTimeline({
        id: 'tl-vn',
        title: 'Lịch sử Việt Nam',
        topicId: 'era-vn',
        _count: { nodes: 2 },
      }),
      makeTimeline({
        id: 'tl-ancient',
        title: 'Lịch sử Cổ đại & Trung đại',
        topicId: 'era-vn-ancient',
        _count: { nodes: 3 },
      }),
      makeTimeline({
        id: 'tl-hung',
        title: 'Thời đại Hùng Vương',
        topicId: 'topic-van-lang',
        _count: { nodes: 4 },
      }),
      makeTimeline({
        id: 'tl-primitive',
        title: 'Thời kỳ Nguyên thủy',
        topicId: 'topic-primitive',
        _count: { nodes: 6 },
      }),
      makeTimeline({
        id: 'tl-world',
        title: 'Cách mạng Công nghiệp',
        topicId: 'era-world',
        _count: { nodes: 5 },
      }),
      makeTimeline({
        id: 'tl-none',
        title: 'Chưa gắn thời kỳ',
        topicId: null,
        _count: { nodes: 0 },
      }),
    ];

    const tree = buildTimelineTree(items, MOCK_TREE);
    expect(tree.map((n) => n.id)).toEqual([
      'era-vn',
      'era-world',
      UNCATEGORIZED_TIMELINE_GROUP_ID,
    ]);

    // Mọi Topic (kể cả gốc, trung gian và lá) đều là thư mục NODE với primaryTimeline = null
    const vnNode = tree[0];
    expect(vnNode.primaryTimeline).toBeNull();
    expect(vnNode.extraTimelines.map((t) => t.id)).toEqual(['tl-vn']);
    expect(vnNode.hasCollapsibleChildren).toBe(true);
    expect(vnNode.totalTimelines).toBe(4);
    expect(vnNode.totalNodes).toBe(15);

    const ancientNode = vnNode.children[0];
    expect(ancientNode.primaryTimeline).toBeNull();
    expect(ancientNode.extraTimelines.map((t) => t.id)).toEqual(['tl-ancient']);
    expect(ancientNode.hasCollapsibleChildren).toBe(true);
    expect(ancientNode.children.map((c) => c.id)).toEqual([
      'topic-van-lang',
      'topic-primitive',
    ]);
    expect(ancientNode.children[0].primaryTimeline).toBeNull();
    expect(ancientNode.children[0].extraTimelines.map((t) => t.id)).toEqual(['tl-hung']);
    expect(ancientNode.children[1].primaryTimeline).toBeNull();
    expect(ancientNode.children[1].extraTimelines.map((t) => t.id)).toEqual(['tl-primitive']);

    expect(collectCollapsibleNodeIds(tree)).toEqual([
      'era-vn',
      'era-vn-ancient',
      'topic-van-lang',
      'topic-primitive',
      'era-world',
      UNCATEGORIZED_TIMELINE_GROUP_ID,
    ]);

    // Khi mở hết: mọi Topic là NODE, mọi Timeline là EXTRA_TIMELINE ở depth + 1
    const expandedRows = flattenTimelineTree(tree, {});
    expect(expandedRows.map((r) => [r.rowKind, r.title, r.depth])).toEqual([
      [TimelineRowKind.NODE, 'Lịch sử Việt Nam', 0],
      [TimelineRowKind.EXTRA_TIMELINE, 'Lịch sử Việt Nam', 1],
      [TimelineRowKind.NODE, 'Lịch sử Cổ đại & Trung đại', 1],
      [TimelineRowKind.EXTRA_TIMELINE, 'Lịch sử Cổ đại & Trung đại', 2],
      [TimelineRowKind.NODE, 'Văn Lang – Âu Lạc', 2],
      [TimelineRowKind.EXTRA_TIMELINE, 'Thời đại Hùng Vương', 3],
      [TimelineRowKind.NODE, 'Thời kỳ Nguyên thủy', 2],
      [TimelineRowKind.EXTRA_TIMELINE, 'Thời kỳ Nguyên thủy', 3],
      [TimelineRowKind.NODE, 'Lịch sử Thế giới', 0],
      [TimelineRowKind.EXTRA_TIMELINE, 'Cách mạng Công nghiệp', 1],
      [TimelineRowKind.NODE, 'Chưa gắn chủ đề', 0],
      [TimelineRowKind.EXTRA_TIMELINE, 'Chưa gắn thời kỳ', 1],
    ]);

    // Thu gọn riêng nhánh con trung gian era-vn-ancient -> ẩn timeline trực tiếp & con của nó
    const partialCollapsed = flattenTimelineTree(tree, {
      'era-vn-ancient': true,
    });
    expect(partialCollapsed.map((r) => r.title)).toEqual([
      'Lịch sử Việt Nam',
      'Lịch sử Việt Nam',
      'Lịch sử Cổ đại & Trung đại',
      'Lịch sử Thế giới',
      'Cách mạng Công nghiệp',
      'Chưa gắn chủ đề',
      'Chưa gắn thời kỳ',
    ]);

    // Thu gọn nhánh gốc era-vn -> ẩn toàn bộ nhánh con bên dưới
    const rootCollapsed = flattenTimelineTree(tree, { 'era-vn': true });
    expect(rootCollapsed.map((r) => r.title)).toEqual([
      'Lịch sử Việt Nam',
      'Lịch sử Thế giới',
      'Cách mạng Công nghiệp',
      'Chưa gắn chủ đề',
      'Chưa gắn thời kỳ',
    ]);

    const extraRow = expandedRows.find((r) => r.timeline?.id === 'tl-world');
    expect(extraRow?.rowKind).toBe(TimelineRowKind.EXTRA_TIMELINE);
  });

  it('lọc đúng theo EMPTY_NODES, từ khóa tổ tiên và phân trang an toàn', () => {
    const items = [
      makeTimeline({
        id: 'tl-a',
        title: 'Mốc 1',
        topicId: 'topic-van-lang',
        _count: { nodes: 0 },
      }),
      makeTimeline({
        id: 'tl-b',
        title: 'Mốc 2',
        topicId: 'topic-van-lang',
        status: ContentStatus.DRAFT,
        _count: { nodes: 3 },
      }),
    ];

    expect(
      filterTimelines(
        items,
        MOCK_TREE,
        '',
        TimelineStatusFilter.EMPTY_NODES,
      ).map((x) => x.id),
    ).toEqual(['tl-a']);

    expect(
      filterTimelines(
        items,
        MOCK_TREE,
        'việt nam',
        TimelineStatusFilter.DRAFT,
      ).map((x) => x.id),
    ).toEqual(['tl-b']);

    const paged = paginateItems(['r1', 'r2', 'r3', 'r4', 'r5'], 99, 2);
    expect(paged.currentPage).toBe(3);
    expect(paged.totalPages).toBe(3);
    expect(paged.pageItems).toEqual(['r5']);
    expect(paged.startIndex).toBe(5);
    expect(paged.endIndex).toBe(5);
  });

  it('1 Topic -> N Timelines: tách riêng hàng Topic cha và toàn bộ dòng thời gian con, sắp xếp theo displayOrder tăng dần', () => {
    const items = [
      makeTimeline({
        id: 'tl-second',
        title: 'Chiến dịch phụ lục',
        slug: 'chien-dich-phu-luc',
        topicId: 'topic-van-lang',
        displayOrder: 20,
        _count: { nodes: 2 },
      }),
      makeTimeline({
        id: 'tl-first',
        title: 'Văn Lang – Âu Lạc',
        slug: 'van-lang-au-lac',
        topicId: 'topic-van-lang',
        displayOrder: 5,
        _count: { nodes: 7 },
      }),
    ];

    const tree = buildTimelineTree(items, MOCK_TREE);
    const vanLangNode = tree[0].children[0].children[0];
    expect(vanLangNode.id).toBe('topic-van-lang');
    expect(vanLangNode.totalTimelines).toBe(2);
    expect(vanLangNode.totalNodes).toBe(9);
    // Dù có 1 timeline trùng tên Topic, >= 2 timeline luôn tách khỏi hàng Topic cha
    expect(vanLangNode.primaryTimeline).toBeNull();
    expect(vanLangNode.extraTimelines.map((t) => t.id)).toEqual([
      'tl-first',
      'tl-second',
    ]);

    const rows = flattenTimelineTree(tree, {});
    const topicRow = rows.find((r) => r.nodeId === 'topic-van-lang' && r.rowKind === TimelineRowKind.NODE);
    expect(topicRow?.timeline).toBeNull();
    expect(topicRow?.isCollapsible).toBe(true);
    expect(topicRow?.totalTimelines).toBe(2);

    const childRows = rows.filter(
      (r) => r.nodeId === 'topic-van-lang' && r.rowKind === TimelineRowKind.EXTRA_TIMELINE,
    );
    expect(childRows.map((r) => r.timeline?.id)).toEqual([
      'tl-first',
      'tl-second',
    ]);
    expect(childRows.every((r) => r.depth === (topicRow?.depth ?? 0) + 1)).toBe(true);
    expect(childRows.every((r) => r.parentName === 'Văn Lang – Âu Lạc')).toBe(true);

    // Trường hợp cả 2 timeline đều khác tên Topic -> cả 2 là EXTRA_TIMELINE, displayOrder nhỏ hơn đứng trước
    const twoDistinct = [
      makeTimeline({
        id: 'tl-later',
        title: 'Dòng B',
        slug: 'dong-b',
        topicId: 'topic-modern',
        displayOrder: 30,
      }),
      makeTimeline({
        id: 'tl-earlier',
        title: 'Dòng A',
        slug: 'dong-a',
        topicId: 'topic-modern',
        displayOrder: 10,
      }),
    ];
    const distinctTree = buildTimelineTree(twoDistinct, MOCK_TREE);
    const modernNode = distinctTree[0].children[0];
    expect(modernNode.primaryTimeline).toBeNull();
    expect(modernNode.extraTimelines.map((t) => t.id)).toEqual([
      'tl-earlier',
      'tl-later',
    ]);
    const distinctRows = flattenTimelineTree(distinctTree, {});
    expect(
      distinctRows
        .filter((r) => r.rowKind === TimelineRowKind.EXTRA_TIMELINE)
        .map((r) => r.timeline?.id),
    ).toEqual(['tl-earlier', 'tl-later']);
  });
});
