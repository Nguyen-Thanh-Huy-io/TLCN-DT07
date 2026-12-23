import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ContentStatus } from '@/constants/enums';
import type { TimelineItem } from '@/services/entities/topic.service';
import { TimelineTreeRow } from '@/features/timelines/components/TimelineTreeRow';
import {
  TimelineRowKind,
  type TimelineVisibleRow,
} from '@/features/timelines/utils/timeline-hierarchy.util';

vi.mock('@/features/articles/components/ArticleList', () => ({
  StatusPill: ({ status }: { status: string }) => <span>{status}</span>,
}));

function makeTimeline(nodeCount: number): TimelineItem {
  return {
    id: 'tl-dang-ngoai',
    title: 'Đàng Ngoài – Đàng Trong (Trịnh – Nguyễn)',
    slug: 'dang-ngoai-dang-trong',
    description: null,
    coverImageUrl: null,
    displayOrder: 21,
    status: ContentStatus.PUBLISHED,
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-10T00:00:00Z',
    _count: { nodes: nodeCount },
  };
}

function renderRow(row: TimelineVisibleRow) {
  return render(
    <table>
      <tbody>
        <TimelineTreeRow
          row={row}
          onToggleCollapse={vi.fn()}
          onCreateUnderTopic={vi.fn()}
          onEditTimeline={vi.fn()}
          onDeleteTimeline={vi.fn()}
        />
      </tbody>
    </table>,
  );
}

describe('TimelineTreeRow node count display', () => {
  it('shows direct node count as primary and subtree total as secondary for parent timelines', () => {
    renderRow({
      key: 'node-parent',
      rowKind: TimelineRowKind.NODE,
      nodeId: 'topic-parent',
      topicId: 'topic-parent',
      depth: 1,
      title: 'Đàng Ngoài – Đàng Trong (Trịnh – Nguyễn)',
      description: null,
      displayOrder: 21,
      parentName: 'Lịch sử Việt Nam',
      showParentBadge: false,
      timeline: makeTimeline(6),
      isCollapsible: true,
      isCollapsed: true,
      childCount: 1,
      totalTimelines: 2,
      nodeCount: 12,
      isUncategorized: false,
    });

    expect(screen.getByText('6')).toBeTruthy();
    expect(screen.getByText('Tổng nhánh: 12')).toBeTruthy();
  });

  it('shows only direct node count for leaf timelines without subtree suffix', () => {
    renderRow({
      key: 'node-leaf',
      rowKind: TimelineRowKind.NODE,
      nodeId: 'topic-leaf',
      topicId: 'topic-leaf',
      depth: 2,
      title: 'Công cuộc mở cõi phương Nam',
      description: null,
      displayOrder: 22,
      parentName: 'Đàng Ngoài – Đàng Trong',
      showParentBadge: false,
      timeline: makeTimeline(6),
      isCollapsible: false,
      isCollapsed: false,
      childCount: 0,
      totalTimelines: 1,
      nodeCount: 6,
      isUncategorized: false,
    });

    expect(screen.getByText('6')).toBeTruthy();
    expect(screen.queryByText(/Tổng nhánh/i)).toBeNull();
    expect(screen.queryByText(/toàn nhánh/i)).toBeNull();
  });

  it('shows subtree count with "toàn nhánh" caption for group-only rows', () => {
    renderRow({
      key: 'node-group',
      rowKind: TimelineRowKind.NODE,
      nodeId: 'topic-group',
      topicId: 'topic-group',
      depth: 0,
      title: 'Lịch sử Việt Nam',
      description: null,
      displayOrder: 1,
      parentName: null,
      showParentBadge: false,
      timeline: null,
      isCollapsible: true,
      isCollapsed: true,
      childCount: 2,
      totalTimelines: 2,
      nodeCount: 12,
      isUncategorized: false,
    });

    expect(screen.getByText('12')).toBeTruthy();
    expect(screen.getByText('toàn nhánh')).toBeTruthy();
  });
});
