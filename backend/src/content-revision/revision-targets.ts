import { Injectable, NotFoundException } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { ArticleService } from '../article/article.service';
import { LessonService } from '../lesson/lesson.service';
import { LearningPathService } from '../learning-path/learning-path.service';
import { TimelineService } from '../timeline/timeline.service';
import { TimelineMapPinService } from '../timeline/timeline-map-pin.service';
import type { TimelineMapRouteItemDto } from '../timeline/dto/timeline-map-route.dto';
import type { TimelineMapTerritoryItemDto } from '../timeline/dto/timeline-map-territory.dto';
import { TopicService } from '../topic/topic.service';
import { PrismaService } from '../common/services/prisma.service';
import {
  REVISION_FIELDS,
  REVISION_MESSAGES,
  RevisionContentType,
} from './content-revision.constant';

type Payload = Record<string, unknown>;
type Detail = Record<string, any>;

/** Cách đọc / ghi một loại nội dung có phiên bản hóa. */
export interface RevisionTarget {
  load(id: string): Promise<Detail>;
  title(detail: Detail): string;
  status(detail: Detail): string;
  /** Nội dung hiện tại → payload (chỉ các trường biên tập được, cùng dạng API cập nhật). */
  toPayload(detail: Detail): Payload;
  /** Áp dụng payload qua service cập nhật thật (giữ nguyên kiểm tra, đồng bộ danh mục, xóa cache). */
  apply(id: string, payload: Payload): Promise<unknown>;
  /** Phủ payload lên chi tiết để form CMS mở đúng bản sửa đang chờ. */
  overlay(detail: Detail, payload: Payload): Detail;
}

/** Chỉ giữ các trường biên tập được của loại nội dung (bỏ status, slug...). */
export function pickFields(type: RevisionContentType, source: Detail): Payload {
  const out: Payload = {};
  for (const { key } of REVISION_FIELDS[type]) {
    if (source[key] !== undefined) out[key] = source[key];
  }
  return out;
}

function extractNodeArticleIds(node: Detail): string[] {
  if (Array.isArray(node.articleIds)) {
    return [
      ...new Set(
        (node.articleIds as unknown[]).filter(
          (v): v is string => typeof v === 'string' && v.length > 0,
        ),
      ),
    ];
  }
  if (Array.isArray(node.articles)) {
    return [
      ...new Set(
        (node.articles as Detail[])
          .map((link) =>
            typeof link?.articleId === 'string'
              ? link.articleId
              : link?.article?.id,
          )
          .filter((v): v is string => typeof v === 'string' && v.length > 0),
      ),
    ];
  }
  return typeof node.articleId === 'string' && node.articleId.length > 0
    ? [node.articleId]
    : [];
}

function mapTimelineNodesToPayload(rawNodes: unknown): Payload[] {
  if (!Array.isArray(rawNodes)) return [];
  return rawNodes.map((raw) => {
    const n = raw as Detail;
    const articleIds = extractNodeArticleIds(n);
    const firstId =
      articleIds[0] ??
      (typeof n.articleId === 'string' && n.articleId.length > 0
        ? n.articleId
        : null);
    return {
      ...(typeof n.id === 'string' && n.id.length > 0 ? { id: n.id } : {}),
      title: n.title,
      description: n.description ?? null,
      imageUrl: n.imageUrl ?? null,
      dateText: n.dateText ?? null,
      year: n.year ?? null,
      month: n.month ?? null,
      day: n.day ?? null,
      endYear: n.endYear ?? null,
      articleId: firstId,
      articleIds,
    };
  });
}

function mapTimelinePinsToPayload(rawPins: unknown): Payload[] {
  if (!Array.isArray(rawPins)) return [];
  return rawPins.map((raw) => {
    const p = raw as Detail;
    return {
      ...(typeof p.id === 'string' && p.id.length > 0 ? { id: p.id } : {}),
      title: p.title ?? '',
      summary: p.summary ?? null,
      latitude: p.latitude,
      longitude: p.longitude,
      pinKind: p.pinKind ?? 'LANDMARK',
      timelineNodeId: p.timelineNodeId ?? null,
      articleId: p.articleId ?? null,
      isPublished: typeof p.isPublished === 'boolean' ? p.isPublished : true,
      displayOrder: typeof p.displayOrder === 'number' ? p.displayOrder : 0,
      metadata: p.metadata ?? null,
    };
  });
}

