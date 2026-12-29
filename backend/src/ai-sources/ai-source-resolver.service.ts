import { Injectable, Logger } from '@nestjs/common';
import { ContentStatus } from '@prisma/client';
import { PrismaService } from '../common/services/prisma.service';
import {
  AI_SOURCE_LIMITS,
  type AiSourceCitation,
  AiSourceKind,
  type ResolveAiSourcesInput,
  type ResolvedAiSources,
  type ResolvedSourceArticle,
  type ResolvedSourceLesson,
  type ResolvedSourceNote,
  type ResolvedSourceWrongQuiz,
} from './ai-source.constant';

function dedupeIds(ids?: string[], max?: number): string[] {
  if (!Array.isArray(ids) || ids.length === 0) return [];
  const unique = Array.from(
    new Set(ids.map((id) => id.trim()).filter(Boolean)),
  );
  return max ? unique.slice(0, max) : unique;
}

@Injectable()
export class AiSourceResolverService {
  private readonly logger = new Logger(AiSourceResolverService.name);

  constructor(private readonly prisma: PrismaService) {}

  async resolveForUser(
    userId: string,
    input: ResolveAiSourcesInput,
  ): Promise<ResolvedAiSources> {
    const articleIds = dedupeIds(
      input.articleIds,
      AI_SOURCE_LIMITS.MAX_ARTICLES,
    );
    const lessonIds = dedupeIds(input.lessonIds, AI_SOURCE_LIMITS.MAX_LESSONS);
    const noteIds = dedupeIds(input.noteIds, AI_SOURCE_LIMITS.MAX_NOTES);
    const wrongQuestionIds = dedupeIds(
      input.wrongQuestionIds,
      AI_SOURCE_LIMITS.MAX_WRONG_QUIZZES,
    );

    const hasExplicitSources =
      articleIds.length > 0 ||
      lessonIds.length > 0 ||
      noteIds.length > 0 ||
      wrongQuestionIds.length > 0;

    const strictSourceMode =
      hasExplicitSources && input.useRagExpansion === false;

    const [articles, lessons, notes, wrongQuestions] = await Promise.all([
      this.fetchArticles(articleIds),
      this.fetchLessons(lessonIds),
      this.fetchNotes(
        userId,
        noteIds,
        input.noteIds === undefined && Boolean(input.includeNotes),
        input.maxNotes ?? AI_SOURCE_LIMITS.MAX_NOTES,
      ),
      this.fetchWrongQuestions(
        userId,
        wrongQuestionIds,
        input.wrongQuestionIds === undefined &&
          Boolean(input.includeWrongQuizzes),
        input.maxWrongQuizzes ?? AI_SOURCE_LIMITS.MAX_WRONG_QUIZZES,
      ),
    ]);

    const citations = this.buildCitations(
      articles,
      lessons,
      notes,
      wrongQuestions,
    );

    return {
      articles,
      lessons,
      notes,
      wrongQuestions,
      citations,
      hasExplicitSources,
      strictSourceMode,
    };
  }

  private async fetchArticles(
    articleIds: string[],
  ): Promise<ResolvedSourceArticle[]> {
    if (!articleIds.length || !this.prisma.article?.findMany) return [];
    try {
      return await this.prisma.article.findMany({
        where: {
          id: { in: articleIds },
          status: ContentStatus.PUBLISHED,
        },
        take: AI_SOURCE_LIMITS.MAX_ARTICLES,
        select: {
          id: true,
          slug: true,
          title: true,
          summary: true,
          dateText: true,
          coverImageUrl: true,
          contentBlocks: true,
        },
      });
    } catch (error) {
      this.logger.warn(`fetchArticles failed: ${error}`);
      return [];
    }
  }

  private async fetchLessons(
    lessonIds: string[],
  ): Promise<ResolvedSourceLesson[]> {
    if (lessonIds.length === 0 || !this.prisma.lesson?.findMany) return [];
    try {
      return await this.prisma.lesson.findMany({
        where: {
          id: { in: lessonIds },
          status: ContentStatus.PUBLISHED,
        },
        take: AI_SOURCE_LIMITS.MAX_LESSONS,
        select: {
          id: true,
          slug: true,
          title: true,
          description: true,
          content: true,
        },
      });
    } catch (error) {
      this.logger.warn(`fetchLessons failed: ${error}`);
      return [];
    }
  }

  private async fetchNotes(
    userId: string,
    noteIds: string[],
    legacyIncludeAll: boolean,
    maxNotes: number,
  ): Promise<ResolvedSourceNote[]> {
    if (!this.prisma.note?.findMany) return [];
    if (noteIds.length === 0 && !legacyIncludeAll) return [];
    try {
      return await this.prisma.note.findMany({
        where: {
          userId,
          ...(noteIds.length > 0 ? { id: { in: noteIds } } : {}),
        },
        orderBy: { updatedAt: 'desc' },
        take: noteIds.length > 0 ? noteIds.length : maxNotes,
        select: {
          id: true,
          kind: true,
          title: true,
          content: true,
          highlightText: true,
        },
      });
    } catch (error) {
      this.logger.warn(`fetchNotes failed: ${error}`);
      return [];
    }
  }

  private async fetchWrongQuestions(
    userId: string,
    questionIds: string[],
    legacyIncludeAll: boolean,
    maxWrongQuizzes: number,
  ): Promise<ResolvedSourceWrongQuiz[]> {
    if (!this.prisma.quizAttemptAnswer?.findMany) return [];
    if (questionIds.length === 0 && !legacyIncludeAll) return [];
    try {
      const rows = await this.prisma.quizAttemptAnswer.findMany({
        where: {
          isCorrect: false,
          attempt: { userId },
          ...(questionIds.length > 0
            ? { questionId: { in: questionIds } }
            : {}),
        },
        distinct: ['questionId'],
        orderBy: { attempt: { createdAt: 'desc' } },
        take: questionIds.length > 0 ? questionIds.length : maxWrongQuizzes,
        select: {
          question: {
            select: {
              id: true,
              type: true,
              prompt: true,
              explanation: true,
              data: true,
            },
          },
        },
      });
      return rows.map((row): ResolvedSourceWrongQuiz => row.question);
    } catch (error) {
      this.logger.warn(`fetchWrongQuestions failed: ${error}`);
      return [];
    }
  }

  private buildCitations(
    articles: ResolvedSourceArticle[],
    lessons: ResolvedSourceLesson[],
    notes: ResolvedSourceNote[],
    wrongQuestions: ResolvedSourceWrongQuiz[],
  ): AiSourceCitation[] {
    return [
      ...articles.map((a) => ({
        id: a.id,
        kind: AiSourceKind.ARTICLE,
        title: a.title,
        slug: a.slug,
      })),
      ...lessons.map((l) => ({
        id: l.id,
        kind: AiSourceKind.LESSON,
        title: l.title,
        slug: l.slug,
      })),
      ...notes.map((n) => ({
        id: n.id,
        kind: AiSourceKind.NOTE,
        title: (n.title || n.highlightText || n.content || 'Ghi chú')
          .trim()
          .slice(0, 80),
      })),
      ...wrongQuestions.map((q) => ({
        id: q.id,
        kind: AiSourceKind.WRONG_QUIZ,
        title: q.prompt.trim().slice(0, 80),
      })),
    ];
  }
}
