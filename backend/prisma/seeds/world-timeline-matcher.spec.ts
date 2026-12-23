import {
  MatchableArticle,
  MatchableTimelineNode,
  TARGET_ARTICLES_PER_NODE,
  normalizeSearchText,
  planWorldTimelineEnrichment,
  scoreArticleForNode,
} from './world-timeline-matcher.util';

describe('world-timeline-matcher.util', () => {
  it('normalizes Vietnamese text without diacritics and maps đ/Đ to d', () => {
    expect(normalizeSearchText('Người tối cổ Đá cũ — Đông Sơn')).toBe(
      'nguoi toi co da cu dong son',
    );
  });

  it('prefers articles matching title keywords and close chronology over unrelated eras', () => {
    const node: MatchableTimelineNode = {
      id: 'node-rome',
      title: 'Cộng hòa La Mã mở rộng',
      description: 'Các cuộc chiến tranh Punic ở Địa Trung Hải.',
      year: -264,
      endYear: -146,
      existingArticleIds: [],
      maxDisplayOrder: -1,
    };

    const matchingArticle: MatchableArticle = {
      id: 'art-punic',
      slug: 'chien-tranh-punic-la-ma',
      title: 'Chiến tranh Punic và sự mở rộng của La Mã',
      summary: 'Xung đột giữa Cộng hòa La Mã và Carthage tại Địa Trung Hải.',
      startYear: -264,
      endYear: -146,
      isFeatured: false,
      coverImageUrl: null,
    };

    const unrelatedArticle: MatchableArticle = {
      id: 'art-other',
      slug: 'triet-hoc-trung-co',
      title: 'Triết học kinh viện thời Trung cổ',
      summary: 'Tư tưởng châu Âu thế kỷ XIII.',
      startYear: 1250,
      endYear: 1300,
      isFeatured: true,
      coverImageUrl: 'https://example.com/img.jpg',
    };

    expect(scoreArticleForNode(node, matchingArticle, 0)).toBeGreaterThan(
      scoreArticleForNode(node, unrelatedArticle, 0),
    );
  });

  it('matches empty Hominid and Lucy nodes to early human evolution articles', () => {
    const nodes: MatchableTimelineNode[] = [
      {
        id: 'node-hominid',
        title: 'Người Hominid (Hominid)',
        description: 'Giai đoạn tiến hóa sớm của loài người.',
        year: -4000000,
        endYear: null,
        existingArticleIds: [],
        maxDisplayOrder: -1,
      },
      {
        id: 'node-lucy',
        title: 'Lucy (Hominid)',
        description: 'Hóa thạch vượn người cổ.',
        year: -3500000,
        endYear: null,
        existingArticleIds: [],
        maxDisplayOrder: -1,
      },
    ];

    const articles: MatchableArticle[] = [
      {
        id: 'a-habilis',
        slug: 'homo-habilis',
        title: 'Homo habilis (Người khéo léo)',
        summary: 'Loài người cổ biết chế tác công cụ đá.',
        startYear: -2500000,
        endYear: null,
        isFeatured: false,
        coverImageUrl: null,
      },
      {
        id: 'a-erectus',
        slug: 'homo-erectus',
        title: 'Homo erectus (Người đi thẳng)',
        summary: 'Đại diện tiến hóa người tối cổ.',
        startYear: -1800000,
        endYear: null,
        isFeatured: false,
        coverImageUrl: null,
      },
      {
        id: 'a-java',
        slug: 'nguoi-toi-co-pithecanthropus-java',
        title: 'Người tối cổ Pithecanthropus (Java Man)',
        summary: 'Hóa thạch người tối cổ ở Java.',
        startYear: -2000000,
        endYear: null,
        isFeatured: false,
        coverImageUrl: null,
      },
      {
        id: 'a-yuanmou',
        slug: 'nguoi-nguyen-muu',
        title: 'Người Nguyên Mưu (Yuanmou Man)',
        summary: 'Hóa thạch người cổ ở Vân Nam.',
        startYear: -1700000,
        endYear: null,
        isFeatured: false,
        coverImageUrl: null,
      },
      {
        id: 'a-music',
        slug: 'nguon-goc-nhac-khi-va-kich-thoi-tien-su',
        title: 'Nguồn gốc Nhạc khí và Kịch thời Tiền sử',
        summary: 'Nghệ thuật biểu diễn sơ khai.',
        startYear: -100000,
        endYear: -5000,
        isFeatured: true,
        coverImageUrl: 'https://example.com/music.jpg',
      },
      {
        id: 'a-arch',
        slug: 'su-tien-hoa-cua-cho-o-va-kien-truc-nguyen-thuy',
        title: 'Sự tiến hóa của Chỗ ở và Kiến trúc Nguyên thủy',
        summary: 'Cư trú hang động và nhà lá.',
        startYear: -50000,
        endYear: -4000,
        isFeatured: true,
        coverImageUrl: 'https://example.com/arch.jpg',
      },
      {
        id: 'a-ordeal',
        slug: 'phep-thu-toi-ordeal',
        title: 'Phép thử Tội (Ordeal): Hình thức Xét xử Cổ đại',
        summary: 'Nghi lễ xét xử cổ đại thời sơ khai.',
        startYear: null,
        endYear: null,
        isFeatured: true,
        coverImageUrl: 'https://example.com/ordeal.jpg',
      },
      {
        id: 'a-cannibal',
        slug: 'tuc-an-thit-nguoi-nguyen-thuy',
        title: 'Tục ăn thịt người trong các Xã hội Nguyên thủy',
        summary: 'Tập tục trong một số bộ lạc cổ đại.',
        startYear: null,
        endYear: null,
        isFeatured: true,
        coverImageUrl: 'https://example.com/cannibal.jpg',
      },
    ];

    const planned = planWorldTimelineEnrichment(nodes, articles, 3);
    const hominidLinks = planned
      .filter((link) => link.nodeId === 'node-hominid')
      .map((link) => link.articleId);
    const lucyLinks = planned
      .filter((link) => link.nodeId === 'node-lucy')
      .map((link) => link.articleId);

    const validEvolutionIds = ['a-habilis', 'a-erectus', 'a-java', 'a-yuanmou'];
    expect(hominidLinks).toHaveLength(3);
    expect(lucyLinks).toHaveLength(3);
    expect(hominidLinks.every((id) => validEvolutionIds.includes(id))).toBe(
      true,
    );
    expect(hominidLinks).not.toContain('a-ordeal');
    expect(hominidLinks).not.toContain('a-cannibal');
    expect(lucyLinks).not.toContain('a-music');
    expect(lucyLinks).not.toContain('a-arch');
    expect(lucyLinks).not.toContain('a-ordeal');
    expect(lucyLinks).not.toContain('a-cannibal');
    expect(lucyLinks.every((id) => validEvolutionIds.includes(id))).toBe(true);

    // Empty nodes start displayOrder at 0
    const hominidOrders = planned
      .filter((link) => link.nodeId === 'node-hominid')
      .map((link) => link.displayOrder);
    expect(hominidOrders).toEqual([0, 1, 2]);
  });

  it('diversifies article choices across sibling nodes via reuse penalty', () => {
    const nodes: MatchableTimelineNode[] = [
      {
        id: 'n1',
        title: 'Văn minh sông Nile cổ đại',
        description: null,
        year: -3000,
        endYear: null,
        existingArticleIds: [],
        maxDisplayOrder: -1,
      },
      {
        id: 'n2',
        title: 'Văn minh sông Nile trung kỳ',
        description: null,
        year: -2900,
        endYear: null,
        existingArticleIds: [],
        maxDisplayOrder: -1,
      },
    ];

    const articles: MatchableArticle[] = ['a1', 'a2', 'a3', 'a4'].map(
      (id) => ({
        id,
        slug: id,
        title: 'Văn minh sông Nile',
        summary: 'Ai Cập cổ đại.',
        startYear: -2950,
        endYear: null,
        isFeatured: false,
        coverImageUrl: null,
      }),
    );

    const planned = planWorldTimelineEnrichment(nodes, articles, 2);
    const n1Ids = planned.filter((l) => l.nodeId === 'n1').map((l) => l.articleId);
    const n2Ids = planned.filter((l) => l.nodeId === 'n2').map((l) => l.articleId);

    expect(n1Ids).toEqual(['a1', 'a2']);
    expect(n2Ids).toEqual(['a3', 'a4']);
  });

  it('is idempotent: skips full nodes and appends after maxDisplayOrder without duplicates', () => {
    const nodes: MatchableTimelineNode[] = [
      {
        id: 'full',
        title: 'Đã đủ 3 bài',
        description: null,
        year: 1900,
        endYear: null,
        existingArticleIds: ['a1', 'a2', 'a3'],
        maxDisplayOrder: 2,
      },
      {
        id: 'partial',
        title: 'Đã có 1 bài',
        description: null,
        year: 1900,
        endYear: null,
        existingArticleIds: ['a1'],
        maxDisplayOrder: 4,
      },
    ];

    const articles: MatchableArticle[] = ['a1', 'a2', 'a3', 'a4'].map(
      (id) => ({
        id,
        slug: id,
        title: 'Bài viết lịch sử',
        summary: null,
        startYear: 1900,
        endYear: null,
        isFeatured: false,
        coverImageUrl: null,
      }),
    );

    const planned = planWorldTimelineEnrichment(
      nodes,
      articles,
      TARGET_ARTICLES_PER_NODE,
    );

    expect(planned.filter((l) => l.nodeId === 'full')).toHaveLength(0);
    const partialLinks = planned.filter((l) => l.nodeId === 'partial');
    expect(partialLinks).toHaveLength(2);
    expect(partialLinks.map((l) => l.articleId)).not.toContain('a1');
    expect(partialLinks.map((l) => l.displayOrder)).toEqual([5, 6]);
  });
});
