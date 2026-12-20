import { describe, expect, it } from 'vitest';
import type { TopicItem } from '@/types/models';
import {
  buildTopicTreeNodes,
  collectTopicBranchIds,
} from '@/components/common/TreeSelectModal';

const MOCK_TOPICS: TopicItem[] = [
  {
    id: 'topic-modern',
    parentId: 'era-vn',
    name: 'Lịch sử Cận đại & Hiện đại',
    displayOrder: 2,
  },
  {
    id: 'era-vn',
    parentId: null,
    name: 'Lịch sử Việt Nam',
    displayOrder: 1,
  },
  {
    id: 'topic-ancient',
    parentId: 'era-vn',
    name: 'Lịch sử Cổ đại & Trung đại',
    displayOrder: 1,
  },
  {
    id: 'topic-van-lang',
    parentId: 'topic-ancient',
    name: 'Văn Lang – Âu Lạc',
    displayOrder: 1,
  },
  {
    id: 'topic-orphan',
    parentId: 'non-existent-parent',
    name: 'Chuyên đề độc lập',
    displayOrder: 3,
  },
];

describe('TreeSelectModal topic hierarchy helpers', () => {
  it('buildTopicTreeNodes dựng cây đúng thứ tự displayOrder và giữ lại topic có parent bị thiếu', () => {
    const nodes = buildTopicTreeNodes(MOCK_TOPICS);
    expect(nodes.map((n) => n.id)).toEqual(['era-vn', 'topic-orphan']);
    expect(nodes[0].children?.map((c) => c.id)).toEqual([
      'topic-ancient',
      'topic-modern',
    ]);
    expect(nodes[0].children?.[0].children?.map((c) => c.id)).toEqual([
      'topic-van-lang',
    ]);
  });

  it('collectTopicBranchIds gom đủ ID cha và mọi nhánh con/cháu (an toàn trước vòng lặp)', () => {
    const branch = collectTopicBranchIds(MOCK_TOPICS, 'topic-ancient');
    expect(Array.from(branch).sort()).toEqual([
      'topic-ancient',
      'topic-van-lang',
    ]);

    const cyclic: TopicItem[] = [
      { id: 'a', parentId: 'b', name: 'A', displayOrder: 1 },
      { id: 'b', parentId: 'a', name: 'B', displayOrder: 2 },
    ];
    expect(Array.from(collectTopicBranchIds(cyclic, 'a')).sort()).toEqual([
      'a',
      'b',
    ]);
  });
});
