import { describe, expect, it } from 'vitest';
import {
  buildPeriods,
  createPeriodSlugResolver,
} from '@/services/entities/landing-graph';
import type {
  PublicArticleSummary,
  PublicTimeline,
  PublicTopicRef,
} from '@/services/public/public-content.service';
import type { Era, SubEra, TimeNode, TimelineEvent } from '@/components/timeline/sk-adapter';
import {
  buildTimelineTreeForest,
  EditorialStageKind,
  formatTreeYear,
  indexTimelineTreeNodes,
  resolveEditorialStage,
  resolvePreviewEventsForBranch,
  shortEditorialBranchTickLabel,
  TIMELINE_EDITORIAL_CONSTANTS,
  TimelineTreeNodeKind,
} from '@/components/timeline/timeline-tree.strategy';

function makeEvent(id: string, year: number, title: string, imageUrl?: string): TimelineEvent {
  return {
    id,
    dateLabel: year < 0 ? `${Math.abs(year)} TCN` : `Năm ${year}`,
    year,
    era: 'Era',
    subEra: 'Sub',
    category: 'Sự kiện',
    categoryCode: 'su-kien',
    title,
    slug: `slug-${id}`,
    summary: `Tóm tắt ${title}`,
    content: `Nội dung ${title}`,
    imageUrl,
    tags: [],
    tagItems: [],
  };
}

function makeTimeNode(
  id: string,
  subEraId: string,
  year: number,
  title: string,
  imageUrl?: string,
): TimeNode {
  return {
    id,
    subEraId,
    dateLabel: year < 0 ? `${Math.abs(year)} TCN` : `Năm ${year}`,
    sortYear: year,
    events: [makeEvent(`ev-${id}`, year, title, imageUrl)],
  };
}

function makeSubEra(
  id: string,
  eraId: string,
  parentId: string | null,
  title: string,
  periodLabel: string,
  timeNodes: TimeNode[],
  totalItemCount?: number,
): SubEra {
  return {
    id,
    parentId,
    eraId,
    slug: `slug-${id}`,
    title,
    periodLabel,
    summary: `Mô tả ${title}`,
    themeColor: 'green',
    timeNodes,
    totalItemCount,
  };
}

function buildDeepFourLevelEras(): Era[] {
  const leafAncient = makeSubEra(
    'vn-leaf-1',
    'era-vn',
    'vn-chap-1',
    'Hồng Bàng & Văn Lang',
    '',
    [makeTimeNode('tn-1', 'vn-leaf-1', -2879, 'Dựng nước Văn Lang', '/assets/van-lang.jpg')],
    40,
  );
  const chap1 = makeSubEra(
    'vn-chap-1',
    'era-vn',
    'vn-group-ancient',
    'Tập 1 · Khởi thủy',
    '2879 TCN – 179 TCN',
    [],
    40,
  );
  const leafTran = makeSubEra(
    'vn-leaf-2',
    'era-vn',
    'vn-group-ancient',
    'Nhà Trần',
    '1225 – 1400',
    [makeTimeNode('tn-2', 'vn-leaf-2', 1288, 'Chiến thắng Bạch Đằng', '/assets/bach-dang.jpg')],
    120,
  );
  const groupAncient = makeSubEra(
    'vn-group-ancient',
    'era-vn',
    'era-vn',
    'Cổ đại & Trung đại',
    'Khởi thủy – TK XVIII',
    [],
    0,
  );
  const groupModern = makeSubEra(
    'vn-group-modern',
    'era-vn',
    'era-vn',
    'Cận đại & Hiện đại',
    '1802 – 2000',
    [makeTimeNode('tn-3', 'vn-group-modern', 1945, 'Cách mạng tháng Tám')],
    200,
  );

  const eraVn: Era = {
    id: 'era-vn',
    slug: 'lich-su-viet-nam',
    title: 'Lịch sử Việt Nam',
    periodLabel: 'Bộ Thông sử',
    overview: 'Tổng quan lịch sử Việt Nam',
    subEras: [leafAncient, leafTran, groupModern],
    tocSubEras: [groupAncient, chap1, leafAncient, leafTran, groupModern],
  };

  const worldClassic = makeSubEra(
    'w-classic',
    'era-world',
    'era-world',
    'Thế giới Cổ đại',
    '3000 TCN – 500',
    [makeTimeNode('tn-w1', 'w-classic', -490, 'Trận Marathon')],
    80,
  );

  const eraWorld: Era = {
    id: 'era-world',
    slug: 'lich-su-the-gioi',
    title: 'Lịch sử & Văn minh Thế giới',
    periodLabel: 'Tiền sử – Hiện đại',
    overview: 'Tổng quan thế giới',
    subEras: [worldClassic],
    tocSubEras: [worldClassic],
  };

  return [eraVn, eraWorld];
}

