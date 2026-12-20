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

export function extractAiSearchKeywords(prompt?: string): string[] {
  if (!prompt) return [];
  const firstSentence = prompt.split(/[:\n.?!]/)[0]?.trim() ?? '';
  const cleanPrompt = firstSentence
    .replace(
      /^(?:hãy\s+)?(?:phân tích|xây dựng|hệ thống hóa|tóm tắt|vẽ|tạo|lập|mở rộng|tìm hiểu|trình bày|giới thiệu)\s+(?:sơ đồ tư duy\s+(?:về\s+)?|nhánh\s+|chi tiết\s+|về\s+)?/i,
      '',
    )
    .replace(
      /(?:nguyên nhân|hậu quả|kết quả|ý nghĩa|bài học|diễn biến|tiến trình|thời kỳ|giai đoạn|lịch sử|của|trong|cho tôi|giúp tôi)/gi,
      ' ',
    )
    .replace(/\s+/g, ' ')
    .trim();

  const keywords: string[] = [];
  if (cleanPrompt.length >= 3) {
    keywords.push(cleanPrompt);
  }

  const words = cleanPrompt.split(' ').filter((w) => w.length >= 2);
  if (words.length >= 2) {
    keywords.push(words.slice(0, 4).join(' '));
  }
  return Array.from(new Set(keywords.filter((k) => k.length >= 3)));
}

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

    const canKeywordFallback =
      Boolean(input.allowKeywordArticleFallback) &&
      !hasExplicitSources &&
      input.useRagExpansion !== false &&
      Boolean(input.keywordHint?.trim());

    const [articles, lessons, notes, wrongQuestions] = await Promise.all([
      this.fetchArticles(
        articleIds,
        canKeywordFallback ? input.keywordHint : undefined,
        input.keywordArticleLimit ?? AI_SOURCE_LIMITS.MAX_ARTICLES,
      ),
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
    keywordHint: string | undefined,
    keywordLimit: number,
  ): Promise<ResolvedSourceArticle[]> {
    if (!this.prisma.article?.findMany) return [];
    try {
      if (articleIds.length > 0) {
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
      }

      const trimmedHint = keywordHint?.trim();
      if (!trimmedHint) return [];

      const keywords = extractAiSearchKeywords(trimmedHint);
      const orConditions: Array<{
        title?: { contains: string; mode: 'insensitive' };
        summary?: { contains: string; mode: 'insensitive' };
      }> = [];

      for (const kw of keywords) {
        orConditions.push({ title: { contains: kw, mode: 'insensitive' } });
        orConditions.push({ summary: { contains: kw, mode: 'insensitive' } });
      }
      if (orConditions.length === 0) {
        const shortKw = trimmedHint.slice(0, 80);
        orConditions.push({
          title: { contains: shortKw, mode: 'insensitive' },
        });
        orConditions.push({
          summary: { contains: shortKw, mode: 'insensitive' },
        });
      }

      return await this.prisma.article.findMany({
        where: {
          status: ContentStatus.PUBLISHED,
          OR: orConditions,
        },
        take: keywordLimit,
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
