import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../common/services/prisma.service';
import { AiSourceCatalogItem, AiSourceKind } from '../ai-source.constant';
import type {
  AiSourceCatalogSearchOpts,
  AiSourceLoaderStrategy,
} from './ai-source-loader.strategy';

@Injectable()
export class NoteSourceStrategy implements AiSourceLoaderStrategy {
  readonly kind = AiSourceKind.NOTE;

  constructor(private readonly prisma: PrismaService) {}

  async searchCatalog(
    userId: string,
    opts: AiSourceCatalogSearchOpts,
  ): Promise<AiSourceCatalogItem[]> {
    if (!this.prisma.note?.findMany) return [];
    const query = opts.q?.trim();
    const notes = await this.prisma.note.findMany({
      where: {
        userId,
        ...(query
          ? {
              OR: [
                { title: { contains: query, mode: 'insensitive' as const } },
                {
                  highlightText: {
                    contains: query,
                    mode: 'insensitive' as const,
                  },
                },
                { content: { contains: query, mode: 'insensitive' as const } },
              ],
            }
          : {}),
      },
      orderBy: { updatedAt: 'desc' },
      take: opts.limit,
      select: {
        id: true,
        kind: true,
        title: true,
        content: true,
        highlightText: true,
      },
    });

    return notes
      .map((note): AiSourceCatalogItem | null => {
        const displayTitle = (
          note.title ||
          note.highlightText ||
          note.content
        ).trim();
        if (!displayTitle) return null;
        const rawSubtitle =
          note.content?.trim() && note.content.trim() !== displayTitle
            ? note.content.trim()
            : note.highlightText?.trim() || undefined;
        return {
          id: note.id,
          kind: AiSourceKind.NOTE,
          title: displayTitle.slice(0, 120),
          subtitle: rawSubtitle?.slice(0, 160),
          badge: note.kind,
          isSaved: true,
        };
      })
      .filter((item): item is AiSourceCatalogItem => item !== null);
  }
}
