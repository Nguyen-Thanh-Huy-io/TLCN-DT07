import { describe, expect, it } from 'vitest';
import { MapPinKind } from '@/features/lessons/types/block-builder.types';
import {
  AtlasEra,
  AtlasPinCategory,
  AtlasScope,
  HISTORICAL_ATLAS_SEEDS,
} from '@/features/historical-map/data/historical-map-atlas.data';
import { resolveActiveTerritories } from '@/features/historical-map/data/historical-territories.data';
import {
  ATLAS_VIEWPORTS,
  buildCampaignNodeStops,
  buildConciseSearchQuery,
  buildTimelineTickLabels,
  computePointsBounds,
  extractShortYearLabel,
  extractTimelinesWithMapData,
  filterAtlasPins,
  formatHistoricalYear,
  inferAtlasEra,
  inferAtlasScope,
  mergePinAndNodeArticles,
  PinArticleListMode,
  resolveAtlasPins,
  resolvePinArticles,
  resolvePinRoleLabel,
  resolvePinTimeLabel,
  shouldShowTimelineTickLabel,
} from '@/features/historical-map/utils/historical-map.strategy';
import type {
  PublicHistoricalMapPin,
  PublicHistoricalMapTerritory,
  PublicTimeline,
} from '@/services/public/public-content.service';