function remapRoutePinIds(
  routes: unknown[],
  idMap: Record<string, string>,
): TimelineMapRouteItemDto[] {
  return routes.map((raw) => {
    const r = raw as Detail;
    const fromPinId =
      typeof r.fromPinId === 'string'
        ? (idMap[r.fromPinId] ?? r.fromPinId)
        : '';
    const toPinId =
      typeof r.toPinId === 'string' ? (idMap[r.toPinId] ?? r.toPinId) : '';
    return {
      ...(r as unknown as TimelineMapRouteItemDto),
      fromPinId,
      toPinId,
    };
  });
}

function extractLinkArticleId(link: Detail): string | undefined {
  return typeof link?.articleId === 'string'
    ? link.articleId
    : (link?.article?.id as string | undefined);
}

function indexLiveNodes(liveList: Detail[]): {
  liveNodeById: Map<string, Detail>;
  articleRefById: Map<string, Detail>;
} {
  const liveNodeById = new Map<string, Detail>();
  const articleRefById = new Map<string, Detail>();

  for (const liveNode of liveList) {
    if (typeof liveNode?.id === 'string' && liveNode.id.length > 0) {
      liveNodeById.set(liveNode.id, liveNode);
    }
    if (!Array.isArray(liveNode?.articles)) continue;
    for (const link of liveNode.articles as Detail[]) {
      const articleId = extractLinkArticleId(link);
      if (articleId && !articleRefById.has(articleId)) {
        articleRefById.set(articleId, link);
      }
    }
  }

  return { liveNodeById, articleRefById };
}

function indexNodeArticles(liveNode: Detail | undefined): Map<string, Detail> {
  const map = new Map<string, Detail>();
  if (!Array.isArray(liveNode?.articles)) return map;
  for (const link of liveNode.articles as Detail[]) {
    const id = extractLinkArticleId(link);
    if (id) map.set(id, link);
  }
  return map;
}

function buildOverlayArticles(
  articleIds: string[],
  nodeId: string | undefined,
  matchedNodeArticles: Map<string, Detail>,
  articleRefById: Map<string, Detail>,
): Detail[] {
  const articles: Detail[] = [];
  for (let i = 0; i < articleIds.length; i += 1) {
    const articleId = articleIds[i];
    const existingRef =
      matchedNodeArticles.get(articleId) ?? articleRefById.get(articleId);
    if (existingRef) {
      articles.push({
        ...existingRef,
        nodeId: nodeId ?? existingRef.nodeId,
        articleId,
        displayOrder: i,
      });
    }
  }
  return articles;
}

function overlayTimelineNodes(
  liveNodes: unknown,
  proposedNodes: unknown,
): Detail[] {
  const liveList = Array.isArray(liveNodes) ? (liveNodes as Detail[]) : [];
  const proposedList = Array.isArray(proposedNodes)
    ? (proposedNodes as Detail[])
    : [];

  const { liveNodeById, articleRefById } = indexLiveNodes(liveList);

  return proposedList.map((pNode, index) => {
    const nodeId = typeof pNode?.id === 'string' ? pNode.id : undefined;
    const matchedLive = nodeId ? liveNodeById.get(nodeId) : undefined;
    const articleIds = extractNodeArticleIds(pNode);
    const matchedNodeArticles = indexNodeArticles(matchedLive);
    const articles = buildOverlayArticles(
      articleIds,
      nodeId,
      matchedNodeArticles,
      articleRefById,
    );

    return {
      ...(matchedLive ?? {}),
      ...pNode,
      displayOrder: index,
      articleIds,
      articles,
    };
  });
}

@Injectable()
export class RevisionTargets {
  constructor(private readonly moduleRef: ModuleRef) {}

  // Lấy service lúc chạy (strict: false) để tránh vòng phụ thuộc module: các module nội dung dùng
  // ContentWrite (guard / interceptor) còn module phiên bản lại cần service của chúng.
  private svc<T>(token: new (...args: any[]) => T): T {
    return this.moduleRef.get(token, { strict: false });
  }

  private trySvc<T>(token: new (...args: any[]) => T): T | null {
    try {
      return this.moduleRef.get(token, { strict: false }) ?? null;
    } catch {
      return null;
    }
  }

  get(type: RevisionContentType): RevisionTarget {
    const target = this.targets[type];
    if (!target)
      throw new NotFoundException(REVISION_MESSAGES.UNKNOWN_TYPE(type));
    return target;
  }

