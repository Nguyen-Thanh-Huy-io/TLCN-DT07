import { Injectable } from '@nestjs/common';
import { ContentStatus, SavedMaterialKind } from '@prisma/client';
import { PrismaService } from '../../common/services/prisma.service';
import { AiSourceCatalogItem, AiSourceKind } from '../ai-source.constant';
import type {
  AiSourceCatalogSearchOpts,
  AiSourceLoaderStrategy,
} from './ai-source-loader.strategy';

@Injectable()
export class ArticleSourceStrategy implements AiSourceLoaderStrategy {
  readonly kind = AiSourceKind.ARTICLE;

  constructor(private readonly prisma: PrismaService) {}

  async searchCatalog(
    userId: string,
    opts: AiSourceCatalogSearchOpts,
  ): Promise<AiSourceCatalogItem[]> {
    const query = opts.q?.trim();
    const savedRows = this.prisma.savedMaterial?.findMany
      ? await this.prisma.savedMaterial.findMany({
          where: { userId, kind: SavedMaterialKind.ARTICLE },
          orderBy: { createdAt: 'desc' },
          take: opts.limit,
          select: { targetId: true },
        })
      : [];
    const savedIds = savedRows.map((row) => row.targetId);
    const savedSet = new Set(savedIds);

    const searchFilter = query
      ? {
          OR: [
            { title: { contains: query, mode: 'insensitive' as const } },
            { summary: { contains: query, mode: 'insensitive' as const } },
          ],
        }
      : {};

    const savedArticles =
      savedIds.length > 0 && this.prisma.article?.findMany
        ? await this.prisma.article.findMany({
            where: {
              id: { in: savedIds },
              status: ContentStatus.PUBLISHED,
              ...searchFilter,
            },
            take: opts.limit,
            select: {
              id: true,
              slug: true,
              title: true,
              summary: true,
              dateText: true,
            },
          })
        : [];

    const orderMap = new Map(savedIds.map((id, idx) => [id, idx]));
    savedArticles.sort(
      (a, b) => (orderMap.get(a.id) ?? 999) - (orderMap.get(b.id) ?? 999),
    );

    const result: AiSourceCatalogItem[] = savedArticles.map((art) => ({
      id: art.id,
      kind: AiSourceKind.ARTICLE,
      title: art.title,
      subtitle: art.summary || art.dateText || undefined,
      badge: 'Đã ghim',
      slug: art.slug,
      isSaved: true,
    }));

    if (opts.onlySaved || result.length >= opts.limit) {
      return result.slice(0, opts.limit);
    }

    const remaining = opts.limit - result.length;
    const moreArticles = this.prisma.article?.findMany
      ? await this.prisma.article.findMany({
          where: {
            status: ContentStatus.PUBLISHED,
            ...(savedIds.length > 0 ? { id: { notIn: savedIds } } : {}),
            ...searchFilter,
          },
          orderBy: { updatedAt: 'desc' },
          take: remaining,
          select: {
            id: true,
            slug: true,
            title: true,
            summary: true,
            dateText: true,
          },
        })
      : [];

    for (const art of moreArticles) {
      if (savedSet.has(art.id)) continue;
      result.push({
        id: art.id,
        kind: AiSourceKind.ARTICLE,
        title: art.title,
        subtitle: art.summary || art.dateText || undefined,
        badge: art.dateText || 'Bài viết',
        slug: art.slug,
        isSaved: false,
      });
    }

    return result.slice(0, opts.limit);
  }
}