describe('timeline-tree.strategy (Historical Editorial N-cấp)', () => {
  it('dựng đúng rừng cây 4 tầng, giữ nhánh gom trung gian không có mốc trực tiếp và kéo coverImageUrl lên nhánh cha', () => {
    const forest = buildTimelineTreeForest(buildDeepFourLevelEras());

    expect(forest).toHaveLength(2);
    const vnRoot = forest[0];
    expect(vnRoot.kind).toBe(TimelineTreeNodeKind.ROOT_ERA);
    expect(vnRoot.totalArticleCount).toBe(360);
    expect(vnRoot.coverImageUrl).toBe('/assets/van-lang.jpg');

    const ancientGroup = vnRoot.children[0];
    expect(ancientGroup.kind).toBe(TimelineTreeNodeKind.BRANCH);
    expect(ancientGroup.totalArticleCount).toBe(160);
    expect(ancientGroup.children[0].children[0].depth).toBe(3);
    expect(ancientGroup.children[0].children[0].periodLabel).toBe('2.879 TCN');
  });

  it('resolveEditorialStage mở sẵn nhánh con trực tiếp ở cấp đầu và khoan sâu N-cấp tới Mốc sự kiện', () => {
    const forest = buildTimelineTreeForest(buildDeepFourLevelEras());
    const index = indexTimelineTreeNodes(forest);

    // Cấp mở đầu (focusedNodeId = null): gộp nhánh con trực tiếp của các Topic gốc (2 của VN + 1 của World = 3 thẻ)
    const initial = resolveEditorialStage(forest, index, null);
    expect(initial.kind).toBe(EditorialStageKind.BRANCH_CARDS);
    expect(initial.branchCards).toHaveLength(3);

    // Khoan vào nhánh có con (Cổ đại & Trung đại) -> hiện 2 nhánh con
    const level2 = resolveEditorialStage(forest, index, 'sub:vn-group-ancient');
    expect(level2.kind).toBe(EditorialStageKind.BRANCH_CARDS);
    expect(level2.branchCards.map((c) => c.title)).toEqual(['Tập 1 · Khởi thủy', 'Nhà Trần']);
    expect(level2.breadcrumb.map((b) => b.title)).toEqual([
      'Lịch sử Việt Nam',
      'Cổ đại & Trung đại',
    ]);

    // Khoan vào giai đoạn lá (Nhà Trần) -> chuyển sang dải Mốc sự kiện
    const leafStage = resolveEditorialStage(forest, index, 'sub:vn-leaf-2');
    expect(leafStage.kind).toBe(EditorialStageKind.MILESTONE_CARDS);
    expect(leafStage.milestoneCards).toHaveLength(1);
    expect(leafStage.milestoneCards[0].event.title).toBe('Chiến thắng Bạch Đằng');
    expect(leafStage.milestoneCards[0].ribbonLabel).toBe('1288');
  });

  it('tự động mở thẳng qua chuỗi cha trung gian chỉ có 1 nhánh con khi lọc 1 mục lá từ Mục lục', () => {
    const deepEras = buildDeepFourLevelEras();
    const vnEra = deepEras[0];
    // Giả lập bộ lọc Mục lục chọn riêng lá sâu 4 tầng (vn-leaf-1) nhưng vẫn giữ cây cha tocSubEras
    const filteredToSingleLeaf: Era[] = [
      {
        ...vnEra,
        subEras: vnEra.subEras.filter((s) => s.id === 'vn-leaf-1'),
      },
    ];
    const forest = buildTimelineTreeForest(filteredToSingleLeaf);
    const index = indexTimelineTreeNodes(forest);

    const stage = resolveEditorialStage(forest, index, null);
    expect(stage.kind).toBe(EditorialStageKind.MILESTONE_CARDS);
    expect(stage.activeParent?.title).toBe('Hồng Bàng & Văn Lang');
    expect(stage.milestoneCards).toHaveLength(1);
    expect(stage.milestoneCards[0].event.title).toBe('Dựng nước Văn Lang');
  });

  it('lọc theo rootScopeId bất kỳ và trích preview events + nhãn trục gọn', () => {
    const eras = buildDeepFourLevelEras();
    const worldForest = buildTimelineTreeForest(
      eras,
      `${TIMELINE_EDITORIAL_CONSTANTS.ERA_ID_PREFIX}era-world`,
    );
    expect(worldForest).toHaveLength(1);
    expect(resolvePreviewEventsForBranch(worldForest[0], 2)).toHaveLength(1);
    expect(formatTreeYear(-2879)).toBe('2.879 TCN');
    expect(shortEditorialBranchTickLabel('Nhà Trần', 3)).toBe('03 · Nhà Trần');
    expect(shortEditorialBranchTickLabel('Thời kỳ Dựng nước Văn Lang – Âu Lạc', 2)).toBe(
      '02 · Thời kỳ Dựng…',
    );
  });

  it('1 Topic -> N Timelines: cả 2 timeline cùng topicId đều sống sót trong rừng cây và displayOrder nhỏ nhất luôn làm mặc định', () => {
    const topics: PublicTopicRef[] = [
      { id: 'topic-root', name: 'Lịch sử Việt Nam', slug: 'lich-su-vn', parentId: null },
      { id: 'topic-child', name: 'Nhà Trần', slug: 'nha-tran', parentId: 'topic-root' },
    ];
    const tlSecondary: PublicTimeline = {
      id: 'tl-root-2',
      slug: 'vn-chuyen-de',
      title: 'Việt Nam chuyên đề',
      description: null,
      coverImageUrl: null,
      displayOrder: 25,
      topicId: 'topic-root',
      topic: { id: 'topic-root', name: 'Lịch sử Việt Nam', slug: 'lich-su-vn', parentId: null },
      nodes: [],
    };
    const tlPrimary: PublicTimeline = {
      id: 'tl-root-1',
      slug: 'vn-thong-su',
      title: 'Việt Nam thông sử',
      description: null,
      coverImageUrl: null,
      displayOrder: 5,
      topicId: 'topic-root',
      topic: { id: 'topic-root', name: 'Lịch sử Việt Nam', slug: 'lich-su-vn', parentId: null },
      nodes: [],
    };
    const tlChild: PublicTimeline = {
      id: 'tl-child-1',
      slug: 'nha-tran',
      title: 'Nhà Trần',
      description: null,
      coverImageUrl: null,
      displayOrder: 10,
      topicId: 'topic-child',
      topic: { id: 'topic-child', name: 'Nhà Trần', slug: 'nha-tran', parentId: 'topic-root' },
      nodes: [],
    };

    // Dù thứ tự đầu vào đảo ngược, cả 2 timeline gốc đều sống sót và con gắn vào timeline có displayOrder nhỏ nhất
    const periods = buildPeriods([tlSecondary, tlPrimary, tlChild], topics);
    expect(periods.map((p) => p.id)).toEqual(['tl-root-1', 'tl-child-1', 'tl-root-2']);
    expect(periods.find((p) => p.id === 'tl-child-1')?.parentId).toBe('tl-root-1');

    // Resolver bài viết luôn chọn timeline có displayOrder nhỏ nhất cho topicId
    const resolveSlug = createPeriodSlugResolver([tlSecondary, tlPrimary, tlChild], topics);
    expect(resolveSlug({ topicId: 'topic-root' } as PublicArticleSummary)).toBe('vn-thong-su');

    // Trong cây TimelineTreeForest, 2 SubEra dùng chung 1 topicId đều hiển thị đầy đủ
    const subA: SubEra = {
      ...makeSubEra('sub-a', 'era-vn', 'era-vn', 'Kháng chiến 1', '1258', [
        makeTimeNode('tn-a', 'sub-a', 1258, 'Bình Lệ Nguyên'),
      ]),
      topicId: 'topic-child',
    };
    const subB: SubEra = {
      ...makeSubEra('sub-b', 'era-vn', 'era-vn', 'Kháng chiến 2', '1285', [
        makeTimeNode('tn-b', 'sub-b', 1285, 'Chương Dương'),
      ]),
      topicId: 'topic-child',
    };
    const era: Era = {
      id: 'era-vn',
      slug: 'vn-thong-su',
      title: 'Việt Nam thông sử',
      periodLabel: 'Thông sử',
      overview: '',
      subEras: [subA, subB],
      tocSubEras: [subA, subB],
    };

    const forest = buildTimelineTreeForest([era]);
    expect(forest[0].children.map((c) => c.rawId)).toEqual(['sub-a', 'sub-b']);
    expect(forest[0].topicIds).toEqual(['topic-child']);
  });
});
