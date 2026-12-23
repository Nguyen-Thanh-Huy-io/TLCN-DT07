import {
  matchesLocalProvinceArticle,
  selectAdditionalCorpusArticlesForProvince,
  validateLocalHistoryStructure,
  type LocalMatchableArticle,
} from './local-history-matcher.util';
import {
  LOCAL_PROVINCE_SPECS,
  PUBLISHED_PROVINCE_SPECS,
} from './local-history-structure.config';
import { LOCAL_CURATED_NODES } from './local-history-curated-nodes';
import {
  LOCAL_CULTURE_CHILD_CATEGORIES,
  PROVINCE_SHOWCASE_ARTICLES,
} from './province-showcase-articles';
import { normalizeTimelineNodeSchedule } from '../timeline-date-normalizer.util';

describe('local-history structure, matcher & curated nodes', () => {
  it('validates exact 41-branch structure (1 root + 6 regions + 34 provinces: 14 PUBLISHED, 20 DRAFT)', () => {
    const result = validateLocalHistoryStructure();
    expect(result.errors).toEqual([]);
    expect(result.valid).toBe(true);
    expect(result.stats).toEqual({
      totalBranches: 41,
      regionCount: 6,
      provinceCount: 34,
      publishedProvinceCount: 14,
      draftProvinceCount: 20,
    });

    const bacNinh = LOCAL_PROVINCE_SPECS.find((p) => p.slug === 'lich-su-bac-ninh');
    expect(bacNinh?.regionSlug).toBe('dong-bang-song-hong');
    expect(bacNinh?.status).toBe('PUBLISHED');

    const giaLai = LOCAL_PROVINCE_SPECS.find((p) => p.slug === 'lich-su-gia-lai');
    expect(giaLai?.status).toBe('PUBLISHED');
  });

  it('prevents Vietnamese false-positive matches across regions', () => {
    const find = (slug: string) => LOCAL_PROVINCE_SPECS.find((p) => p.slug === slug)!;

    // "thuế" must not match Huế
    expect(
      matchesLocalProvinceArticle(
        { title: 'Chính sách thuế khóa và gánh nặng tô dịch', summary: null },
        find('lich-su-hue'),
      ),
    ).toBe(false);
    expect(
      matchesLocalProvinceArticle(
        { title: 'Trận tấn công kinh thành Huế năm 1885', summary: null },
        find('lich-su-hue'),
      ),
    ).toBe(true);

    // Lowercase "bình định" must not match Gia Lai (+Bình Định)
    expect(
      matchesLocalProvinceArticle(
        { title: 'Chiến dịch bình định Bách Việt của Hiệu úy Đồ Thư', summary: null },
        find('lich-su-gia-lai'),
      ),
    ).toBe(false);
    expect(
      matchesLocalProvinceArticle(
        { title: 'Võ Tánh và thành Bình Định năm 1801', summary: null },
        find('lich-su-gia-lai'),
      ),
    ).toBe(true);

    // Trận Phú Thọ (Gia Định) must not match Phú Thọ province
    expect(
      matchesLocalProvinceArticle(
        { title: 'Trận Phú Thọ (Gia Định, 1859)', summary: null },
        find('lich-su-phu-tho'),
      ),
    ).toBe(false);

    // Lễ Khao lề thế lính Hoàng Sa (Lý Sơn) belongs to Quảng Ngãi, NOT Đà Nẵng
    const khaoLe = {
      title: 'Lễ Khao lề thế lính Hoàng Sa tại đảo Lý Sơn',
      summary: 'Di sản biển đảo Quảng Ngãi',
    };
    expect(matchesLocalProvinceArticle(khaoLe, find('lich-su-da-nang'))).toBe(false);
    expect(matchesLocalProvinceArticle(khaoLe, find('lich-su-quang-ngai'))).toBe(true);

    // Chủ tịch Hồ Chí Minh must not match TP. Hồ Chí Minh
    expect(
      matchesLocalProvinceArticle(
        { title: 'Tư tưởng Hồ Chí Minh về đại đoàn kết dân tộc', summary: null },
        find('lich-su-tp-ho-chi-minh'),
      ),
    ).toBe(false);
    expect(
      matchesLocalProvinceArticle(
        { title: 'Chiến dịch Hồ Chí Minh lịch sử mùa xuân 1975', summary: null },
        find('lich-su-tp-ho-chi-minh'),
      ),
    ).toBe(true);
  });

  it('uses corrected 1754 date for Hoàng Công Chất liberating Mường Thanh and keeps every curated node valid', () => {
    const hoangCongChat = LOCAL_CURATED_NODES.find(
      (n) => n.provinceSlug === 'lich-su-dien-bien' && n.title.includes('Hoàng Công Chất'),
    );
    expect(hoangCongChat).toBeDefined();
    expect(hoangCongChat?.year).toBe(1754);

    const publishedSlugs = new Set(PUBLISHED_PROVINCE_SPECS.map((p) => p.slug));
    for (const node of LOCAL_CURATED_NODES) {
      expect(publishedSlugs.has(node.provinceSlug)).toBe(true);
      expect(node.year).not.toBe(0);
      if (node.endYear !== null && node.endYear !== undefined) {
        expect(node.endYear).toBeGreaterThanOrEqual(node.year);
      }
      const normalized = normalizeTimelineNodeSchedule({
        year: node.year,
        month: node.month ?? null,
        day: node.day ?? null,
        endYear: node.endYear ?? null,
        dateText: node.dateText ?? null,
      });
      expect(normalized.year).not.toBe(0);
    }
  });

  it('prioritizes diverse culture/heritage articles and skips near-duplicate titles', () => {
    const spec = LOCAL_PROVINCE_SPECS.find((p) => p.slug === 'lich-su-bac-ninh')!;
    const candidates: LocalMatchableArticle[] = [
      {
        id: '1',
        slug: 'a1',
        title: 'Chiến thắng Xương Giang (1427)',
        summary: null,
        startYear: 1427,
        endYear: null,
        dateText: '1427',
        coverImageUrl: null,
        rootCategorySlug: 'su-kien',
      },
      {
        id: '2',
        slug: 'a2',
        title: 'Nghệ thuật chạm khắc đá chùa Phật Tích Bắc Ninh',
        summary: null,
        startYear: 1057,
        endYear: null,
        dateText: '1057',
        coverImageUrl: 'https://example.com/a.jpg',
        rootCategorySlug: 'van-hoa-khao-co',
      },
      {
        id: '3',
        slug: 'a3',
        title: 'Khởi nghĩa nông dân tại Kinh Bắc năm 1522',
        summary: null,
        startYear: 1522,
        endYear: null,
        dateText: '1522',
        coverImageUrl: null,
        rootCategorySlug: 'su-kien',
      },
    ];

    const picked = selectAdditionalCorpusArticlesForProvince(
      candidates,
      spec,
      ['Chiến thắng Xương Giang (1427)'],
      1,
    );
    expect(picked.map((p) => p.id)).toEqual(['2']);
  });

  it('defines only UNESCO heritage subcategory and 9 history-scoped showcase articles across Bắc Ninh, Huế, and TP.HCM', () => {
    expect(LOCAL_CULTURE_CHILD_CATEGORIES.map((c) => c.slug)).toEqual([
      'di-san-unesco',
    ]);
    for (const cat of LOCAL_CULTURE_CHILD_CATEGORIES) {
      expect(cat.parentSlug).toBe('van-hoa-khao-co');
    }

    const allowedCatSlugs = new Set([
      'di-san-unesco',
      'to-chuc-xa-hoi',
      'kinh-te-thuong-mai',
    ]);
    const uniqueArticleSlugs = new Set(PROVINCE_SHOWCASE_ARTICLES.map((a) => a.slug));
    expect(PROVINCE_SHOWCASE_ARTICLES).toHaveLength(9);
    expect(uniqueArticleSlugs.size).toBe(9);

    for (const provinceSlug of [
      'lich-su-bac-ninh',
      'lich-su-hue',
      'lich-su-tp-ho-chi-minh',
    ]) {
      const list = PROVINCE_SHOWCASE_ARTICLES.filter(
        (a) => a.provinceSlug === provinceSlug,
      );
      expect(list).toHaveLength(3);
      for (const item of list) {
        expect(allowedCatSlugs.has(item.categorySlug)).toBe(true);
        expect(item.slug).not.toContain('am-thuc');
        if (
          item.categorySlug === 'to-chuc-xa-hoi' ||
          item.categorySlug === 'kinh-te-thuong-mai'
        ) {
          expect(item.startYear).toBeNull();
        }
      }
    }
  });
});
