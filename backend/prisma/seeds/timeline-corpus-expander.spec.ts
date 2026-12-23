import {
  ExistingTimelineNodeInput,
  ExpandableArticleInput,
  planTimelineNodeExpansion,
  scoreMilestoneCandidate,
  sortTimelineNodesChronologically,
} from './timeline-corpus-expander.util';

function makeArticle(
  overrides: Partial<ExpandableArticleInput> & { id: string; title: string },
): ExpandableArticleInput {
  return {
    slug: overrides.id,
    summary:
      'Tóm tắt sử liệu chi tiết đủ dài để làm mốc biên niên chính thức cho người học tra cứu.',
    startYear: 1820,
    endYear: 1820,
    dateText: null,
    isFeatured: false,
    coverImageUrl: null,
    rootCategorySlug: 'su-kien',
    ...overrides,
  };
}

describe('timeline-corpus-expander.util', () => {
  it('excludes articles outside the configured year bounds (e.g. 1772 in Triều Nguyễn 1802–1858)', () => {
    const planned = planTimelineNodeExpansion(
      [],
      [
        makeArticle({
          id: 'early-1772',
          title: 'Thượng thư Vũ Xuân Cẩn',
          startYear: 1772,
          endYear: 1852,
        }),
        makeArticle({
          id: 'in-1831',
          title: 'Cải cách hành chính 30 tỉnh thời Minh Mạng',
          startYear: 1831,
          endYear: 1832,
        }),
      ],
      { minYear: 1802, maxYear: 1858, targetNodes: 5 },
    );

    expect(planned.map((n) => n.primaryArticleId)).toEqual(['in-1831']);
  });

  it('prefers specific su-kien articles over nhan-vat and broad 56-year overviews', () => {
    const yearMap = new Map<number, number>();
    const eventArt = makeArticle({
      id: 'ev-1833',
      title: 'Khởi nghĩa Lê Văn Khôi tại Gia Định',
      startYear: 1833,
      endYear: 1835,
      rootCategorySlug: 'su-kien',
    });
    const personArt = makeArticle({
      id: 'ps-1833',
      title: 'Tiểu sử một vị quan thời Nguyễn',
      startYear: 1833,
      endYear: 1833,
      rootCategorySlug: 'nhan-vat',
    });
    const broadArt = makeArticle({
      id: 'br-1802',
      title: 'Tổng quan thể chế hành chính nửa đầu thế kỷ XIX',
      startYear: 1802,
      endYear: 1858,
      rootCategorySlug: 'the-che-xa-hoi',
    });

    expect(scoreMilestoneCandidate(eventArt, yearMap)).toBeGreaterThan(
      scoreMilestoneCandidate(personArt, yearMap),
    );
    expect(scoreMilestoneCandidate(eventArt, yearMap)).toBeGreaterThan(
      scoreMilestoneCandidate(broadArt, yearMap),
    );
  });

  it('skips articles already linked to existing nodes and avoids duplicate titles (Jaccard >= 0.65)', () => {
    const existing: ExistingTimelineNodeInput[] = [
      {
        id: 'node-1',
        title: 'Gia Long lập triều Nguyễn và xác lập quốc hiệu Việt Nam',
        year: 1802,
        month: null,
        day: null,
        endYear: 1804,
        articleIds: ['existing-linked'],
      },
    ];

    const planned = planTimelineNodeExpansion(
      existing,
      [
        makeArticle({
          id: 'existing-linked',
          title: 'Sự kiện khác nhưng đã gắn sẵn',
          startYear: 1810,
        }),
        makeArticle({
          id: 'dup-title',
          title: 'Gia Long lập nhà Nguyễn xác lập quốc hiệu Việt Nam',
          startYear: 1802,
          endYear: 1804,
        }),
        makeArticle({
          id: 'fresh-1824',
          title: 'Hoàn thành kênh Vĩnh Tế nối Châu Đốc ra Hà Tiên',
          startYear: 1824,
        }),
      ],
      { minYear: 1802, maxYear: 1858, targetNodes: 5 },
    );

    expect(planned.map((n) => n.primaryArticleId)).toEqual(['fresh-1824']);
  });

  it('distributes milestones across distinct years via year reuse penalty', () => {
    const articles = [
      makeArticle({ id: 'y1830-a', title: 'Sự kiện A năm 1830', startYear: 1830, isFeatured: false }),
      makeArticle({ id: 'y1830-b', title: 'Biến cố B tại Huế', startYear: 1830, isFeatured: false }),
      makeArticle({ id: 'y1830-c', title: 'Chiến dịch C biên giới', startYear: 1830, isFeatured: false }),
      makeArticle({ id: 'y1838-a', title: 'Hoàn thiện Đại Nam nhất thống toàn đồ', startYear: 1838, isFeatured: false }),
      makeArticle({ id: 'y1847-a', title: 'Tàu chiến Pháp bắn phá cảng Đà Nẵng', startYear: 1847, isFeatured: false }),
    ];

    const planned = planTimelineNodeExpansion([], articles, {
      minYear: 1802,
      maxYear: 1858,
      targetNodes: 3,
    });

    const years = planned.map((n) => n.year);
    expect(new Set(years).size).toBe(3);
  });

  it('attaches up to 2 related N-N articles when score >= 18 and prefers non-primary articles', () => {
    const articles = [
      makeArticle({
        id: 'primary-1833',
        title: 'Khởi nghĩa Lê Văn Khôi ở thành Phiên An',
        summary: 'Cuộc nổi dậy lớn tại thành Phiên An Gia Định năm 1833.',
        startYear: 1833,
        endYear: 1835,
        rootCategorySlug: 'su-kien',
      }),
      makeArticle({
        id: 'rel-person',
        title: 'Lê Văn Khôi và phòng tuyến thành Phiên An',
        summary: 'Nhân vật chủ chốt trong biến cố Phiên An Gia Định năm 1833.',
        startYear: 1833,
        endYear: 1835,
        rootCategorySlug: 'nhan-vat',
      }),
      makeArticle({
        id: 'rel-site',
        title: 'Thành Phiên An trong biến động Gia Định',
        summary: 'Kiến trúc phòng thủ Gia Định thời khởi nghĩa Lê Văn Khôi.',
        startYear: 1833,
        endYear: 1835,
        rootCategorySlug: 'di-tich',
      }),
      makeArticle({
        id: 'unrelated-1850',
        title: 'Nghề dệt lụa truyền thống ở vùng Bắc Bộ',
        summary: 'Phát triển thủ công nghiệp dân gian thế kỷ XIX.',
        startYear: 1850,
        endYear: 1855,
        rootCategorySlug: 'van-hoa-khao-co',
      }),
    ];

    const planned = planTimelineNodeExpansion([], articles, {
      minYear: 1802,
      maxYear: 1858,
      targetNodes: 1,
    });

    expect(planned).toHaveLength(1);
    expect(planned[0].attachedArticleIds).toEqual(
      expect.arrayContaining(['primary-1833', 'rel-person', 'rel-site']),
    );
    expect(planned[0].attachedArticleIds).not.toContain('unrelated-1850');
  });

  it('is idempotent when existing node count already meets or exceeds target', () => {
    const existing: ExistingTimelineNodeInput[] = Array.from(
      { length: 5 },
      (_, idx) => ({
        id: `n-${idx}`,
        title: `Mốc có sẵn ${idx}`,
        year: 1810 + idx,
        month: null,
        day: null,
        endYear: null,
        articleIds: [`a-${idx}`],
      }),
    );

    const planned = planTimelineNodeExpansion(
      existing,
      [makeArticle({ id: 'extra', title: 'Mốc bổ sung mới', startYear: 1840 })],
      { minYear: 1802, maxYear: 1858, targetNodes: 5 },
    );

    expect(planned).toEqual([]);
  });

  it('sorts timeline nodes chronologically by year, month, day, endYear, and title', () => {
    const sorted = sortTimelineNodesChronologically([
      { id: 'c', year: 1858, month: null, day: null, endYear: null, title: 'C' },
      { id: 'b', year: 1802, month: 6, day: 1, endYear: null, title: 'B' },
      { id: 'a', year: 1802, month: 5, day: 1, endYear: null, title: 'A' },
    ]);
    expect(sorted.map((n) => n.id)).toEqual(['a', 'b', 'c']);
  });
});
