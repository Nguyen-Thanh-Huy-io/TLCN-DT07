import { Injectable } from '@nestjs/common';
import { ContentStatus, SavedMaterialKind } from '@prisma/client';
import { PrismaService } from '../../common/services/prisma.service';
import { AiSourceCatalogItem, AiSourceKind } from '../ai-source.constant';
import type {
  AiSourceCatalogSearchOpts,
  AiSourceLoaderStrategy,
} from './ai-source-loader.strategy';

@Injectable()
export class LessonSourceStrategy implements AiSourceLoaderStrategy {
  readonly kind = AiSourceKind.LESSON;

  constructor(private readonly prisma: PrismaService) {}

  async searchCatalog(
    userId: string,
    opts: AiSourceCatalogSearchOpts,
  ): Promise<AiSourceCatalogItem[]> {
    const query = opts.q?.trim();
    const [savedRows, progressRows] = await Promise.all([
      this.prisma.savedMaterial?.findMany
        ? this.prisma.savedMaterial.findMany({
            where: { userId, kind: SavedMaterialKind.LESSON },
            orderBy: { createdAt: 'desc' },
            take: opts.limit,
            select: { targetId: true },
          })
        : Promise.resolve([]),
      this.prisma.lessonProgress?.findMany
        ? this.prisma.lessonProgress.findMany({
            where: { userId },
            orderBy: { completedAt: 'desc' },
            take: opts.limit,
            select: { lessonId: true },
          })
        : Promise.resolve([]),
    ]);

    const savedSet = new Set(savedRows.map((row) => row.targetId));
    const completedSet = new Set(progressRows.map((row) => row.lessonId));
    const personalIds = Array.from(
      new Set([...savedRows.map((r) => r.targetId), ...completedSet]),
    );

    const searchFilter = query
      ? {
          OR: [
            { title: { contains: query, mode: 'insensitive' as const } },
            { description: { contains: query, mode: 'insensitive' as const } },
          ],
        }
      : {};

    const personalLessons =
      personalIds.length > 0 && this.prisma.lesson?.findMany
        ? await this.prisma.lesson.findMany({
            where: {
              id: { in: personalIds },
              status: ContentStatus.PUBLISHED,
              ...searchFilter,
            },
            take: opts.limit,
            select: {
              id: true,
              slug: true,
              title: true,
              description: true,
              topic: { select: { name: true } },
            },
          })
        : [];

    const result: AiSourceCatalogItem[] = personalLessons.map((lesson) => {
      const isSaved = savedSet.has(lesson.id);
      const isCompleted = completedSet.has(lesson.id);
      return {
        id: lesson.id,
        kind: AiSourceKind.LESSON,
        title: lesson.title,
        subtitle: lesson.description || lesson.topic?.name || undefined,
        badge: isSaved ? 'Đã ghim' : isCompleted ? 'Đã học' : 'Đang học',
        slug: lesson.slug,
        isSaved,
      };
    });

    if (opts.onlySaved || result.length >= opts.limit) {
      return result.slice(0, opts.limit);
    }

    const remaining = opts.limit - result.length;
    const moreLessons = this.prisma.lesson?.findMany
      ? await this.prisma.lesson.findMany({
          where: {
            status: ContentStatus.PUBLISHED,
            ...(personalIds.length > 0 ? { id: { notIn: personalIds } } : {}),
            ...searchFilter,
          },
          orderBy: { updatedAt: 'desc' },
          take: remaining,
          select: {
            id: true,
            slug: true,
            title: true,
            description: true,
            topic: { select: { name: true } },
          },
        })
      : [];

    for (const lesson of moreLessons) {
      result.push({
        id: lesson.id,
        kind: AiSourceKind.LESSON,
        title: lesson.title,
        subtitle: lesson.description || lesson.topic?.name || undefined,
        badge: lesson.topic?.name || 'Bài học',
        slug: lesson.slug,
        isSaved: false,
      });
    }

    return result.slice(0, opts.limit);
  }
}
