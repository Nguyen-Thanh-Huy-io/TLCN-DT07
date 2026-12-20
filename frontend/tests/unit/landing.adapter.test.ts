import { describe, expect, it } from 'vitest';
import { ContentStatus, LearningPathType } from '@/constants/enums';
import {
  LANDING_ROUTES,
  buildCuriosityPrompts,
  buildLandingData,
  buildSpotlights,
  estimateCourseDurationLabel,
  formatSpotlightYear,
  type LandingCategoryShowcase,
  type LandingEra,
  type LandingSource,
  type LandingSpotlight,
} from '@/features/landing/landing.adapter';
import type { PublicEventSummaryDto, PublicPeriodDto } from '@/services/entities/landing.dto';
import type { LearningPathItem } from '@/services/entities/learner.service';

function makePeriod(overrides: Partial<PublicPeriodDto>): PublicPeriodDto {
  return {
    id: 'p-1',
    parentId: null,
    slug: 'thoi-ky-1',
    name: 'Thời kỳ 1',
    timeLabel: '938 - 1428',
    displayOrder: 1,
    startYear: 938,
    endYear: 1428,
    description: null,
    coverImageUrl: null,
    ...overrides,
  };
}

function makeEvent(overrides: Partial<PublicEventSummaryDto>): PublicEventSummaryDto {
  return {
    id: 'ev-1',
    slug: 'bach-dang-938',
    title: 'Chiến thắng Bạch Đằng',
    startYear: 938,
    eventDateNote: null,
    location: null,
    description: 'Ngô Quyền đánh bại quân Nam Hán trên sông Bạch Đằng.',
    imageUrl: 'https://cdn.example.com/bach-dang.jpg',
    category: 'Chiến tranh',
    periodSlug: 'vn-phong-kien',
    figures: [],
    locations: [],
    ...overrides,
  };
}

function makePath(overrides: Partial<LearningPathItem>): LearningPathItem {
  return {
    id: 'lp-1',
    title: 'Đại Việt độc lập',
    slug: 'dai-viet-doc-lap',
    pathType: LearningPathType.CHRONOLOGICAL,
    isSequential: true,
    displayOrder: 1,
    status: ContentStatus.PUBLISHED,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    chapters: [
      {
        id: 'ch-1',
        learningPathId: 'lp-1',
        title: 'Chương 1',
        slug: 'chuong-1',
        displayOrder: 1,
        chapterLessons: Array.from({ length: 4 }, (_, idx) => ({
          id: `cl-${idx}`,
          chapterId: 'ch-1',
          lessonId: `ls-${idx}`,
          displayOrder: idx,
          lesson: {
            id: `ls-${idx}`,
            title: `Bài ${idx + 1}`,
            slug: `bai-${idx + 1}`,
            status: ContentStatus.PUBLISHED,
          },
        })),
      },
    ],
    ...overrides,
  };
}

describe('estimateCourseDurationLabel', () => {
  it('trả về chuỗi rỗng khi số bài <= 0', () => {
    expect(estimateCourseDurationLabel(0)).toBe('');
    expect(estimateCourseDurationLabel(-2)).toBe('');
  });

  it('định dạng phút khi tổng thời lượng < 60 phút', () => {
    expect(estimateCourseDurationLabel(3)).toBe('~30 phút');
  });

  it('định dạng giờ tròn và giờ kèm phút khi >= 60 phút', () => {
    expect(estimateCourseDurationLabel(6)).toBe('~1 giờ');
    expect(estimateCourseDurationLabel(8)).toBe('~1g 20p');
  });
});

describe('buildCuriosityPrompts', () => {
  const sampleSpotlight: LandingSpotlight = {
    id: 'sp-1',
    yearLabel: '938 SCN',
    era: 'Phong kiến',
    title: 'Chiến thắng Bạch Đằng',
    summary: 'Tóm tắt sự kiện',
    imageUrl: null,
    relatedTitles: [],
    href: '/bai-viet/bach-dang-938',
  };

  const sampleEra: LandingEra = {
    id: 'era-1',
    name: 'Lịch sử Việt Nam',
    years: '2879 TCN - nay',
    subEras: [],
    eventCount: 10,
    articleCount: 20,
    imageUrl: null,
    size: 'wide',
    href: '/giai-doan/lich-su-viet-nam',
  };

  const sampleShowcase: LandingCategoryShowcase = {
    id: 'cat-1',
    slug: 'nhan-vat',
    name: 'Nhân vật lịch sử',
    description: null,
    articleCount: 150,
    href: '/bai-viet?chuyen-muc=nhan-vat',
    articles: [],
  };

  it('sinh tối đa 4 thẻ gợi ý từ dữ liệu thật + Bản đồ Khái niệm AI', () => {
    const prompts = buildCuriosityPrompts([sampleSpotlight], [sampleEra], [sampleShowcase]);
    expect(prompts).toHaveLength(4);
    expect(prompts[0].href).toBe('/bai-viet/bach-dang-938');
    expect(prompts[1].href).toBe('/giai-doan/lich-su-viet-nam');
    expect(prompts[2].href).toBe('/bai-viet?chuyen-muc=nhan-vat');
    expect(prompts[3].href).toBe(LANDING_ROUTES.CONCEPT_CANVAS);
  });

  it('vẫn giữ thẻ Bản đồ Khái niệm AI khi danh sách nguồn rỗng và loại bỏ trùng href', () => {
    const emptyPrompts = buildCuriosityPrompts([], [], []);
    expect(emptyPrompts).toHaveLength(1);
    expect(emptyPrompts[0].href).toBe(LANDING_ROUTES.CONCEPT_CANVAS);

    const dupPrompts = buildCuriosityPrompts(
      [{ ...sampleSpotlight, href: LANDING_ROUTES.CONCEPT_CANVAS }],
      [],
      [],
    );
    expect(dupPrompts).toHaveLength(1);
  });
});