  private readonly targets: Record<RevisionContentType, RevisionTarget> = {
    LESSON: {
      load: (id) => this.svc(LessonService).findOne(id),
      title: (d) => d.title,
      status: (d) => d.status,
      toPayload: (d) =>
        pickFields('LESSON', { ...d, content: d.content ?? [] }),
      apply: (id, p) =>
        this.svc(LessonService).update(
          id,
          p as unknown as Parameters<LessonService['update']>[1],
        ),
      overlay: (d, p) => {
        const merged = { ...d, ...p };
        const content = merged.content ?? [];
        return {
          ...merged,
          // Các alias form bài học đang đọc.
          summary: merged.description || '',
          contentRichText:
            typeof content === 'string' ? content : JSON.stringify(content),
        };
      },
    },
    ARTICLE: this.simple('ARTICLE', {
      load: (id) => this.svc(ArticleService).findOne(id) as Promise<Detail>,
      title: (d) => d.title,
      apply: (id, p) =>
        this.svc(ArticleService).update(
          id,
          p as unknown as Parameters<ArticleService['update']>[1],
        ),
    }),
    TIMELINE: {
      load: async (id) => {
        const timeline = (await this.svc(TimelineService).findOne(
          id,
        )) as Detail;
        const mapSvc = this.trySvc(TimelineMapPinService);
        if (!mapSvc) return timeline;
        const [mapPins, territories, routes] = await Promise.all([
          mapSvc.listByTimeline(id),
          mapSvc.getTerritoriesByTimeline(id),
          mapSvc.getRoutesByTimeline(id),
        ]);
        return { ...timeline, mapPins, territories, routes };
      },
      title: (d) => d.title,
      status: (d) => d.status,
      toPayload: (d) =>
        pickFields('TIMELINE', {
          ...d,
          nodes: mapTimelineNodesToPayload(d.nodes),
          ...(Array.isArray(d.mapPins)
            ? { mapPins: mapTimelinePinsToPayload(d.mapPins) }
            : {}),
          ...(Array.isArray(d.territories)
            ? { territories: d.territories }
            : {}),
          ...(Array.isArray(d.routes) ? { routes: d.routes } : {}),
        }),
      apply: async (id, p) => {
        const { mapPins, territories, routes, ...timelineFields } = p;
        let result: unknown;
        if (Object.keys(timelineFields).length > 0) {
          result = await this.svc(TimelineService).update(
            id,
            timelineFields as unknown as Parameters<
              TimelineService['update']
            >[1],
          );
        }
        const mapSvc = this.trySvc(TimelineMapPinService);
        if (!mapSvc) return result;
        let pinIdMap: Record<string, string> = {};
        if (Array.isArray(mapPins)) {
          const synced = await mapSvc.replacePinsForTimeline(
            id,
            mapPins as ReadonlyArray<Record<string, unknown>>,
          );
          pinIdMap = synced.idMap;
        }
        if (Array.isArray(territories)) {
          await mapSvc.saveTerritoriesByTimeline(
            id,
            territories as TimelineMapTerritoryItemDto[],
          );
        }
        if (Array.isArray(routes)) {
          await mapSvc.saveRoutesByTimeline(
            id,
            remapRoutePinIds(routes, pinIdMap),
          );
        }
        return result;
      },
      overlay: (d, p) => {
        const merged = { ...d, ...p };
        if (Array.isArray(p.nodes)) {
          merged.nodes = overlayTimelineNodes(d.nodes, p.nodes);
        }
        return merged;
      },
    },
    TOPIC: this.simple('TOPIC', {
      load: (id) => this.svc(TopicService).findOne(id) as Promise<Detail>,
      title: (d) => d.name,
      apply: (id, p) =>
        this.svc(TopicService).update(
          id,
          p as unknown as Parameters<TopicService['update']>[1],
        ),
    }),
    LEARNING_PATH: this.simple('LEARNING_PATH', {
      load: (id) =>
        this.svc(LearningPathService).findPathById(id) as Promise<Detail>,
      title: (d) => d.title,
      apply: (id, p) =>
        this.svc(LearningPathService).updatePath(
          id,
          p as unknown as Parameters<LearningPathService['updatePath']>[1],
        ),
    }),
    CHAPTER: this.simple('CHAPTER', {
      load: async (id) => {
        const chapter = await this.svc(PrismaService).chapter.findUnique({
          where: { id },
        });
        if (!chapter) throw new NotFoundException(REVISION_MESSAGES.NOT_FOUND);
        return chapter as Detail;
      },
      title: (d) => d.title,
      apply: (id, p) =>
        this.svc(LearningPathService).updateChapter(
          id,
          p as unknown as Parameters<LearningPathService['updateChapter']>[1],
        ),
    }),
  };

  /** Nội dung có cấu trúc phẳng: payload = các trường biên tập được, phủ bản sửa = ghép đè. */
  private simple(
    type: RevisionContentType,
    parts: Pick<RevisionTarget, 'load' | 'title' | 'apply'>,
  ): RevisionTarget {
    return {
      ...parts,
      status: (d) => d.status,
      toPayload: (d) => pickFields(type, d),
      overlay: (d, p) => ({ ...d, ...p }),
    };
  }
}
