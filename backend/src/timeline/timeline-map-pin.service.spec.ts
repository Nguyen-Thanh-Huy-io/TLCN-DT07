import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { HistoricalMapPinKind, Prisma, UserRole } from '@prisma/client';
import { TimelineMapPinService } from './timeline-map-pin.service';
import type { PrismaService } from '../common/services/prisma.service';
import type { SlugService } from '../common/services/slug.service';

describe('TimelineMapPinService', () => {
  const buildMocks = () => {
    const timelineFindUnique = jest.fn().mockResolvedValue({
      id: 'tl-1',
      slug: 'phong-trao-tay-son',
      topicId: 'topic-1',
    });
    const pinFindMany = jest.fn().mockResolvedValue([
      {
        id: 'pin-1',
        title: 'Ấp Tây Sơn',
        timelineId: 'tl-1',
        displayOrder: 1,
      },
    ]);
    const pinFindUnique = jest.fn().mockResolvedValue(null);
    const pinCount = jest.fn().mockResolvedValue(2);
    const pinCreate = jest.fn().mockImplementation(async ({ data }) => ({
      id: 'pin-new',
      ...data,
    }));
    const pinUpdate = jest.fn().mockImplementation(async ({ where, data }) => ({
      id: where.id,
      ...data,
    }));
    const pinDelete = jest.fn().mockResolvedValue({ id: 'pin-1' });
    const articleFindMany = jest.fn().mockResolvedValue([]);

    const timelineUpdate = jest.fn().mockResolvedValue({ id: 'tl-1' });
    const prisma = {
      timeline: { findUnique: timelineFindUnique, update: timelineUpdate },
      article: { findMany: articleFindMany },
      historicalMapPin: {
        findMany: pinFindMany,
        findUnique: pinFindUnique,
        count: pinCount,
        create: pinCreate,
        update: pinUpdate,
        delete: pinDelete,
      },
    } as unknown as PrismaService;

    const slugService = {
      generateUnique: jest
        .fn()
        .mockResolvedValue('phong-trao-tay-son-quy-nhon'),
    } as unknown as SlugService;

    return {
      service: new TimelineMapPinService(prisma, slugService),
      timelineFindUnique,
      timelineUpdate,
      articleFindMany,
      pinFindMany,
      pinFindUnique,
      pinCount,
      pinCreate,
      pinUpdate,
      pinDelete,
      slugService,
    };
  };

  it('listByTimeline trả danh sách ghim sắp theo displayOrder kèm status bài viết', async () => {
    const { service, pinFindMany, articleFindMany } = buildMocks();
    pinFindMany.mockResolvedValueOnce([
      {
        id: 'pin-1',
        title: 'Ấp Tây Sơn',
        timelineId: 'tl-1',
        displayOrder: 1,
        metadata: { articleIds: ['art-1'] },
      },
    ]);
    articleFindMany.mockResolvedValueOnce([
      {
        id: 'art-1',
        title: 'Khởi nghĩa Tây Sơn',
        slug: 'khoi-nghia-tay-son',
        status: 'ARCHIVED',
      },
    ]);
    const rows = await service.listByTimeline('tl-1');
    expect(rows).toHaveLength(1);
    expect(pinFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { timelineId: 'tl-1' },
        orderBy: [{ displayOrder: 'asc' }, { title: 'asc' }],
        include: expect.objectContaining({
          article: {
            select: { id: true, title: true, slug: true, status: true },
          },
        }),
      }),
    );
    expect(articleFindMany).toHaveBeenCalledWith({
      where: { id: { in: ['art-1'] } },
      select: { id: true, title: true, slug: true, status: true },
    });
    expect(rows[0].articles).toEqual([
      {
        id: 'art-1',
        title: 'Khởi nghĩa Tây Sơn',
        slug: 'khoi-nghia-tay-son',
        status: 'ARCHIVED',
      },
    ]);
  });

  it('kiểm tra quyền đọc cho listByTimeline, getTerritoriesByTimeline và getRoutesByTimeline', async () => {
    const { service, timelineFindUnique } = buildMocks();
    const otherMod = { userId: 'mod-2', role: UserRole.MODERATOR };
    const admin = { userId: 'admin-1', role: UserRole.ADMIN };
    const owner = { userId: 'mod-1', role: UserRole.MODERATOR };

    timelineFindUnique.mockResolvedValue({
      id: 'tl-draft',
      slug: 'tl-draft',
      topicId: 'topic-1',
      status: 'DRAFT',
      authorId: 'mod-1',
      mapTerritories: null,
    });

    await expect(service.listByTimeline('tl-draft', otherMod)).rejects.toThrow(
      ForbiddenException,
    );
    await expect(
      service.getTerritoriesByTimeline('tl-draft', otherMod),
    ).rejects.toThrow(ForbiddenException);
    await expect(
      service.getRoutesByTimeline('tl-draft', otherMod),
    ).rejects.toThrow(ForbiddenException);
    await expect(service.listByTimeline('tl-draft', admin)).rejects.toThrow(
      ForbiddenException,
    );
    await expect(
      service.listByTimeline('tl-draft', owner),
    ).resolves.toHaveLength(1);

    timelineFindUnique.mockResolvedValueOnce({
      id: 'tl-pub',
      slug: 'tl-pub',
      topicId: 'topic-1',
      status: 'PUBLISHED',
      authorId: 'mod-1',
      mapTerritories: null,
    });
    await expect(
      service.listByTimeline('tl-pub', otherMod),
    ).resolves.toHaveLength(1);
  });

  it('create tự gắn topicId của Timeline, timelineNodeId và tự sinh slug duy nhất', async () => {
    const { service, pinCreate, slugService } = buildMocks();
    const created = await service.create('tl-1', {
      title: 'Quy Nhơn',
      latitude: 13.78,
      longitude: 109.22,
      pinKind: HistoricalMapPinKind.BATTLE,
      timelineNodeId: 'node-1',
    });

    expect(slugService.generateUnique).toHaveBeenCalled();
    expect(pinCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          slug: 'phong-trao-tay-son-quy-nhon',
          title: 'Quy Nhơn',
          topicId: 'topic-1',
          timelineId: 'tl-1',
          timelineNodeId: 'node-1',
          pinKind: HistoricalMapPinKind.BATTLE,
          displayOrder: 3,
          isPublished: true,
        }),
      }),
    );
    expect(created.timelineId).toBe('tl-1');
    expect(created.timelineNodeId).toBe('node-1');
  });

  it('create chuẩn hóa và lưu metadata khi được truyền', async () => {
    const { service, pinCreate } = buildMocks();
    const sampleUrl = ['https:', '', 'example.org', 'ba-dinh'].join('/');
    await service.create('tl-1', {
      title: 'Quảng trường Ba Đình',
      latitude: 21.0369,
      longitude: 105.8347,
      metadata: {
        sourceText: '  Văn kiện Đảng toàn tập  ',
        sourceUrl: `  ${sampleUrl}  `,
        precision: 'EXACT',
        roleLabel: ' Nơi đọc Tuyên ngôn ',
        timeLabel: ' 02/09/1945 ',
      },
    });

    expect(pinCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          metadata: {
            sourceText: 'Văn kiện Đảng toàn tập',
            sourceUrl: sampleUrl,
            precision: 'EXACT',
            roleLabel: 'Nơi đọc Tuyên ngôn',
            timeLabel: '02/09/1945',
          },
        }),
      }),
    );
  });

  it('create giữ lại metadata khi chỉ có roleLabel hoặc timeLabel', async () => {
    const { service, pinCreate } = buildMocks();

    await service.create('tl-1', {
      title: 'Tân Trào',
      latitude: 21.72,
      longitude: 105.45,
      metadata: {
        roleLabel: '  Thủ đô Khu giải phóng  ',
      },
    });
    expect(pinCreate).toHaveBeenLastCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          metadata: {
            roleLabel: 'Thủ đô Khu giải phóng',
          },
        }),
      }),
    );

    await service.create('tl-1', {
      title: 'Đình Tân Trào',
      latitude: 21.73,
      longitude: 105.46,
      metadata: {
        roleLabel: '   ',
        timeLabel: '  16–17/08/1945  ',
      },
    });
    expect(pinCreate).toHaveBeenLastCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          metadata: {
            timeLabel: '16–17/08/1945',
          },
        }),
      }),
    );
  });

  it('update lưu Prisma.JsonNull khi metadata là null hoặc toàn khoảng trắng', async () => {
    const { service, pinFindUnique, pinUpdate } = buildMocks();
    pinFindUnique.mockResolvedValue({ id: 'pin-1', timelineId: 'tl-1' });

    await service.update('tl-1', 'pin-1', { metadata: null });
    expect(pinUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'pin-1' },
        data: expect.objectContaining({ metadata: Prisma.JsonNull }),
      }),
    );

    await service.update('tl-1', 'pin-1', {
      metadata: {
        sourceText: '   ',
        roleLabel: '   ',
        timeLabel: '',
      },
    });
    expect(pinUpdate).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: { id: 'pin-1' },
        data: expect.objectContaining({ metadata: Prisma.JsonNull }),
      }),
    );
  });

  it('update chặn sửa ghim không thuộc timelineId được truyền', async () => {
    const { service, pinFindUnique } = buildMocks();
    pinFindUnique.mockResolvedValue({ id: 'pin-x', timelineId: 'other-tl' });

    await expect(
      service.update('tl-1', 'pin-x', { title: 'Đổi tên' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('create làm sạch, khử trùng, giới hạn 5 articleIds và đồng bộ articleId là bài đầu tiên', async () => {
    const { service, pinCreate, articleFindMany } = buildMocks();
    articleFindMany.mockResolvedValue([
      { id: 'a-2', title: 'Bài 2', slug: 'bai-2' },
      { id: 'a-1', title: 'Bài 1', slug: 'bai-1' },
    ]);

    const created = await service.create('tl-1', {
      title: 'Ba Đình',
      latitude: 21.0369,
      longitude: 105.8347,
      articleId: 'legacy-should-be-overridden',
      metadata: {
        articleIds: ['  a-1 ', '', 'a-2', 'a-1', 'a-3', 'a-4', 'a-5', 'a-6'],
      },
    });

    expect(pinCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          articleId: 'a-1',
          metadata: {
            articleIds: ['a-1', 'a-2', 'a-3', 'a-4', 'a-5'],
          },
        }),
      }),
    );
    expect(articleFindMany).toHaveBeenCalledTimes(1);
    expect(articleFindMany).toHaveBeenCalledWith({
      where: { id: { in: ['a-1', 'a-2', 'a-3', 'a-4', 'a-5'] } },
      select: { id: true, title: true, slug: true, status: true },
    });
    expect(created.articles).toEqual([
      { id: 'a-1', title: 'Bài 1', slug: 'bai-1' },
      { id: 'a-2', title: 'Bài 2', slug: 'bai-2' },
    ]);
  });

  it('create đặt articleId = null khi metadata.articleIds truyền rỗng [] và giữ dto.articleId khi không truyền articleIds', async () => {
    const { service, pinCreate, articleFindMany } = buildMocks();

    await service.create('tl-1', {
      title: 'Ghim xóa bài',
      latitude: 21.0,
      longitude: 105.8,
      articleId: 'legacy-id',
      metadata: { articleIds: [] },
    });
    expect(pinCreate).toHaveBeenLastCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          articleId: null,
          metadata: Prisma.JsonNull,
        }),
      }),
    );

    await service.create('tl-1', {
      title: 'Ghim legacy',
      latitude: 21.0,
      longitude: 105.8,
      articleId: 'legacy-id',
    });
    expect(pinCreate).toHaveBeenLastCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          articleId: 'legacy-id',
        }),
      }),
    );
    expect(articleFindMany).not.toHaveBeenCalled();
  });

  it('update đồng bộ articleId theo metadata.articleIds, xóa về null khi [] và không chạm articleId khi sửa trường khác', async () => {
    const { service, pinFindUnique, pinUpdate, articleFindMany } = buildMocks();
    pinFindUnique.mockResolvedValue({ id: 'pin-1', timelineId: 'tl-1' });
    articleFindMany.mockResolvedValue([
      { id: 'a-9', title: 'Bài 9', slug: 'bai-9' },
      { id: 'a-8', title: 'Bài 8', slug: 'bai-8' },
    ]);

    const updated = await service.update('tl-1', 'pin-1', {
      metadata: { articleIds: ['a-9', 'a-8', 'a-9'] },
    });
    expect(pinUpdate).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: { id: 'pin-1' },
        data: {
          articleId: 'a-9',
          metadata: { articleIds: ['a-9', 'a-8'] },
        },
      }),
    );
    expect(updated.articles).toEqual([
      { id: 'a-9', title: 'Bài 9', slug: 'bai-9' },
      { id: 'a-8', title: 'Bài 8', slug: 'bai-8' },
    ]);

    await service.update('tl-1', 'pin-1', {
      metadata: { articleIds: [] },
    });
    expect(pinUpdate).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: { id: 'pin-1' },
        data: {
          articleId: null,
          metadata: Prisma.JsonNull,
        },
      }),
    );

    await service.update('tl-1', 'pin-1', { title: 'Tên mới' });
    const lastUpdateArg = pinUpdate.mock.calls.at(-1)?.[0];
    expect(lastUpdateArg.data).toEqual({ title: 'Tên mới' });
    expect('articleId' in lastUpdateArg.data).toBe(false);
    expect('dateText' in lastUpdateArg.data).toBe(false);
  });

  it('listByTimeline hydrate articles bằng 1 query batch đúng thứ tự và fallback [pin.article] cho dữ liệu cũ', async () => {
    const { service, pinFindMany, articleFindMany } = buildMocks();
    pinFindMany.mockResolvedValue([
      {
        id: 'pin-multi',
        title: 'Ghim nhiều bài',
        timelineId: 'tl-1',
        displayOrder: 1,
        metadata: { articleIds: ['a-2', 'a-1', 'a-missing'] },
        article: { id: 'a-2', title: 'Bài 2', slug: 'bai-2' },
      },
      {
        id: 'pin-second',
        title: 'Ghim trùng ID',
        timelineId: 'tl-1',
        displayOrder: 2,
        metadata: { articleIds: ['a-1'] },
        article: null,
      },
      {
        id: 'pin-legacy',
        title: 'Ghim cũ',
        timelineId: 'tl-1',
        displayOrder: 3,
        metadata: null,
        article: { id: 'a-legacy', title: 'Bài cũ', slug: 'bai-cu' },
      },
      {
        id: 'pin-none',
        title: 'Ghim trống',
        timelineId: 'tl-1',
        displayOrder: 4,
        metadata: null,
        article: null,
      },
    ]);
    articleFindMany.mockResolvedValue([
      { id: 'a-1', title: 'Bài 1', slug: 'bai-1' },
      { id: 'a-2', title: 'Bài 2', slug: 'bai-2' },
    ]);

    const rows = await service.listByTimeline('tl-1');
    expect(articleFindMany).toHaveBeenCalledTimes(1);
    expect(articleFindMany).toHaveBeenCalledWith({
      where: { id: { in: ['a-2', 'a-1', 'a-missing'] } },
      select: { id: true, title: true, slug: true, status: true },
    });
    expect(rows[0].articles).toEqual([
      { id: 'a-2', title: 'Bài 2', slug: 'bai-2' },
      { id: 'a-1', title: 'Bài 1', slug: 'bai-1' },
    ]);
    expect(rows[1].articles).toEqual([
      { id: 'a-1', title: 'Bài 1', slug: 'bai-1' },
    ]);
    expect(rows[2].articles).toEqual([
      { id: 'a-legacy', title: 'Bài cũ', slug: 'bai-cu' },
    ]);
    expect(rows[3].articles).toEqual([]);
  });

  it('remove xoá ghim hợp lệ thuộc timelineId', async () => {
    const { service, pinFindUnique, pinDelete } = buildMocks();
    pinFindUnique.mockResolvedValue({ id: 'pin-1', timelineId: 'tl-1' });

    const res = await service.remove('tl-1', 'pin-1');
    expect(pinDelete).toHaveBeenCalledWith({ where: { id: 'pin-1' } });
    expect(res).toEqual({ deleted: true, id: 'pin-1' });
  });

  it('getTerritoriesByTimeline trả [] khi mapTerritories null và hỗ trợ cả legacy array lẫn object { territories, routes }', async () => {
    const { service, timelineFindUnique } = buildMocks();
    timelineFindUnique.mockResolvedValueOnce({
      id: 'tl-1',
      mapTerritories: null,
    });
    expect(await service.getTerritoriesByTimeline('tl-1')).toEqual([]);

    const legacy = [{ id: 'terr-legacy', name: 'Vùng cũ' }];
    timelineFindUnique.mockResolvedValueOnce({
      id: 'tl-1',
      mapTerritories: legacy,
    });
    expect(await service.getTerritoriesByTimeline('tl-1')).toEqual(legacy);

    const packed = {
      territories: [{ id: 'terr-new', name: 'Vùng mới' }],
      routes: [{ id: 'r-1', fromPinId: 'p1', toPinId: 'p2', style: 'ADVANCE' }],
    };
    timelineFindUnique.mockResolvedValueOnce({
      id: 'tl-1',
      mapTerritories: packed,
    });
    expect(await service.getTerritoriesByTimeline('tl-1')).toEqual(
      packed.territories,
    );
  });

  it('saveTerritoriesByTimeline bảo toàn routes hiện có, lưu GeoJSON hợp lệ và chặn geoJson.type sai', async () => {
    const { service, timelineFindUnique, timelineUpdate } = buildMocks();
    const existingRoutes = [
      { id: 'r-keep', fromPinId: 'pin-1', toPinId: 'pin-2', style: 'SEQUENCE' },
    ];
    timelineFindUnique.mockResolvedValue({
      id: 'tl-1',
      mapTerritories: { territories: [], routes: existingRoutes },
    });

    const valid = [
      {
        id: 'terr-1',
        name: 'Lĩnh Nam',
        strokeColor: '#2B1B17',
        fillColor: '#E89B73',
        geoJson: {
          type: 'Polygon',
          coordinates: [
            [
              [105, 21],
              [106, 21],
              [106, 20],
              [105, 21],
            ],
          ],
        },
      },
    ];
    const expectedNormalized = [
      {
        ...valid[0],
        boundaryScope: null,
        boundaryIds: null,
      },
    ];
    const saved = await service.saveTerritoriesByTimeline('tl-1', valid);
    expect(saved).toEqual(expectedNormalized);
    expect(timelineUpdate).toHaveBeenCalledWith({
      where: { id: 'tl-1' },
      data: {
        mapTerritories: {
          territories: expectedNormalized,
          routes: existingRoutes,
        },
      },
    });

    await expect(
      service.saveTerritoriesByTimeline('tl-1', [
        {
          id: 'terr-bad',
          name: 'Vùng lỗi',
          strokeColor: '#000',
          fillColor: '#fff',
          geoJson: { type: 'Point', coordinates: [105, 21] },
        },
      ]),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('saveTerritoriesByTimeline hỗ trợ lưu vùng boundaryScope + boundaryIds với geoJson: null và từ chối vùng thiếu cả hai', async () => {
    const { service, timelineFindUnique, timelineUpdate } = buildMocks();
    const existingRoutes = [
      { id: 'r-1', fromPinId: 'pin-1', toPinId: 'pin-2', style: 'ADVANCE' },
    ];
    timelineFindUnique.mockResolvedValue({
      id: 'tl-1',
      mapTerritories: { territories: [], routes: existingRoutes },
    });

    const catalogTerritories = [
      {
        id: 'terr-catalog',
        name: 'Bắc Bộ 1945',
        strokeColor: '#8B1E24',
        fillColor: '#E89B73',
        boundaryScope: 'VIETNAM' as const,
        boundaryIds: ['  vn-hn  ', '', 'vn-cb', 'vn-hn'],
      },
    ];
    const expectedCatalog = [
      {
        ...catalogTerritories[0],
        boundaryIds: ['vn-hn', 'vn-cb'],
        geoJson: null,
      },
    ];

    const saved = await service.saveTerritoriesByTimeline(
      'tl-1',
      catalogTerritories,
    );
    expect(saved).toEqual(expectedCatalog);
    expect(timelineUpdate).toHaveBeenCalledWith({
      where: { id: 'tl-1' },
      data: {
        mapTerritories: {
          territories: expectedCatalog,
          routes: existingRoutes,
        },
      },
    });

    await expect(
      service.saveTerritoriesByTimeline('tl-1', [
        {
          id: 'terr-empty',
          name: 'Vùng trống',
          strokeColor: '#000',
          fillColor: '#fff',
          boundaryScope: 'VIETNAM',
          boundaryIds: ['   ', ''],
          geoJson: null,
        },
      ]),
    ).rejects.toBeInstanceOf(BadRequestException);

    await expect(
      service.saveTerritoriesByTimeline('tl-1', [
        {
          id: 'terr-no-scope',
          name: 'Thiếu scope',
          strokeColor: '#000',
          fillColor: '#fff',
          boundaryIds: ['vn-hn'],
          geoJson: null,
        },
      ]),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('getRoutesByTimeline trả [] cho legacy array và trả danh sách routes cho format mới', async () => {
    const { service, timelineFindUnique } = buildMocks();
    timelineFindUnique.mockResolvedValueOnce({
      id: 'tl-1',
      mapTerritories: [{ id: 'terr-legacy' }],
    });
    expect(await service.getRoutesByTimeline('tl-1')).toEqual([]);

    const routes = [
      { id: 'r-1', fromPinId: 'pin-1', toPinId: 'pin-2', style: 'ADVANCE' },
    ];
    timelineFindUnique.mockResolvedValueOnce({
      id: 'tl-1',
      mapTerritories: { territories: [], routes },
    });
    expect(await service.getRoutesByTimeline('tl-1')).toEqual(routes);
  });

  it('saveRoutesByTimeline bảo toàn territories (kể cả legacy array) và chặn fromPinId === toPinId', async () => {
    const { service, timelineFindUnique, timelineUpdate } = buildMocks();
    const legacyTerritories = [{ id: 'terr-1', name: 'Việt Bắc' }];
    timelineFindUnique.mockResolvedValue({
      id: 'tl-1',
      mapTerritories: legacyTerritories,
    });

    const saved = await service.saveRoutesByTimeline('tl-1', [
      {
        id: ' route-1 ',
        fromPinId: 'pin-1',
        toPinId: 'pin-2',
        style: 'ADVANCE',
        label: '  Tiến quân  ',
        curved: false,
        timelineNodeId: 'node-1',
      },
    ]);

    expect(saved).toEqual([
      {
        id: 'route-1',
        fromPinId: 'pin-1',
        toPinId: 'pin-2',
        style: 'ADVANCE',
        label: 'Tiến quân',
        curved: false,
        timelineNodeId: 'node-1',
      },
    ]);
    expect(timelineUpdate).toHaveBeenCalledWith({
      where: { id: 'tl-1' },
      data: {
        mapTerritories: {
          territories: legacyTerritories,
          routes: saved,
        },
      },
    });

    await expect(
      service.saveRoutesByTimeline('tl-1', [
        {
          id: 'route-self',
          fromPinId: 'pin-1',
          toPinId: 'pin-1',
          style: 'SEQUENCE',
        },
      ]),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('cho phép MODERATOR chính chủ sửa pins/territories/routes và chặn người không phải chủ sở hữu', async () => {
    const { service, timelineFindUnique } = buildMocks();
    const ownerMod = { userId: 'mod-1', role: UserRole.MODERATOR };
    const otherMod = { userId: 'mod-2', role: UserRole.MODERATOR };
    const otherAdmin = { userId: 'admin-1', role: UserRole.ADMIN };

    timelineFindUnique.mockResolvedValue({
      id: 'tl-1',
      slug: 'tl-mod',
      topicId: 'topic-1',
      authorId: 'mod-1',
      mapTerritories: null,
    });

    await expect(
      service.create(
        'tl-1',
        { title: 'Ghim chính chủ', latitude: 21.0, longitude: 105.8 },
        ownerMod,
      ),
    ).resolves.toBeDefined();

    await expect(
      service.create(
        'tl-1',
        { title: 'Ghim sửa ké', latitude: 21.0, longitude: 105.8 },
        otherMod,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);

    await expect(
      service.saveTerritoriesByTimeline('tl-1', [], otherAdmin),
    ).rejects.toBeInstanceOf(ForbiddenException);

    await expect(
      service.saveRoutesByTimeline('tl-1', [], otherMod),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('replacePinsForTimeline xóa ghim bỏ đi, cập nhật ghim giữ lại, tạo mới ghim draft và trả về idMap', async () => {
    const deleteMany = jest.fn().mockResolvedValue({ count: 1 });
    const update = jest.fn().mockResolvedValue({ id: 'pin-keep' });
    const create = jest.fn().mockResolvedValue({ id: 'pin-created-uuid' });
    const findMany = jest
      .fn()
      .mockResolvedValueOnce([
        { id: 'pin-keep', slug: 'tl-1-keep' },
        { id: 'pin-remove', slug: 'tl-1-remove' },
      ])
      .mockResolvedValueOnce([
        {
          id: 'pin-keep',
          title: 'Giữ lại (sửa)',
          timelineId: 'tl-1',
          displayOrder: 1,
          metadata: null,
          article: null,
        },
        {
          id: 'pin-created-uuid',
          title: 'Mới',
          timelineId: 'tl-1',
          displayOrder: 2,
          metadata: null,
          article: null,
        },
      ]);

    const tx = {
      historicalMapPin: { deleteMany, update, create },
    };
    const prisma = {
      timeline: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'tl-1',
          slug: 'tl-1',
          topicId: 'topic-1',
          status: 'PUBLISHED',
          authorId: 'mod-1',
        }),
      },
      article: { findMany: jest.fn().mockResolvedValue([]) },
      historicalMapPin: {
        findMany,
        findUnique: jest.fn().mockResolvedValue(null),
      },
      $transaction: jest.fn(async (cb: (client: typeof tx) => unknown) =>
        cb(tx),
      ),
    } as unknown as PrismaService;
    const slugService = {
      generateUnique: jest.fn().mockResolvedValue('tl-1-moi'),
    } as unknown as SlugService;
    const service = new TimelineMapPinService(prisma, slugService);

    const res = await service.replacePinsForTimeline('tl-1', [
      {
        id: 'pin-keep',
        title: 'Giữ lại (sửa)',
        latitude: 21.0,
        longitude: 105.8,
        pinKind: HistoricalMapPinKind.CAPITAL,
        displayOrder: 1,
      },
      {
        id: 'draft-pin-1',
        title: 'Mới',
        latitude: 16.4,
        longitude: 107.6,
        pinKind: HistoricalMapPinKind.BATTLE,
        displayOrder: 2,
      },
    ]);

    expect(deleteMany).toHaveBeenCalledWith({
      where: { timelineId: 'tl-1', id: { in: ['pin-remove'] } },
    });
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'pin-keep' },
        data: expect.objectContaining({
          title: 'Giữ lại (sửa)',
          pinKind: HistoricalMapPinKind.CAPITAL,
        }),
      }),
    );
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          title: 'Mới',
          slug: 'tl-1-moi',
          topicId: 'topic-1',
          timelineId: 'tl-1',
        }),
        select: { id: true },
      }),
    );
    expect(res.idMap).toEqual({
      'pin-keep': 'pin-keep',
      'draft-pin-1': 'pin-created-uuid',
    });
    expect(res.pins).toHaveLength(2);
  });
});
