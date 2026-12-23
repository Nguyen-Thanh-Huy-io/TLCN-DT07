import { ContentStatus } from '@prisma/client';
import { PrismaService } from '../../common/services/prisma.service';
import {
  REVISION_CONTENT_TYPES,
  REVISION_FIELDS,
  type RevisionContentType,
} from '../../content-revision/content-revision.constant';
import { PUBLIC_REVISION_MESSAGES } from '../public-revision-history.constant';

export interface PublishedRevisionTarget {
  id: string;
  title: string;
  createdBy: string | null;
  publishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  livePayload: Record<string, unknown>;
}

/**
 * Strategy Pattern: Tách riêng cách truy vấn bản ghi đã xuất bản và dựng live payload
 * cho từng loại nội dung (Article / Lesson) để mở rộng theo OCP mà không sửa Service.
 */
export interface PublicRevisionTargetStrategy {
  readonly contentType: RevisionContentType;
  notFoundMessage(slug: string): string;
  loadPublishedBySlug(
    prisma: PrismaService,
    slug: string,
  ): Promise<PublishedRevisionTarget | null>;
}

function pickRevisionFields(
  type: RevisionContentType,
  source: Record<string, unknown>,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const { key } of REVISION_FIELDS[type]) {
    if (source[key] !== undefined) out[key] = source[key];
  }
  return out;
}

export class ArticlePublicRevisionStrategy implements PublicRevisionTargetStrategy {
  readonly contentType = REVISION_CONTENT_TYPES.ARTICLE;

  notFoundMessage(slug: string): string {
    return PUBLIC_REVISION_MESSAGES.ARTICLE_NOT_FOUND(slug);
  }

  async loadPublishedBySlug(
    prisma: PrismaService,
    slug: string,
  ): Promise<PublishedRevisionTarget | null> {
    const row = await prisma.article.findFirst({
      where: { slug, status: ContentStatus.PUBLISHED },
      include: {
        articleTags: {
          select: { tagId: true },
        },
      },
    });
    if (!row) return null;

    const tagIds = (row.articleTags ?? []).map((at) => at.tagId);
    const livePayload = pickRevisionFields(this.contentType, {
      ...row,
      tagIds,
    });

    return {
      id: row.id,
      title: row.title,
      createdBy: row.createdBy,
      publishedAt: row.publishedAt,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      livePayload,
    };
  }
}

export class LessonPublicRevisionStrategy implements PublicRevisionTargetStrategy {
  readonly contentType = REVISION_CONTENT_TYPES.LESSON;

  notFoundMessage(slug: string): string {
    return PUBLIC_REVISION_MESSAGES.LESSON_NOT_FOUND(slug);
  }

  async loadPublishedBySlug(
    prisma: PrismaService,
    slug: string,
  ): Promise<PublishedRevisionTarget | null> {
    const row = await prisma.lesson.findFirst({
      where: { slug, status: ContentStatus.PUBLISHED },
    });
    if (!row) return null;

    const livePayload = pickRevisionFields(this.contentType, {
      ...row,
      content: row.content ?? [],
    });

    return {
      id: row.id,
      title: row.title,
      createdBy: row.createdBy,
      publishedAt: row.publishedAt,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      livePayload,
    };
  }
}