describe('buildLandingData', () => {
  it('giữ đúng thứ tự displayOrder của eras, tính duration cho courses và điền curiosityPrompts', () => {
    const source: LandingSource = {
      periods: [
        makePeriod({
          id: 'p-world',
          slug: 'the-gioi',
          name: 'Lịch sử & Văn minh Thế giới',
          displayOrder: 20,
        }),
        makePeriod({
          id: 'p-vn',
          slug: 'vn-phong-kien',
          name: 'Lịch sử Việt Nam',
          displayOrder: 10,
          totalArticleCount: 345,
        }),
      ],
      events: [makeEvent({ id: 'e1' }), makeEvent({ id: 'e2', slug: 'lam-son-1418', startYear: 1418, title: 'Khởi nghĩa Lam Sơn' })],
      categoryShowcases: [
        {
          id: 'c1',
          slug: 'su-kien',
          name: 'Sự kiện',
          description: 'Các trận đánh và bước ngoặt',
          articleCount: 42,
          articles: [
            {
              id: 'a1',
              slug: 'chi-lang-1427',
              title: 'Chiến thắng Chi Lăng',
              summary: 'Trận quyết chiến năm 1427',
              imageUrl: null,
              dateLabel: '1427',
              categoryName: 'Sự kiện',
              periodSlug: 'vn-phong-kien',
            },
          ],
        },
      ],
      totalArticles: 120,
      totalCategories: 8,
      lessons: [],
      paths: [makePath({ id: 'lp-published' }), makePath({ id: 'lp-draft', status: ContentStatus.DRAFT })],
    };

    const data = buildLandingData(source, new Date('2026-12-17T00:00:00.000Z'));

    expect(data.eras.map((e) => e.name)).toEqual(['Lịch sử Việt Nam', 'Lịch sử & Văn minh Thế giới']);
    expect(data.eras[0].articleCount).toBe(345);
    expect(data.courses).toHaveLength(1);
    expect(data.courses[0].estimatedDurationLabel).toBe('~40 phút');
    expect(data.curiosityPrompts.length).toBeGreaterThanOrEqual(2);
    expect(data.stats).toEqual({
      events: 2,
      articles: 120,
      categories: 8,
      paths: 1,
    });
  });
});

describe('formatSpotlightYear & buildSpotlights', () => {
  it('định dạng năm tiền sử có dấu phân tách hàng nghìn', () => {
    expect(formatSpotlightYear(-2500000)).toBe('2.500.000 TCN');
    expect(formatSpotlightYear(-3000)).toBe('3000 TCN');
    expect(formatSpotlightYear(938)).toBe('938');
  });

  it('ưu tiên sự kiện lịch sử văn minh (>= -5000) có ảnh và chỉ fallback về tiền sử khi thiếu sự kiện', () => {
    const periods = [makePeriod({ id: 'p-vn', slug: 'vn-phong-kien', name: 'Lịch sử Việt Nam' })];
    const rootOf = () => periods[0];
    const fossil = makeEvent({
      id: 'fossil',
      slug: 'homo-habilis',
      title: 'Homo habilis (Người khéo léo)',
      startYear: -2500000,
    });
    const historical = [
      makeEvent({ id: 'h1', slug: 'ev-1', title: 'Trận Bạch Đằng', startYear: 938, isCuratedNode: true }),
      makeEvent({ id: 'h2', slug: 'ev-2', title: 'Chiếu dời đô', startYear: 1010 }),
      makeEvent({ id: 'h3', slug: 'ev-3', title: 'Bình Ngô đại cáo', startYear: 1428 }),
      makeEvent({ id: 'h4', slug: 'ev-4', title: 'Cách mạng tháng Tám', startYear: 1945 }),
    ];

    const picked = buildSpotlights([fossil, ...historical], periods, rootOf);
    expect(picked).toHaveLength(4);
    expect(picked.some((s) => s.id === 'fossil')).toBe(false);
    expect(picked.map((s) => s.id)).toEqual(['h1', 'h2', 'h3', 'h4']);

    const fallbackOnly = buildSpotlights([fossil], periods, rootOf);
    expect(fallbackOnly).toHaveLength(1);
    expect(fallbackOnly[0].yearLabel).toBe('2.500.000 TCN');
  });
});
