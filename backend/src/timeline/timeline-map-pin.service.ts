import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { HistoricalMapPinKind, Prisma } from '@prisma/client';
import {
  isSuperAdminActor,
  type ContentActor,
} from '../common/access/content-ownership.policy';
import { PrismaService } from '../common/services/prisma.service';
import { SlugService } from '../common/services/slug.service';
import { invalidateAllPublicCaches } from '../public-content/public-ttl-cache';
import {
  CreateTimelineMapPinDto,
  extractMetadataArticleIds,
  MAP_PIN_PRECISIONS,
  type MapPinArticleSummary,
  normalizeMapPinArticleIds,
  TimelineMapPinMetadataDto,
  UpdateTimelineMapPinDto,
} from './dto/timeline-map-pin.dto';
import {
  hasValidGeoJson,
  isValidBoundaryScope,
  normalizeBoundaryIds,
  TimelineMapTerritoryItemDto,
} from './dto/timeline-map-territory.dto';
import {
  packTimelineMapData,
  TimelineMapRouteItemDto,
  unpackTimelineMapData,
} from './dto/timeline-map-route.dto';

const TIMELINE_NOT_FOUND_MESSAGE = 'Không tìm thấy dòng thời gian';

const PIN_INCLUDE = {
  article: {
    select: { id: true, title: true, slug: true },
  },
  timelineNode: {
    select: { id: true, title: true, dateText: true },
  },
} as const;

