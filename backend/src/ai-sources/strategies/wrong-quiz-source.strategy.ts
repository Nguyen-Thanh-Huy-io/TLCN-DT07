import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../common/services/prisma.service';
import { AiSourceCatalogItem, AiSourceKind } from '../ai-source.constant';
import type {
  AiSourceCatalogSearchOpts,
  AiSourceLoaderStrategy,
} from './ai-source-loader.strategy';

@Injectable()
export class WrongQuizSourceStrategy implements AiSourceLoaderStrategy {
  readonly kind = AiSourceKind.WRONG_QUIZ;

  constructor(private readonly prisma: PrismaService) {}

  async searchCatalog(
    userId: string,
    opts: AiSourceCatalogSearchOpts,
  ): Promise<AiSourceCatalogItem[]> {
    if (!this.prisma.quizAttemptAnswer?.findMany) return [];
    const query = opts.q?.trim();
    const rows = await this.prisma.quizAttemptAnswer.findMany({
      where: {
        isCorrect: false,
        attempt: { userId },
        ...(query
          ? {
              OR: [
                {
                  question: {
                    prompt: { contains: query, mode: 'insensitive' as const },
                  },
                },
                {
                  attempt: {
                    quiz: {
                      title: { contains: query, mode: 'insensitive' as const },
                    },
                  },
                },
              ],
            }
          : {}),
      },
      distinct: ['questionId'],
      orderBy: { attempt: { createdAt: 'desc' } },
      take: opts.limit,
      select: {
        question: {
          select: {
            id: true,
            prompt: true,
            type: true,
          },
        },
        attempt: {
          select: {
            quiz: {
              select: {
                title: true,
              },
            },
          },
        },
      },
    });

    return rows.map((row) => ({
      id: row.question.id,
      kind: AiSourceKind.WRONG_QUIZ,
      title: row.question.prompt.trim().slice(0, 160),
      subtitle: row.attempt?.quiz?.title?.trim() || undefined,
      badge: 'Câu làm sai',
      isSaved: true,
    }));
  }
}