describe('historical-map.strategy', () => {
  it('có đủ 34 tỉnh/thành Việt Nam + địa danh VN & Thế giới, không trùng slug và tọa độ hợp lệ', () => {
    const slugs = new Set<string>();
    let provinceCount = 0;
    let worldCount = 0;

    for (const seed of HISTORICAL_ATLAS_SEEDS) {
      expect(slugs.has(seed.slug)).toBe(false);
      slugs.add(seed.slug);
      expect(seed.lat).toBeGreaterThanOrEqual(-90);
      expect(seed.lat).toBeLessThanOrEqual(90);
      expect(seed.lng).toBeGreaterThanOrEqual(-180);
      expect(seed.lng).toBeLessThanOrEqual(180);
      if (seed.category === AtlasPinCategory.PROVINCE) provinceCount += 1;
      if (seed.scope === AtlasScope.WORLD) worldCount += 1;
    }

    expect(provinceCount).toBe(34);
    expect(worldCount).toBeGreaterThanOrEqual(8);
    expect(HISTORICAL_ATLAS_SEEDS.length).toBe(50);
  });

  it('resolveAtlasPins suy luận đúng scope, era, category từ dữ liệu DB tinh gọn', () => {
    const dbPins: PublicHistoricalMapPin[] = [
      {
        id: 'pin-hn',
        slug: 'lich-su-ha-noi',
        title: 'Hà Nội',
        summary: 'Trung tâm lịch sử ngàn năm.',
        latitude: 21.0285,
        longitude: 105.8542,
        pinKind: 'PROVINCE',
        topicSlug: 'lich-su-ha-noi',
        timelineSlug: 'lich-su-ha-noi',
        timelineNodeCount: 58,
        articleSlug: null,
        articleTitle: null,
        displayOrder: 1,
        metadata: { timeLabel: '1010 – nay' },
      },
      {
        id: 'pin-angkor',
        slug: 'the-gioi-angkor',
        title: 'Đế chế Angkor',
        summary: 'Văn minh Khmer Đông Nam Á.',
        latitude: 13.4125,
        longitude: 103.867,
        pinKind: 'HERITAGE',
        topicSlug: null,
        timelineSlug: null,
        timelineNodeCount: 0,
        articleSlug: null,
        articleTitle: null,
        displayOrder: 2,
        metadata: { timeLabel: '802 – 1431' },
      },
    ];

    const resolved = resolveAtlasPins([], dbPins);
    expect(resolved).toHaveLength(2);

    const hanoi = resolved[0];
    expect(hanoi.scope).toBe(AtlasScope.VIETNAM);
    expect(hanoi.era).toBe(AtlasEra.MEDIEVAL);
    expect(hanoi.category).toBe(AtlasPinCategory.PROVINCE);
    expect(hanoi.nodeCount).toBe(58);
    expect(hanoi.timelineHref).toBe('/giai-doan/lich-su-ha-noi');
    expect(hanoi.isPublishedInDb).toBe(true);

    const resolvedWithoutFallback = resolveAtlasPins([], dbPins, []);
    expect(resolvedWithoutFallback[0].pinKind).toBe(MapPinKind.PROVINCE);

    const angkor = resolved[1];
    expect(angkor.scope).toBe(AtlasScope.WORLD);
    expect(angkor.era).toBe(AtlasEra.MEDIEVAL);
    expect(angkor.category).toBe(AtlasPinCategory.WORLD_CIVILIZATION);
    expect(angkor.isPublishedInDb).toBe(false);

    expect(
      inferAtlasScope({ slug: 'custom-site', topicSlug: null, latitude: 48.85, longitude: 2.35 }),
    ).toBe(AtlasScope.WORLD);
    expect(inferAtlasEra(-3100)).toBe(AtlasEra.PREHISTORIC);
    expect(inferAtlasEra(1858)).toBe(AtlasEra.MODERN);
    expect(inferAtlasEra(1954)).toBe(AtlasEra.CONTEMPORARY);
    expect(inferAtlasEra(null)).toBe(AtlasEra.MEDIEVAL);

    const bceAndEmptyPins: PublicHistoricalMapPin[] = [
      {
        id: 'pin-bce',
        slug: 'diem-co-loa-test',
        title: 'Cổ Loa',
        summary: null,
        latitude: 21.11,
        longitude: 105.87,
        pinKind: 'CAPITAL',
        topicSlug: null,
        timelineSlug: null,
        timelineNodeCount: 0,
        articleSlug: null,
        articleTitle: null,
        displayOrder: 1,
        metadata: { timeLabel: '257 TCN – 179 TCN' },
      },
      {
        id: 'pin-no-year',
        slug: 'diem-khong-nam',
        title: 'Địa danh không ghi năm',
        summary: null,
        latitude: 16.0,
        longitude: 108.2,
        pinKind: 'HERITAGE',
        topicSlug: null,
        timelineSlug: null,
        timelineNodeCount: 0,
        articleSlug: null,
        articleTitle: null,
        displayOrder: 2,
      },
    ];
    const [bceResolved, noYearResolved] = resolveAtlasPins([], bceAndEmptyPins, []);
    expect(bceResolved.era).toBe(AtlasEra.ANCIENT);
    expect(noYearResolved.era).toBe(AtlasEra.MEDIEVAL);
  });

  it('resolveAtlasPins ánh xạ đúng số mốc, số bài viết và previewArticles từ PublicTimeline', () => {
    const mockTimelines = [
      {
        id: 'tl-1',
        slug: 'lich-su-ha-noi',
        title: 'Lịch sử Hà Nội',
        description: null,
        coverImageUrl: null,
        displayOrder: 1,
        topicId: 't-1',
        topic: { id: 't-1', name: 'Hà Nội', slug: 'lich-su-ha-noi', parentId: null },
        nodes: [{ id: 'n1' }, { id: 'n2' }, { id: 'n3' }],
        totalTopicArticles: 30,
        previewArticles: [
          { slug: 'art-1', title: 'Hoàng thành Thăng Long', coverImageUrl: null, category: null },
          { slug: 'art-2', title: 'Văn Miếu', coverImageUrl: null, category: null },
        ],
      },
    ] as unknown as PublicTimeline[];

    const resolved = resolveAtlasPins(mockTimelines);
    const hanoi = resolved.find((p) => p.slug === 'lich-su-ha-noi');
    expect(hanoi?.isPublishedInDb).toBe(true);
    expect(hanoi?.nodeCount).toBe(3);
    expect(hanoi?.articleCount).toBe(30);
    expect(hanoi?.previewArticles).toHaveLength(2);
    expect(hanoi?.timelineHref).toBe('/giai-doan/lich-su-ha-noi');
  });

  it('filterAtlasPins lọc chính xác theo scope, era, category, query và năm (Time Scrubber)', () => {
    const resolved = resolveAtlasPins([]);

    const worldOnly = filterAtlasPins(resolved, {
      scope: AtlasScope.WORLD,
      era: AtlasEra.ALL,
      category: AtlasPinCategory.ALL,
      query: '',
    });
    expect(worldOnly.every((p) => p.scope === AtlasScope.WORLD)).toBe(true);
    expect(worldOnly.length).toBeGreaterThanOrEqual(8);

    const year1288 = filterAtlasPins(resolved, {
      scope: AtlasScope.VIETNAM,
      era: AtlasEra.ALL,
      category: AtlasPinCategory.ALL,
      query: '',
      yearFilterEnabled: true,
      selectedYear: 1288,
    });
    expect(year1288.some((p) => p.slug === 'diem-bach-dang-1288')).toBe(true);
    expect(year1288.some((p) => p.slug === 'diem-co-loa')).toBe(false);

    const battles = filterAtlasPins(resolved, {
      scope: AtlasScope.VIETNAM,
      era: AtlasEra.ALL,
      category: AtlasPinCategory.BATTLE,
      query: 'Bạch Đằng',
    });
    expect(battles).toHaveLength(1);
    expect(battles[0].slug).toBe('diem-bach-dang-1288');

    expect(formatHistoricalYear(-2000)).toBe('2000 TCN');
    expect(formatHistoricalYear(0)).toBe('Năm 1');
    expect(formatHistoricalYear(1288)).toBe('Năm 1288');
    expect(ATLAS_VIEWPORTS[AtlasScope.VIETNAM].zoom).toBeGreaterThan(
      ATLAS_VIEWPORTS[AtlasScope.WORLD].zoom,
    );
  });

  it('resolveActiveTerritories trả đúng ranh giới lãnh thổ lịch sử theo từng năm', () => {
    const defaultList = resolveActiveTerritories({
      scope: AtlasScope.VIETNAM,
      yearFilterEnabled: false,
      selectedYear: 1288,
    });
    expect(defaultList).toHaveLength(1);
    expect(defaultList[0].id).toBe('viet-nam-thong-nhat');
    expect(defaultList[0].polygon.length).toBeGreaterThanOrEqual(25);

    const year40 = resolveActiveTerritories({
      scope: AtlasScope.VIETNAM,
      yearFilterEnabled: true,
      selectedYear: 40,
    }).map((t) => t.id);
    expect(year40).toContain('hai-ba-trung');
    expect(year40).toContain('phu-nam');

    const year1288 = resolveActiveTerritories({
      scope: AtlasScope.VIETNAM,
      yearFilterEnabled: true,
      selectedYear: 1288,
    }).map((t) => t.id);
    expect(year1288).toContain('dai-viet-ly-tran');
    expect(year1288).toContain('champa');

    const year1700 = resolveActiveTerritories({
      scope: AtlasScope.VIETNAM,
      yearFilterEnabled: true,
      selectedYear: 1700,
    }).map((t) => t.id);
    expect(year1700).toContain('dang-ngoai');
    expect(year1700).toContain('dang-trong');

    const worldList = resolveActiveTerritories({
      scope: AtlasScope.WORLD,
      yearFilterEnabled: true,
      selectedYear: 1288,
    });
    expect(worldList).toHaveLength(0);
  });

  it('extractTimelinesWithMapData, buildCampaignNodeStops và computePointsBounds hoạt động đúng cho chế độ Chiến dịch', () => {
    const timeline = {
      id: 'tl-cmtt',
      slug: 'cach-mang-thang-tam',
      title: 'Cách mạng Tháng Tám 1945',
      nodes: [
        { id: 'n-tan-trao', title: 'Tân Trào', dateText: '13 – 15/8/1945', year: 1945 },
        { id: 'n-ha-noi', title: 'Hà Nội', dateText: '19/8/1945', year: 1945 },
        { id: 'n-empty', title: 'Mốc chưa có dữ liệu', dateText: '1945', year: 1945 },
      ],
    } as unknown as PublicTimeline;

    const pins: PublicHistoricalMapPin[] = [
      {
        id: 'p-1',
        slug: 'cmtt-tan-trao',
        title: 'Tân Trào',
        summary: null,
        latitude: 21.74,
        longitude: 105.45,
        pinKind: 'CAPITAL',
        topicSlug: null,
        timelineSlug: 'cach-mang-thang-tam',
        timelineNodeId: 'n-tan-trao',
        timelineNodeTitle: 'Tân Trào',
        timelineNodeCount: 3,
        articleSlug: null,
        articleTitle: null,
        displayOrder: 1,
        metadata: { timeLabel: '13 – 15/8/1945' },
      },
      {
        id: 'p-2',
        slug: 'cmtt-hn',
        title: 'Hà Nội',
        summary: null,
        latitude: 21.02,
        longitude: 105.85,
        pinKind: 'CAPITAL',
        topicSlug: null,
        timelineSlug: 'cach-mang-thang-tam',
        timelineNodeId: 'n-ha-noi',
        timelineNodeTitle: 'Hà Nội',
        timelineNodeCount: 3,
        articleSlug: null,
        articleTitle: null,
        displayOrder: 2,
        metadata: { timeLabel: '19/8/1945' },
      },
      {
        id: 'p-single',
        slug: 'lich-su-lao-cai',
        title: 'Lào Cai',
        summary: null,
        latitude: 22.48,
        longitude: 103.97,
        pinKind: 'PROVINCE',
        topicSlug: 'lich-su-lao-cai',
        timelineSlug: 'lich-su-lao-cai',
        timelineNodeCount: 10,
        articleSlug: null,
        articleTitle: null,
        displayOrder: 3,
        metadata: { timeLabel: '1895 – nay' },
      },
    ];

    const territories: PublicHistoricalMapTerritory[] = [
      {
        id: 't-vb',
        name: 'Khu Giải phóng Việt Bắc',
        subtitle: null,
        strokeColor: '#8B1E24',
        fillColor: '#E89B73',
        fillOpacity: 0.4,
        dashed: false,
        startYear: 1945,
        endYear: 1945,
        labelLat: 22.1,
        labelLng: 105.8,
        geoJson: { type: 'FeatureCollection', features: [] },
        timelineSlug: 'cach-mang-thang-tam',
        timelineTitle: 'Cách mạng Tháng Tám 1945',
        timelineNodeId: 'n-tan-trao',
      },
    ];

    const campaigns = extractTimelinesWithMapData([timeline], pins, territories);
    expect(campaigns).toHaveLength(1);
    expect(campaigns[0].slug).toBe('cach-mang-thang-tam');
    expect(campaigns[0].pinCount).toBe(2);
    expect(campaigns[0].territoryCount).toBe(1);

    const resolved = resolveAtlasPins([timeline], pins);
    const stops = buildCampaignNodeStops(timeline, resolved, territories);
    expect(stops).toHaveLength(3);
    expect(stops[0]).toMatchObject({
      id: 'n-tan-trao',
      pinCount: 1,
      territoryCount: 1,
      hasMapData: true,
    });
    expect(stops[1]).toMatchObject({
      id: 'n-ha-noi',
      pinCount: 1,
      territoryCount: 0,
      hasMapData: true,
    });
    expect(stops[2]).toMatchObject({
      id: 'n-empty',
      pinCount: 0,
      territoryCount: 0,
      hasMapData: false,
    });

    const bounds = computePointsBounds([
      { lat: 21.02, lng: 105.85 },
      { lat: 21.74, lng: 105.45 },
    ]);
    expect(bounds).not.toBeNull();
    expect(bounds?.[0][0]).toBeLessThan(21.02);
    expect(bounds?.[1][0]).toBeGreaterThan(21.74);
    expect(computePointsBounds([])).toBeNull();
  });

  it('buildCampaignNodeStops giữ đúng thứ tự mốc đã dựng trong Timeline', () => {
    const orderedTimeline = {
      id: 'tl-cmtt-ordered',
      slug: 'cach-mang-thang-tam',
      title: 'Cách mạng Tháng Tám 1945',
      nodes: [
        { id: 'n-9-3', title: 'Nhật đảo chính Pháp', dateText: '9/3/1945', year: 1945 },
        { id: 'n-12-3', title: 'Chỉ thị Nhật - Pháp bắn nhau', dateText: '12/3/1945', year: 1945 },
        { id: 'n-19-8', title: 'Tổng khởi nghĩa Hà Nội', dateText: '19/8/1945', year: 1945 },
        { id: 'n-2-9', title: 'Tuyên ngôn Độc lập', dateText: '2/9/1945', year: 1945 },
        { id: 'n-no-date-1', title: 'Bối cảnh không ngày 1', dateText: 'Bối cảnh', year: null },
        { id: 'n-no-date-2', title: 'Bối cảnh không ngày 2', dateText: '', year: null },
      ],
    } as unknown as PublicTimeline;

    const stops = buildCampaignNodeStops(orderedTimeline, [], []);
    expect(stops.map((s) => s.id)).toEqual([
      'n-9-3',
      'n-12-3',
      'n-19-8',
      'n-2-9',
      'n-no-date-1',
      'n-no-date-2',
    ]);
  });

  it('1 Topic -> N Timelines: byTopicSlug luôn chọn timeline có displayOrder nhỏ nhất và giữ đủ cả 2 timeline trong danh sách chiến dịch', () => {
    const sharedTopic = {
      id: 'topic-hn',
      name: 'Hà Nội',
      slug: 'lich-su-ha-noi',
      parentId: null,
    };
    const secondaryTl = {
      id: 'tl-hn-2',
      slug: 'ha-noi-khang-chien',
      title: 'Hà Nội kháng chiến',
      description: null,
      coverImageUrl: null,
      displayOrder: 20,
      topicId: sharedTopic.id,
      topic: sharedTopic,
      nodes: [{ id: 'n-sec-1' }],
      totalTopicArticles: 12,
    } as unknown as PublicTimeline;
    const primaryTl = {
      id: 'tl-hn-1',
      slug: 'ha-noi-ngan-nam',
      title: 'Hà Nội ngàn năm',
      description: null,
      coverImageUrl: null,
      displayOrder: 5,
      topicId: sharedTopic.id,
      topic: sharedTopic,
      nodes: [{ id: 'n-pri-1' }, { id: 'n-pri-2' }],
      totalTopicArticles: 40,
    } as unknown as PublicTimeline;

    const dbPins: PublicHistoricalMapPin[] = [
      {
        id: 'pin-topic-only',
        slug: 'pin-ha-noi-mac-dinh',
        title: 'Hà Nội (theo chủ đề)',
        summary: null,
        latitude: 21.0285,
        longitude: 105.8542,
        pinKind: 'PROVINCE',
        topicSlug: sharedTopic.slug,
        timelineSlug: null,
        timelineNodeCount: 0,
        articleSlug: null,
        articleTitle: null,
        displayOrder: 1,
        metadata: { timeLabel: '1010 – nay' },
      },
      {
        id: 'pin-tl-1',
        slug: 'pin-tl-1',
        title: 'Thăng Long 1010',
        summary: null,
        latitude: 21.03,
        longitude: 105.84,
        pinKind: 'CAPITAL',
        topicSlug: sharedTopic.slug,
        timelineSlug: primaryTl.slug,
        timelineNodeId: 'n-pri-1',
        timelineNodeTitle: 'Dời đô',
        timelineNodeCount: 2,
        articleSlug: null,
        articleTitle: null,
        displayOrder: 2,
        metadata: { timeLabel: '1010' },
      },
      {
        id: 'pin-tl-2',
        slug: 'pin-tl-2',
        title: 'Hà Nội 1946',
        summary: null,
        latitude: 21.02,
        longitude: 105.85,
        pinKind: 'BATTLE',
        topicSlug: sharedTopic.slug,
        timelineSlug: secondaryTl.slug,
        timelineNodeId: 'n-sec-1',
        timelineNodeTitle: 'Toàn quốc kháng chiến',
        timelineNodeCount: 1,
        articleSlug: null,
        articleTitle: null,
        displayOrder: 3,
        metadata: { timeLabel: '1946' },
      },
    ];

    // Dù primaryTl đứng trước hay sau secondaryTl, byTopicSlug vẫn luôn chọn displayOrder nhỏ nhất (5)
    for (const order of [
      [primaryTl, secondaryTl],
      [secondaryTl, primaryTl],
    ]) {
      const resolved = resolveAtlasPins(order, dbPins);
      const topicPin = resolved.find((p) => p.slug === 'pin-ha-noi-mac-dinh');
      expect(topicPin?.timelineHref).toBe('/giai-doan/ha-noi-ngan-nam');
      expect(topicPin?.nodeCount).toBe(2);

      // Cả 2 timeline gắn trực tiếp vẫn giữ nguyên link riêng
      expect(resolved.find((p) => p.slug === 'pin-tl-1')?.timelineHref).toBe(
        '/giai-doan/ha-noi-ngan-nam',
      );
      expect(resolved.find((p) => p.slug === 'pin-tl-2')?.timelineHref).toBe(
        '/giai-doan/ha-noi-khang-chien',
      );

      // Cả 2 timeline cùng topic đều sống sót trong danh sách chiến dịch
      const campaigns = extractTimelinesWithMapData(order, dbPins, []);
      expect(campaigns.map((c) => c.slug).sort()).toEqual([
        'ha-noi-khang-chien',
        'ha-noi-ngan-nam',
      ]);
    }
  });

  it('buildConciseSearchQuery rút gọn tên địa danh và loại bỏ tiền tố địa lý chung cho link Tư liệu', () => {
    expect(buildConciseSearchQuery('Chiến khu Ba Tơ, Quảng Ngãi')).toBe('Ba Tơ');
    expect(buildConciseSearchQuery('Thị xã Bắc Giang')).toBe('Bắc Giang');
    expect(buildConciseSearchQuery('Quảng trường Ba Đình, Hà Nội')).toBe('Ba Đình');
    expect(buildConciseSearchQuery('Vườn Ông Thượng, Sài Gòn')).toBe('Vườn Ông Thượng');
    expect(buildConciseSearchQuery('Căn cứ Tân Trào – Tuyên Quang')).toBe('Tân Trào');
    expect(buildConciseSearchQuery('chiến khu việt bắc - thái nguyên')).toBe('việt bắc');
    expect(buildConciseSearchQuery('   ')).toBe('');

    const dbPins: PublicHistoricalMapPin[] = [
      {
        id: 'pin-ba-to',
        slug: 'cmtt-ba-to',
        title: 'Chiến khu Ba Tơ, Quảng Ngãi',
        summary: null,
        latitude: 14.76,
        longitude: 108.73,
        pinKind: 'BATTLE',
        topicSlug: null,
        timelineSlug: 'cach-mang-thang-tam',
        timelineNodeCount: 1,
        articleSlug: null,
        articleTitle: null,
        displayOrder: 1,
        metadata: { timeLabel: '11/3/1945' },
      },
    ];
    const [resolvedPin] = resolveAtlasPins([], dbPins, []);
    expect(resolvedPin.searchHref).toBe(`/bai-viet?q=${encodeURIComponent('Ba Tơ')}`);
  });

  it('resolveAtlasPins bảo toàn metadata nguồn sử liệu, độ chính xác và địa danh xưa/nay từ DB', () => {
    const dbPins: PublicHistoricalMapPin[] = [
      {
        id: 'pin-co-loa',
        slug: 'diem-co-loa',
        title: 'Thành Cổ Loa',
        summary: 'Kinh đô nước Âu Lạc.',
        latitude: 21.1125,
        longitude: 105.8736,
        pinKind: 'CAPITAL',
        topicSlug: null,
        timelineSlug: null,
        timelineNodeCount: 0,
        articleSlug: null,
        articleTitle: null,
        displayOrder: 1,
        metadata: {
          sourceText: 'Đại Việt sử ký toàn thư, Ngoại kỷ, quyển I',
          sourceUrl: 'https://vi.wikipedia.org/wiki/C%E1%BB%95_Loa',
          precision: 'EXACT',
          timeLabel: 'Thế kỷ III TCN',
        },
      },
      {
        id: 'pin-no-meta',
        slug: 'diem-khong-metadata',
        title: 'Điểm không có metadata',
        summary: null,
        latitude: 16.05,
        longitude: 108.2,
        pinKind: 'HERITAGE',
        topicSlug: null,
        timelineSlug: null,
        timelineNodeCount: 0,
        articleSlug: null,
        articleTitle: null,
        displayOrder: 2,
      },
    ];

    const resolved = resolveAtlasPins([], dbPins, []);
    expect(resolved[0].metadata).toEqual({
      sourceText: 'Đại Việt sử ký toàn thư, Ngoại kỷ, quyển I',
      sourceUrl: 'https://vi.wikipedia.org/wiki/C%E1%BB%95_Loa',
      precision: 'EXACT',
      timeLabel: 'Thế kỷ III TCN',
    });
    expect(resolved[1].metadata).toBeNull();

    const fallbackResolved = resolveAtlasPins([]);
    expect(fallbackResolved[0].metadata).toBeNull();
  });

  it('resolvePinRoleLabel trả nhãn vai trò từ metadata hoặc null (không fallback cứng)', () => {
    expect(resolvePinRoleLabel({ metadata: { roleLabel: '  Căn cứ khởi nghĩa  ' } })).toBe(
      'Căn cứ khởi nghĩa',
    );
    expect(resolvePinRoleLabel({ metadata: { roleLabel: '   ' } })).toBeNull();
    expect(resolvePinRoleLabel({ metadata: { roleLabel: null } })).toBeNull();
    expect(resolvePinRoleLabel({ metadata: null })).toBeNull();
  });

  it('resolvePinTimeLabel ưu tiên metadata.timeLabel -> pin.dateText -> activeNodeStop.dateLabel -> null', () => {
    expect(
      resolvePinTimeLabel(
        { metadata: { timeLabel: ' 19/8/1945 ' }, dateText: 'Tháng 8/1945' },
        { dateLabel: '1945' },
      ),
    ).toBe('19/8/1945');

    expect(
      resolvePinTimeLabel(
        { metadata: { timeLabel: '   ' }, dateText: ' Tháng 8/1945 ' },
        { dateLabel: '1945' },
      ),
    ).toBe('Tháng 8/1945');

    expect(
      resolvePinTimeLabel(
        { metadata: null, dateText: '  ' },
        { dateLabel: ' 13 – 15/8/1945 ' },
      ),
    ).toBe('13 – 15/8/1945');

    expect(resolvePinTimeLabel({ metadata: null, dateText: '' }, { dateLabel: '  ' })).toBeNull();
    expect(resolvePinTimeLabel({ metadata: null, dateText: '' }, null)).toBeNull();
  });

  it('resolvePinArticles ưu tiên bài gắn riêng (PIN_LINKED), nếu không trả tối đa 3 bài chủ đề (TOPIC_FALLBACK)', () => {
    const dbPins: PublicHistoricalMapPin[] = [
      {
        id: 'pin-linked',
        slug: 'diem-tan-trao',
        title: 'Đình Tân Trào',
        summary: 'Nơi họp Quốc dân Đại hội.',
        latitude: 21.74,
        longitude: 105.45,
        pinKind: 'HERITAGE',
        topicSlug: 'cach-mang-thang-tam',
        timelineSlug: 'cach-mang-thang-tam',
        timelineNodeCount: 5,
        articleSlug: 'quoc-dan-dai-hoi-tan-trao',
        articleTitle: 'Quốc dân Đại hội Tân Trào',
        displayOrder: 1,
        metadata: {
          roleLabel: 'Nơi họp Quốc dân Đại hội',
          timeLabel: '16–17/8/1945',
        },
      },
      {
        id: 'pin-fallback',
        slug: 'lich-su-ha-noi',
        title: 'Hà Nội',
        summary: 'Trung tâm chính trị.',
        latitude: 21.0285,
        longitude: 105.8542,
        pinKind: 'PROVINCE',
        topicSlug: 'lich-su-ha-noi',
        timelineSlug: 'lich-su-ha-noi',
        timelineNodeCount: 10,
        articleSlug: null,
        articleTitle: null,
        displayOrder: 2,
        metadata: {
          timeLabel: '1010 – nay',
        },
      },
    ];

    const previewArticles = [
      { slug: 'art-1', title: 'Bài 1', coverImageUrl: null, category: null },
      { slug: 'art-2', title: 'Bài 2', coverImageUrl: null, category: null },
      { slug: 'art-3', title: 'Bài 3', coverImageUrl: null, category: null },
      { slug: 'art-4', title: 'Bài 4', coverImageUrl: null, category: null },
    ];

    const mockTimelines = [
      {
        id: 'tl-hn',
        slug: 'lich-su-ha-noi',
        title: 'Lịch sử Hà Nội',
        description: null,
        coverImageUrl: null,
        displayOrder: 1,
        topicId: 't-hn',
        topic: { id: 't-hn', name: 'Hà Nội', slug: 'lich-su-ha-noi', parentId: null },
        nodes: [],
        previewArticles,
      },
    ] as unknown as PublicTimeline[];

    const [linkedPin, fallbackPin] = resolveAtlasPins(mockTimelines, dbPins, []);
    expect(linkedPin.articleTitle).toBe('Quốc dân Đại hội Tân Trào');
    expect(resolvePinRoleLabel(linkedPin)).toBe('Nơi họp Quốc dân Đại hội');
    expect(resolvePinTimeLabel(linkedPin)).toBe('16–17/8/1945');

    const linkedResult = resolvePinArticles(linkedPin);
    expect(linkedResult.mode).toBe(PinArticleListMode.PIN_LINKED);
    expect(linkedResult.items).toHaveLength(1);
    expect(linkedResult.items[0]).toMatchObject({
      slug: 'quoc-dan-dai-hoi-tan-trao',
      title: 'Quốc dân Đại hội Tân Trào',
      summary: 'Nơi họp Quốc dân Đại hội.',
      coverImageUrl: null,
      category: null,
    });

    const linkedWithRichPreview = resolvePinArticles({
      ...fallbackPin,
      articleHref: '/bai-viet/art-2?ref=map',
      articleSlug: undefined,
      articleTitle: null,
    });
    expect(linkedWithRichPreview.mode).toBe(PinArticleListMode.PIN_LINKED);
    expect(linkedWithRichPreview.items).toEqual([previewArticles[1]]);

    const linkedWithEncodedHref = resolvePinArticles({
      ...fallbackPin,
      articleHref: '/bai-viet/bai%20viet%20dac%20biet/',
      articleSlug: undefined,
      articleTitle: null,
    });
    expect(linkedWithEncodedHref.mode).toBe(PinArticleListMode.PIN_LINKED);
    expect(linkedWithEncodedHref.items[0].slug).toBe('bai viet dac biet');
    expect(linkedWithEncodedHref.items[0].title).toBe('Hà Nội');

    const fallbackResult = resolvePinArticles(fallbackPin);
    expect(fallbackResult.mode).toBe(PinArticleListMode.TOPIC_FALLBACK);
    expect(fallbackResult.items).toHaveLength(3);
    expect(fallbackResult.items.map((item) => item.slug)).toEqual(['art-1', 'art-2', 'art-3']);

    const invalidHrefFallback = resolvePinArticles({
      ...fallbackPin,
      articleHref: '/dong-thoi-gian/lich-su-ha-noi',
      articleSlug: undefined,
    });
    expect(invalidHrefFallback.mode).toBe(PinArticleListMode.TOPIC_FALLBACK);
    expect(invalidHrefFallback.items).toHaveLength(3);
  });

  it('resolveAtlasPins và resolvePinArticles hỗ trợ nhiều linkedArticles (giữ thứ tự, khớp rich preview, khử trùng)', () => {
    const richPreview = [
      {
        id: 'a-2',
        slug: 'art-2',
        title: 'Văn Miếu - Quốc Tử Giám',
        summary: 'Trường đại học đầu tiên của Việt Nam.',
        coverImageUrl: 'https://cdn.example.com/van-mieu.jpg',
        category: { name: 'Di sản', slug: 'di-san', icon: null },
      },
      {
        id: 'a-4',
        slug: 'art-4',
        title: 'Hồ Hoàn Kiếm',
        summary: 'Gắn với truyền thuyết trả gươm.',
        coverImageUrl: 'https://cdn.example.com/ho-guom.jpg',
        category: null,
      },
    ];

    const timelines = [
      {
        id: 'tl-hn',
        slug: 'lich-su-ha-noi',
        title: 'Lịch sử Hà Nội',
        description: null,
        coverImageUrl: null,
        displayOrder: 1,
        topicId: 't-hn',
        topic: { id: 't-hn', name: 'Hà Nội', slug: 'lich-su-ha-noi', parentId: null },
        nodes: [],
        previewArticles: richPreview,
      },
    ] as unknown as PublicTimeline[];

    const dbPins: PublicHistoricalMapPin[] = [
      {
        id: 'pin-multi',
        slug: 'diem-ha-noi-multi',
        title: 'Kinh đô Thăng Long',
        summary: 'Tóm tắt ghim Hà Nội.',
        latitude: 21.0285,
        longitude: 105.8542,
        pinKind: 'CAPITAL',
        topicSlug: 'lich-su-ha-noi',
        timelineSlug: null,
        timelineNodeCount: 0,
        articleSlug: 'art-4',
        articleTitle: 'Hồ Hoàn Kiếm',
        linkedArticles: [
          { id: 'a-4', slug: 'art-4', title: 'Hồ Hoàn Kiếm (short)' },
          { id: 'a-custom', slug: 'bai-chua-co-trong-preview', title: 'Chiếu dời đô' },
          { id: 'a-2', slug: 'art-2', title: 'Văn Miếu (short)' },
          { id: 'a-4-dup', slug: 'art-4', title: 'Trùng slug' },
        ],
        displayOrder: 1,
        metadata: {
          timeLabel: '1010',
          articleIds: ['a-4', 'a-custom', 'a-2'],
        },
      },
    ];

    const [multiPin] = resolveAtlasPins(timelines, dbPins, []);
    expect(multiPin.dateText).toBe('1010');
    expect(multiPin.era).toBe(AtlasEra.MEDIEVAL);
    expect(multiPin.isPublishedInDb).toBe(true);
    expect(multiPin.linkedArticles.map((item) => item.slug)).toEqual([
      'art-4',
      'bai-chua-co-trong-preview',
      'art-2',
    ]);

    const result = resolvePinArticles(multiPin);
    expect(result.mode).toBe(PinArticleListMode.PIN_LINKED);
    expect(result.items).toHaveLength(3);
    expect(result.items[0]).toEqual(richPreview[1]);
    expect(result.items[1]).toEqual({
      id: 'a-custom',
      slug: 'bai-chua-co-trong-preview',
      title: 'Chiếu dời đô',
      summary: 'Tóm tắt ghim Hà Nội.',
      coverImageUrl: null,
      dateText: '1010',
      startYear: 1010,
      endYear: null,
      category: null,
    });
    expect(result.items[2]).toEqual(richPreview[0]);
  });

  it('buildCampaignNodeStops và mergePinAndNodeArticles kéo bài viết gắn với mốc thời gian và khử trùng slug', () => {
    const artPin = {
      id: 'a-pin',
      slug: 'bai-cua-diem',
      title: 'Bài của điểm',
      coverImageUrl: null,
      category: null,
    };
    const artNodeOnly = {
      id: 'a-node',
      slug: 'bai-cua-moc',
      title: 'Bài của mốc',
      coverImageUrl: null,
      category: null,
    };
    const timeline = {
      id: 'tl-merge',
      slug: 'cach-mang-thang-tam',
      title: 'Cách mạng Tháng Tám 1945',
      nodes: [
        {
          id: 'n-1',
          title: 'Hà Nội 19/8',
          dateText: '19/8/1945',
          year: 1945,
          article: artPin,
          articles: [artPin, artNodeOnly],
        },
        {
          id: 'n-2',
          title: 'Mốc rỗng',
          dateText: '1945',
          year: 1945,
          article: null,
          articles: [],
        },
      ],
    } as unknown as PublicTimeline;

    const stops = buildCampaignNodeStops(timeline, [], []);
    expect(stops[0].articles.map((a) => a.slug)).toEqual(['bai-cua-diem', 'bai-cua-moc']);
    expect(stops[1].articles).toEqual([]);

    const dbPins: PublicHistoricalMapPin[] = [
      {
        id: 'pin-with-node',
        slug: 'diem-hn-19-8',
        title: 'Nhà hát Lớn',
        summary: null,
        latitude: 21.024,
        longitude: 105.857,
        pinKind: 'HERITAGE',
        topicSlug: null,
        timelineSlug: 'cach-mang-thang-tam',
        timelineNodeId: 'n-1',
        timelineNodeTitle: 'Hà Nội 19/8',
        timelineNodeCount: 2,
        articleSlug: 'bai-cua-diem',
        articleTitle: 'Bài của điểm',
        linkedArticles: [{ id: 'a-pin', slug: 'bai-cua-diem', title: 'Bài của điểm' }],
        displayOrder: 1,
      },
      {
        id: 'pin-empty',
        slug: 'diem-trong',
        title: 'Điểm trống',
        summary: null,
        latitude: 16.0,
        longitude: 108.2,
        pinKind: 'HERITAGE',
        topicSlug: null,
        timelineSlug: null,
        timelineNodeCount: 0,
        articleSlug: null,
        articleTitle: null,
        displayOrder: 2,
      },
    ];

    const [pinWithNode, pinEmpty] = resolveAtlasPins([timeline], dbPins, []);
    const merged = mergePinAndNodeArticles(pinWithNode, stops[0].articles);
    expect(merged.mode).toBe(PinArticleListMode.PIN_LINKED);
    expect(merged.hasNodeArticles).toBe(true);
    expect(merged.items.map((a) => a.slug)).toEqual(['bai-cua-diem', 'bai-cua-moc']);

    const emptyMerged = mergePinAndNodeArticles(
      { ...pinEmpty, previewArticles: [artNodeOnly] },
      [],
    );
    expect(emptyMerged.mode).toBe(PinArticleListMode.TOPIC_FALLBACK);
    expect(emptyMerged.hasNodeArticles).toBe(false);
    expect(emptyMerged.items.map((a) => a.slug)).toEqual(['bai-cua-moc']);
  });

  it('mergePinAndNodeArticles bảo toàn coverImageUrl và ưu tiên URL không rỗng khi khử trùng theo slug', () => {
    const dbPins: PublicHistoricalMapPin[] = [
      {
        id: 'pin-cover',
        slug: 'diem-co-anh',
        title: 'Điểm có ảnh bìa',
        summary: null,
        latitude: 21.0285,
        longitude: 105.8542,
        pinKind: 'HERITAGE',
        topicSlug: 'lich-su-ha-noi',
        timelineSlug: 'cach-mang-thang-tam',
        timelineNodeId: 'n-1',
        timelineNodeTitle: 'Mốc 1',
        timelineNodeCount: 1,
        articleSlug: 'pin-missing-cover',
        articleTitle: 'Bài thiếu ảnh ở pin',
        linkedArticles: [
          {
            id: 'a-1',
            slug: 'pin-missing-cover',
            title: 'Bài thiếu ảnh ở pin',
            coverImageUrl: '   ',
          },
          {
            id: 'a-2',
            slug: 'pin-has-cover',
            title: 'Bài có ảnh ở pin',
            coverImageUrl: 'https://cdn.example.com/pin-cover.jpg',
          },
          {
            id: 'a-3',
            slug: 'pin-only-cover',
            title: 'Bài chỉ có ở pin',
            coverImageUrl: 'https://cdn.example.com/pin-only.jpg',
          },
        ],
        displayOrder: 1,
      },
    ];

    const previewTimeline = {
      id: 'tl-preview',
      slug: 'cach-mang-thang-tam',
      title: 'CMTT',
      topic: { id: 't-1', name: 'Hà Nội', slug: 'lich-su-ha-noi', parentId: null },
      nodes: [],
      previewArticles: [
        {
          id: 'a-2',
          slug: 'pin-has-cover',
          title: 'Bài có ảnh ở pin',
          coverImageUrl: null,
          category: null,
        },
      ],
    } as unknown as PublicTimeline;

    const [pin] = resolveAtlasPins([previewTimeline], dbPins, []);
    expect(pin.linkedArticles.map((a) => a.coverImageUrl)).toEqual([
      null,
      'https://cdn.example.com/pin-cover.jpg',
      'https://cdn.example.com/pin-only.jpg',
    ]);

    const merged = mergePinAndNodeArticles(pin, [
      {
        id: 'a-1',
        slug: 'pin-missing-cover',
        title: 'Bài thiếu ảnh ở pin',
        coverImageUrl: 'https://cdn.example.com/node-cover.jpg',
        category: null,
      },
      {
        id: 'a-2',
        slug: 'pin-has-cover',
        title: 'Bài có ảnh ở pin',
        coverImageUrl: null,
        category: null,
      },
      {
        id: 'a-4',
        slug: 'node-only-cover',
        title: 'Bài chỉ có ở node',
        coverImageUrl: '  https://cdn.example.com/node-only.jpg  ',
        category: null,
      },
    ]);

    expect(merged.mode).toBe(PinArticleListMode.PIN_LINKED);
    expect(merged.hasNodeArticles).toBe(true);
    expect(merged.pinDirectItems.map((a) => [a.slug, a.coverImageUrl])).toEqual([
      ['pin-missing-cover', 'https://cdn.example.com/node-cover.jpg'],
      ['pin-has-cover', 'https://cdn.example.com/pin-cover.jpg'],
      ['pin-only-cover', 'https://cdn.example.com/pin-only.jpg'],
    ]);
    expect(merged.nodeOnlyItems.map((a) => [a.slug, a.coverImageUrl])).toEqual([
      ['node-only-cover', 'https://cdn.example.com/node-only.jpg'],
    ]);
    expect(merged.items.map((a) => [a.slug, a.coverImageUrl])).toEqual([
      ['pin-missing-cover', 'https://cdn.example.com/node-cover.jpg'],
      ['pin-has-cover', 'https://cdn.example.com/pin-cover.jpg'],
      ['pin-only-cover', 'https://cdn.example.com/pin-only.jpg'],
      ['node-only-cover', 'https://cdn.example.com/node-only.jpg'],
    ]);
  });

  it('extractShortYearLabel và shouldShowTimelineTickLabel rút gọn nhãn năm chống dính chữ trên thanh timeline', () => {
    expect(extractShortYearLabel('')).toBe('');
    expect(extractShortYearLabel('Tháng 9/1939')).toBe('1939');
    expect(extractShortYearLabel('Cuối năm 1941')).toBe('1941');
    expect(extractShortYearLabel('11/1942 – 2/1943')).toBe('1942–1943');
    expect(extractShortYearLabel('6/6/1944 (D-Day)')).toBe('1944');
    expect(extractShortYearLabel('257 TCN')).toBe('257 TCN');
    expect(extractShortYearLabel('Thế kỷ II TCN')).toBe('TK II TCN');
    expect(extractShortYearLabel('Thế kỷ VII – XV')).toBe('TK VII–XV');

    // Khi <= maxLabels thì hiện tất cả
    expect([0, 1, 2, 3, 4].every((i) => shouldShowTimelineTickLabel(i, 5, false, 6))).toBe(true);
    // Khi nhiều mốc thì luôn hiện đầu, cuối và đang chọn
    expect(shouldShowTimelineTickLabel(0, 12, false, 6)).toBe(true);
    expect(shouldShowTimelineTickLabel(11, 12, false, 6)).toBe(true);
    expect(shouldShowTimelineTickLabel(5, 12, true, 6)).toBe(true);
    expect(shouldShowTimelineTickLabel(1, 12, false, 6)).toBe(false);
    expect(shouldShowTimelineTickLabel(10, 12, false, 6)).toBe(false);
  });

  it('buildTimelineTickLabels tự đổi sang ngày/tháng khi cả chiến dịch diễn ra trong cùng 1 năm', () => {
    expect(
      buildTimelineTickLabels([
        { dateLabel: '10/3/1945' },
        { dateLabel: 'Tháng 8/1945' },
        { dateLabel: '19/8/1945' },
        { dateLabel: '2/9/1945' },
      ]),
    ).toEqual(['10/3', 'T8', '19/8', '2/9']);

    expect(
      buildTimelineTickLabels([
        { dateLabel: 'Tháng 9/1939' },
        { dateLabel: 'Cuối năm 1941' },
        { dateLabel: '11/1942 – 2/1943' },
        { dateLabel: '6/6/1944 (D-Day)' },
        { dateLabel: 'Tháng 5/1945' },
      ]),
    ).toEqual(['1939', '1941', '1942–1943', '1944', '1945']);
  });
});