@Injectable()
export class TimelineMapPinService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly slugService: SlugService,
  ) {}

  async listByTimeline(timelineId: string) {
    await this.ensureTimelineExists(timelineId);
    const pins = await this.prisma.historicalMapPin.findMany({
      where: { timelineId },
      orderBy: [{ displayOrder: 'asc' }, { title: 'asc' }],
      include: PIN_INCLUDE,
    });
    return this.hydratePinArticles(pins);
  }

  async create(
    timelineId: string,
    dto: CreateTimelineMapPinDto,
    actor?: ContentActor,
  ) {
    const timeline = await this.ensureTimelineExists(timelineId, actor);
    const slugSource = dto.slug?.trim() || `${timeline.slug}-${dto.title}`;
    const uniqueSlug = await this.slugService.generateUnique(
      slugSource,
      async (candidate) => {
        const found = await this.prisma.historicalMapPin.findUnique({
          where: { slug: candidate },
          select: { id: true },
        });
        return Boolean(found);
      },
    );

    const displayOrder =
      typeof dto.displayOrder === 'number'
        ? dto.displayOrder
        : (await this.prisma.historicalMapPin.count({
            where: { timelineId },
          })) + 1;

    const metadata = this.sanitizeMetadata(dto.metadata);
    const hasExplicitArticleIds = Array.isArray(dto.metadata?.articleIds);
    const cleanedArticleIds = hasExplicitArticleIds
      ? normalizeMapPinArticleIds(dto.metadata?.articleIds)
      : [];
    const syncedArticleId = hasExplicitArticleIds
      ? (cleanedArticleIds[0] ?? null)
      : (dto.articleId ?? null);

    const created = await this.prisma.historicalMapPin.create({
      data: {
        slug: uniqueSlug,
        title: dto.title.trim(),
        summary: dto.summary?.trim() || null,
        latitude: dto.latitude,
        longitude: dto.longitude,
        pinKind: dto.pinKind ?? HistoricalMapPinKind.LANDMARK,
        topicId: timeline.topicId,
        timelineId: timeline.id,
        timelineNodeId: dto.timelineNodeId ?? null,
        articleId: syncedArticleId,
        isPublished: dto.isPublished ?? true,
        displayOrder,
        ...(metadata !== undefined ? { metadata } : {}),
      },
      include: PIN_INCLUDE,
    });
    invalidateAllPublicCaches();
    const [hydrated] = await this.hydratePinArticles([created]);
    return hydrated;
  }

  async update(
    timelineId: string,
    pinId: string,
    dto: UpdateTimelineMapPinDto,
    actor?: ContentActor,
  ) {
    await this.ensureTimelineExists(timelineId, actor);
    await this.ensurePinInTimeline(timelineId, pinId);

    const data: Record<string, unknown> = {};
    if (dto.title !== undefined) data.title = dto.title.trim();
    if (dto.slug !== undefined && dto.slug.trim()) {
      data.slug = await this.slugService.generateUnique(
        dto.slug.trim(),
        async (candidate) => {
          const found = await this.prisma.historicalMapPin.findUnique({
            where: { slug: candidate },
            select: { id: true },
          });
          return Boolean(found && found.id !== pinId);
        },
      );
    }
    if (dto.summary !== undefined) data.summary = dto.summary?.trim() || null;
    if (dto.latitude !== undefined) data.latitude = dto.latitude;
    if (dto.longitude !== undefined) data.longitude = dto.longitude;
    if (dto.pinKind !== undefined) data.pinKind = dto.pinKind;
    if (dto.timelineNodeId !== undefined) {
      data.timelineNodeId = dto.timelineNodeId ?? null;
    }
    const hasExplicitArticleIds = Array.isArray(dto.metadata?.articleIds);
    if (hasExplicitArticleIds) {
      const cleanedArticleIds = normalizeMapPinArticleIds(
        dto.metadata?.articleIds,
      );
      data.articleId = cleanedArticleIds[0] ?? null;
    } else if (dto.articleId !== undefined) {
      data.articleId = dto.articleId ?? null;
    }
    if (dto.isPublished !== undefined) data.isPublished = dto.isPublished;
    if (dto.displayOrder !== undefined) data.displayOrder = dto.displayOrder;
    if (dto.metadata !== undefined) {
      data.metadata = this.sanitizeMetadata(dto.metadata);
    }

    const updated = await this.prisma.historicalMapPin.update({
      where: { id: pinId },
      data,
      include: PIN_INCLUDE,
    });
    invalidateAllPublicCaches();
    const [hydrated] = await this.hydratePinArticles([updated]);
    return hydrated;
  }

  async remove(timelineId: string, pinId: string, actor?: ContentActor) {
    await this.ensureTimelineExists(timelineId, actor);
    await this.ensurePinInTimeline(timelineId, pinId);
    await this.prisma.historicalMapPin.delete({ where: { id: pinId } });
    invalidateAllPublicCaches();
    return { deleted: true, id: pinId };
  }

  async getTerritoriesByTimeline(timelineId: string) {
    const timeline = await this.prisma.timeline.findUnique({
      where: { id: timelineId },
      select: { id: true, mapTerritories: true },
    });
    if (!timeline) {
      throw new NotFoundException(TIMELINE_NOT_FOUND_MESSAGE);
    }
    return unpackTimelineMapData(timeline.mapTerritories).territories;
  }

  async saveTerritoriesByTimeline(
    timelineId: string,
    territories: TimelineMapTerritoryItemDto[],
    actor?: ContentActor,
  ) {
    const timeline = await this.prisma.timeline.findUnique({
      where: { id: timelineId },
      select: { id: true, authorId: true, mapTerritories: true },
    });
    if (!timeline) {
      throw new NotFoundException(TIMELINE_NOT_FOUND_MESSAGE);
    }
    this.assertCanManageTimeline(timeline.authorId, actor);
    const normalizedTerritories = territories.map((item) =>
      this.normalizeTerritoryItem(item),
    );
    const { routes } = unpackTimelineMapData(timeline.mapTerritories);
    const serialized = packTimelineMapData(normalizedTerritories, routes);
    await this.prisma.timeline.update({
      where: { id: timelineId },
      data: { mapTerritories: serialized },
    });
    invalidateAllPublicCaches();
    return normalizedTerritories;
  }

  private normalizeTerritoryItem(
    item: TimelineMapTerritoryItemDto,
  ): TimelineMapTerritoryItemDto {
    const scope = isValidBoundaryScope(item.boundaryScope)
      ? item.boundaryScope
      : null;
    const boundaryIds = normalizeBoundaryIds(item.boundaryIds);
    const hasCatalog = scope !== null && boundaryIds.length > 0;
    const validGeoJson = hasValidGeoJson(item.geoJson) ? item.geoJson : null;

    if (!hasCatalog && !validGeoJson) {
      throw new BadRequestException(
        `Vùng "${item.name}" cần có ranh giới danh mục hợp lệ (boundaryScope + boundaryIds) hoặc GeoJSON hợp lệ (Polygon, MultiPolygon, Feature hoặc FeatureCollection).`,
      );
    }

    if (hasCatalog && !item.geoJson) {
      return {
        ...item,
        boundaryScope: scope,
        boundaryIds,
        geoJson: null,
      };
    }

    if (validGeoJson && boundaryIds.length === 0) {
      return {
        ...item,
        boundaryScope: null,
        boundaryIds: null,
        geoJson: validGeoJson,
      };
    }

    return {
      ...item,
      boundaryScope: hasCatalog ? scope : null,
      boundaryIds: hasCatalog ? boundaryIds : null,
      geoJson: validGeoJson,
    };
  }

  async getRoutesByTimeline(timelineId: string) {
    const timeline = await this.prisma.timeline.findUnique({
      where: { id: timelineId },
      select: { id: true, mapTerritories: true },
    });
    if (!timeline) {
      throw new NotFoundException(TIMELINE_NOT_FOUND_MESSAGE);
    }
    return unpackTimelineMapData(timeline.mapTerritories).routes;
  }

  async saveRoutesByTimeline(
    timelineId: string,
    routes: TimelineMapRouteItemDto[],
    actor?: ContentActor,
  ) {
    const timeline = await this.prisma.timeline.findUnique({
      where: { id: timelineId },
      select: { id: true, authorId: true, mapTerritories: true },
    });
    if (!timeline) {
      throw new NotFoundException(TIMELINE_NOT_FOUND_MESSAGE);
    }
    this.assertCanManageTimeline(timeline.authorId, actor);
    for (const item of routes) {
      if (item.fromPinId === item.toPinId) {
        throw new BadRequestException(
          'Điểm đi và điểm đến của tuyến đường không được trùng nhau.',
        );
      }
    }
    const normalizedRoutes = routes.map((item) => ({
      id: item.id.trim(),
      fromPinId: item.fromPinId,
      toPinId: item.toPinId,
      style: item.style,
      label: item.label?.trim() || null,
      curved: typeof item.curved === 'boolean' ? item.curved : true,
      timelineNodeId: item.timelineNodeId ?? null,
    }));
    const { territories } = unpackTimelineMapData(timeline.mapTerritories);
    const serialized = packTimelineMapData(territories, normalizedRoutes);
    await this.prisma.timeline.update({
      where: { id: timelineId },
      data: { mapTerritories: serialized },
    });
    invalidateAllPublicCaches();
    return normalizedRoutes;
  }

  private sanitizeMetadata(
    metadata: TimelineMapPinMetadataDto | null | undefined,
  ): Prisma.InputJsonValue | typeof Prisma.JsonNull | undefined {
    if (metadata === undefined) return undefined;
    if (metadata === null) return Prisma.JsonNull;

    const sourceText = metadata.sourceText?.trim() || null;
    const sourceUrl = metadata.sourceUrl?.trim() || null;
    const precision =
      metadata.precision &&
      (MAP_PIN_PRECISIONS as readonly string[]).includes(metadata.precision)
        ? metadata.precision
        : null;
    const roleLabel = metadata.roleLabel?.trim() || null;
    const timeLabel = metadata.timeLabel?.trim() || null;
    const emoji = metadata.emoji?.trim() || null;
    const articleIds = normalizeMapPinArticleIds(metadata.articleIds);

    if (
      !sourceText &&
      !sourceUrl &&
      !precision &&
      !roleLabel &&
      !timeLabel &&
      !emoji &&
      articleIds.length === 0
    ) {
      return Prisma.JsonNull;
    }

    const cleaned: Record<string, string | string[]> = {};
    if (sourceText) cleaned.sourceText = sourceText;
    if (sourceUrl) cleaned.sourceUrl = sourceUrl;
    if (precision) cleaned.precision = precision;
    if (roleLabel) cleaned.roleLabel = roleLabel;
    if (timeLabel) cleaned.timeLabel = timeLabel;
    if (emoji) cleaned.emoji = emoji;
    if (articleIds.length > 0) cleaned.articleIds = articleIds;
    return cleaned as Prisma.InputJsonValue;
  }

  private async hydratePinArticles<
    T extends {
      metadata: Prisma.JsonValue | null;
      article?: MapPinArticleSummary | null;
    },
  >(pins: T[]): Promise<Array<T & { articles: MapPinArticleSummary[] }>> {
    if (pins.length === 0) {
      return [];
    }

    const idsByPin = pins.map((pin) => extractMetadataArticleIds(pin.metadata));
    const allIds = Array.from(new Set(idsByPin.flat()));

    const articleById = new Map<string, MapPinArticleSummary>();
    if (allIds.length > 0) {
      const rows = await this.prisma.article.findMany({
        where: { id: { in: allIds } },
        select: { id: true, title: true, slug: true },
      });
      for (const row of rows) {
        articleById.set(row.id, row);
      }
    }

    return pins.map((pin, index) => {
      const orderedIds = idsByPin[index];
      let articles: MapPinArticleSummary[];
      if (orderedIds.length > 0) {
        articles = orderedIds
          .map((id) => articleById.get(id))
          .filter((item): item is MapPinArticleSummary => Boolean(item));
      } else if (pin.article) {
        articles = [pin.article];
      } else {
        articles = [];
      }
      return { ...pin, articles };
    });
  }

  private assertCanManageTimeline(
    authorId: string | null,
    actor?: ContentActor,
  ): void {
    if (!actor?.role || isSuperAdminActor(actor)) {
      return;
    }
    if (!actor.userId || authorId !== actor.userId) {
      throw new ForbiddenException(
        'Bạn chỉ có thể chỉnh sửa hoặc xóa bản đồ của dòng thời gian do chính mình tạo.',
      );
    }
  }

  private async ensureTimelineExists(timelineId: string, actor?: ContentActor) {
    const timeline = await this.prisma.timeline.findUnique({
      where: { id: timelineId },
      select: { id: true, slug: true, topicId: true, authorId: true },
    });
    if (!timeline) {
      throw new NotFoundException(TIMELINE_NOT_FOUND_MESSAGE);
    }
    if (actor) {
      this.assertCanManageTimeline(timeline.authorId, actor);
    }
    return timeline;
  }

  private async ensurePinInTimeline(timelineId: string, pinId: string) {
    const pin = await this.prisma.historicalMapPin.findUnique({
      where: { id: pinId },
      select: { id: true, timelineId: true },
    });
    if (!pin || pin.timelineId !== timelineId) {
      throw new NotFoundException(
        'Không tìm thấy ghim bản đồ thuộc dòng thời gian này',
      );
    }
    return pin;
  }
}
