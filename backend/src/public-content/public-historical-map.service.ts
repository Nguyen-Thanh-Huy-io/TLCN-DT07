import { Injectable, NotFoundException } from '@nestjs/common';
import {
  ContentStatus,
  type DifficultyLevel,
  Prisma,
  type HistoricalMapPinKind,
} from '@prisma/client';
import { PrismaService } from '../common/services/prisma.service';
import { PUBLIC_CACHE_KEYS, PublicTtlCache } from './public-ttl-cache';
import { gradeQuizAttempt } from '../quiz/quiz-grading';
import { toQuizQuestion } from '../quiz/quiz-question.mapper';
import {
  type PublicQuizQuestion,
  toPublicQuestion,
} from '../quiz/quiz-question.public';
import { QuizQuestionType } from '../quiz/types/quiz-question.types';
import {
  type MapPinArticleSummary,
  normalizeMapPinArticleIds,
} from '../timeline/dto/timeline-map-pin.dto';
import {
  MAP_ROUTE_EDGE_STYLES,
  MAP_ROUTE_LINE_PATTERNS,
  type MapRouteEdgeStyle,
  type MapRouteLinePattern,
  unpackTimelineMapData,
} from '../timeline/dto/timeline-map-route.dto';
import {
  type BoundaryCatalogScopeDto,
  hasValidGeoJson,
  isValidBoundaryScope,
  normalizeBoundaryIds,
} from '../timeline/dto/timeline-map-territory.dto';

export interface PublicHistoricalMapRouteDto {
  id: string;
  fromPinId: string;
  toPinId: string;
  fromPinSlug: string;
  toPinSlug: string;
  style: MapRouteEdgeStyle;
  color: string | null;
  linePattern: MapRouteLinePattern | null;
  animated: boolean;
  label: string | null;
  curved: boolean;
  timelineSlug: string;
  timelineNodeId: string | null;
}

const VALID_ROUTE_STYLES = new Set<string>(MAP_ROUTE_EDGE_STYLES);
const VALID_LINE_PATTERNS = new Set<string>(MAP_ROUTE_LINE_PATTERNS);

export interface PublicHistoricalMapTerritoryDto {
  id: string;
  name: string;
  subtitle: string | null;
  strokeColor: string;
  fillColor: string;
  fillOpacity: number;
  dashed: boolean;
  startYear: number | null;
  endYear: number | null;
  labelLat: number | null;
  labelLng: number | null;
  areaKm2: number | null;
  adminCenter: string | null;
  changeNote: string | null;
  sourceText: string | null;
  boundaryScope: BoundaryCatalogScopeDto | null;
  boundaryIds: string[] | null;
  geoJson: Record<string, unknown> | null;
  timelineSlug: string;
  timelineTitle: string;
  timelineNodeId: string | null;
}

function readOptionalString(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

function readOptionalNumber(value: unknown): number | null {
  return typeof value === 'number' ? value : null;
}

function readNonNegativeNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? value
    : null;
}

function resolveTerritoryBoundary(item: Record<string, unknown>): {
  boundaryScope: BoundaryCatalogScopeDto | null;
  boundaryIds: string[] | null;
  geoJson: Record<string, unknown> | null;
} | null {
  const scope = isValidBoundaryScope(item.boundaryScope)
    ? item.boundaryScope
    : null;
  const boundaryIds = normalizeBoundaryIds(item.boundaryIds);
  const hasCatalog = scope !== null && boundaryIds.length > 0;
  const geoJson = hasValidGeoJson(item.geoJson) ? item.geoJson : null;
  if (!geoJson && !hasCatalog) return null;
  return {
    boundaryScope: hasCatalog ? scope : null,
    boundaryIds: hasCatalog ? boundaryIds : null,
    geoJson,
  };
}

function toPublicTerritoryDto(
  raw: unknown,
  timeline: { slug: string; title: string },
  fallbackIndex: number,
): PublicHistoricalMapTerritoryDto | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const item = raw as Record<string, unknown>;
  const boundary = resolveTerritoryBoundary(item);
  if (!boundary) return null;

  return {
    id: String(item.id ?? `${timeline.slug}-${fallbackIndex}`),
    name: String(item.name ?? timeline.title),
    subtitle: readOptionalString(item.subtitle),
    strokeColor: readOptionalString(item.strokeColor) ?? '#8B1E24',
    fillColor: readOptionalString(item.fillColor) ?? '#E89B73',
    fillOpacity: readOptionalNumber(item.fillOpacity) ?? 0.35,
    dashed: Boolean(item.dashed),
    startYear: readOptionalNumber(item.startYear),
    endYear: readOptionalNumber(item.endYear),
    labelLat: readOptionalNumber(item.labelLat),
    labelLng: readOptionalNumber(item.labelLng),
    areaKm2: readNonNegativeNumber(item.areaKm2),
    adminCenter: readOptionalTrimmedString(item.adminCenter),
    changeNote: readOptionalTrimmedString(item.changeNote),
    sourceText: readOptionalTrimmedString(item.sourceText),
    boundaryScope: boundary.boundaryScope,
    boundaryIds: boundary.boundaryIds,
    geoJson: boundary.geoJson,
    timelineSlug: timeline.slug,
    timelineTitle: timeline.title,
    timelineNodeId: readOptionalString(item.timelineNodeId),
  };
}

export type PublicHistoricalMapPinPrecision = 'EXACT' | 'APPROXIMATE';

export interface PublicHistoricalMapPinMetadataDto {
  sourceText: string | null;
  sourceUrl: string | null;
  precision: PublicHistoricalMapPinPrecision | null;
  roleLabel: string | null;
  timeLabel: string | null;
  emoji: string | null;
  articleIds: string[] | null;
}

const VALID_PIN_PRECISIONS = new Set<string>(['EXACT', 'APPROXIMATE']);

function readOptionalTrimmedString(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function parsePinMetadata(
  raw: Prisma.JsonValue | null | undefined,
): PublicHistoricalMapPinMetadataDto | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return null;
  }
  const obj = raw as Record<string, unknown>;
  const sourceText = readOptionalTrimmedString(obj.sourceText);
  const sourceUrl = readOptionalTrimmedString(obj.sourceUrl);
  const precision =
    typeof obj.precision === 'string' && VALID_PIN_PRECISIONS.has(obj.precision)
      ? (obj.precision as PublicHistoricalMapPinPrecision)
      : null;
  const roleLabel = readOptionalTrimmedString(obj.roleLabel);
  const timeLabel = readOptionalTrimmedString(obj.timeLabel);
  const emoji = readOptionalTrimmedString(obj.emoji);
  const normalizedIds = normalizeMapPinArticleIds(obj.articleIds);
  const articleIds = normalizedIds.length > 0 ? normalizedIds : null;

  if (
    !sourceText &&
    !sourceUrl &&
    !precision &&
    !roleLabel &&
    !timeLabel &&
    !emoji &&
    !articleIds
  ) {
    return null;
  }

  return {
    sourceText,
    sourceUrl,
    precision,
    roleLabel,
    timeLabel,
    emoji,
    articleIds,
  };
}

export type PublicMapQuickCheckQuestionType =
  | QuizQuestionType.SINGLE_CHOICE
  | QuizQuestionType.MULTIPLE_CHOICE
  | QuizQuestionType.TRUE_FALSE;

const QUICK_CHECK_QUESTION_TYPES: readonly PublicMapQuickCheckQuestionType[] = [
  QuizQuestionType.SINGLE_CHOICE,
  QuizQuestionType.MULTIPLE_CHOICE,
  QuizQuestionType.TRUE_FALSE,
];

const QUICK_CHECK_MAX_QUESTIONS = 30;

export interface PublicMapQuickCheckOption {
  id: string;
  text: string;
}

export interface PublicMapQuickCheckQuestion {
  id: string;
  type: PublicMapQuickCheckQuestionType;
  prompt: string;
  options?: PublicMapQuickCheckOption[];
  difficulty?: DifficultyLevel;
}

export interface PublicMapQuickCheckResponse {
  topicSlug: string;
  total: number;
  questions: PublicMapQuickCheckQuestion[];
}

export interface PublicMapQuickCheckResult {
  questionId: string;
  isCorrect: boolean;
  explanation: string | null;
  correctOptionIds: string[];
  correctAnswer: boolean | null;
}

function toQuickCheckQuestion(
  question: PublicQuizQuestion,
  difficulty: DifficultyLevel,
): PublicMapQuickCheckQuestion | null {
  switch (question.type) {
    case QuizQuestionType.SINGLE_CHOICE:
    case QuizQuestionType.MULTIPLE_CHOICE:
      return {
        id: question.id,
        type: question.type,
        prompt: question.prompt,
        options: question.options,
        difficulty,
      };
    case QuizQuestionType.TRUE_FALSE:
      return {
        id: question.id,
        type: question.type,
        prompt: question.prompt,
        difficulty,
      };
    default:
      return null;
  }
}

export interface PublicMapPinArticleSummary extends MapPinArticleSummary {
  coverImageUrl: string | null;
}

export interface PublicHistoricalMapPinDto {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  latitude: number;
  longitude: number;
  pinKind: HistoricalMapPinKind;
  topicSlug: string | null;
  timelineSlug: string | null;
  timelineNodeId: string | null;
  timelineNodeTitle: string | null;
  timelineNodeCount: number;
  articleSlug: string | null;
  articleTitle: string | null;
  linkedArticles: PublicMapPinArticleSummary[];
  displayOrder: number;
  metadata: PublicHistoricalMapPinMetadataDto | null;
}

@Injectable()
export class PublicHistoricalMapService {
  private readonly cache = new PublicTtlCache();

  constructor(private readonly prisma: PrismaService) {}

  async getPublishedPins(
    timelineSlug?: string,
  ): Promise<PublicHistoricalMapPinDto[]> {
    const normalizedSlug = timelineSlug?.trim();
    return this.cache.getOrLoad(PUBLIC_CACHE_KEYS.mapPins(normalizedSlug), () =>
      this.fetchPublishedPins(normalizedSlug),
    );
  }

  private async fetchPublishedPins(
    normalizedSlug?: string,
  ): Promise<PublicHistoricalMapPinDto[]> {
    const rows = await this.prisma.historicalMapPin.findMany({
      where: {
        isPublished: true,
        ...(normalizedSlug
          ? {
              timeline: {
                slug: normalizedSlug,
                status: ContentStatus.PUBLISHED,
              },
            }
          : {}),
      },
      orderBy: [{ displayOrder: 'asc' }, { title: 'asc' }],
      include: {
        topic: {
          select: { id: true, slug: true, status: true },
        },
        timeline: {
          select: {
            id: true,
            slug: true,
            status: true,
            _count: { select: { nodes: true } },
          },
        },
        timelineNode: {
          select: { id: true, title: true },
        },
        article: {
          select: {
            id: true,
            slug: true,
            title: true,
            coverImageUrl: true,
            status: true,
          },
        },
      },
    });

    const parsedMetadataList = rows.map((row) =>
      parsePinMetadata(row.metadata),
    );
    const allArticleIds = Array.from(
      new Set(parsedMetadataList.flatMap((meta) => meta?.articleIds ?? [])),
    );

    const publishedArticleById = new Map<string, PublicMapPinArticleSummary>();
    if (allArticleIds.length > 0) {
      const publishedArticles = await this.prisma.article.findMany({
        where: {
          id: { in: allArticleIds },
          status: ContentStatus.PUBLISHED,
        },
        select: { id: true, title: true, slug: true, coverImageUrl: true },
      });
      for (const article of publishedArticles) {
        publishedArticleById.set(article.id, {
          id: article.id,
          title: article.title,
          slug: article.slug,
          coverImageUrl: article.coverImageUrl ?? null,
        });
      }
    }

    return rows.map((row, index) => {
      const metadata = parsedMetadataList[index];
      const timelinePublished =
        row.timeline?.status === ContentStatus.PUBLISHED;
      const topicPublished = row.topic?.status === ContentStatus.PUBLISHED;

      const orderedIds = metadata?.articleIds ?? [];
      let linkedArticles: PublicMapPinArticleSummary[];
      if (orderedIds.length > 0) {
        linkedArticles = orderedIds
          .map((id) => publishedArticleById.get(id))
          .filter((item): item is PublicMapPinArticleSummary => Boolean(item));
      } else if (row.article?.status === ContentStatus.PUBLISHED) {
        linkedArticles = [
          {
            id: row.article.id,
            title: row.article.title,
            slug: row.article.slug,
            coverImageUrl: row.article.coverImageUrl ?? null,
          },
        ];
      } else {
        linkedArticles = [];
      }

      const primaryArticle = linkedArticles[0] ?? null;

      return {
        id: row.id,
        slug: row.slug,
        title: row.title,
        summary: row.summary,
        latitude: row.latitude,
        longitude: row.longitude,
        pinKind: row.pinKind,
        topicSlug: topicPublished ? (row.topic?.slug ?? null) : null,
        timelineSlug: timelinePublished ? (row.timeline?.slug ?? null) : null,
        timelineNodeId: timelinePublished
          ? (row.timelineNode?.id ?? null)
          : null,
        timelineNodeTitle: timelinePublished
          ? (row.timelineNode?.title ?? null)
          : null,
        timelineNodeCount: timelinePublished
          ? (row.timeline?._count.nodes ?? 0)
          : 0,
        articleSlug: primaryArticle?.slug ?? null,
        articleTitle: primaryArticle?.title ?? null,
        linkedArticles,
        displayOrder: row.displayOrder,
        metadata,
      };
    });
  }

  async getPublishedTerritories(
    timelineSlug?: string,
  ): Promise<PublicHistoricalMapTerritoryDto[]> {
    const normalizedSlug = timelineSlug?.trim();
    return this.cache.getOrLoad(
      PUBLIC_CACHE_KEYS.mapTerritories(normalizedSlug),
      () => this.fetchPublishedTerritories(normalizedSlug),
    );
  }

  private async fetchPublishedTerritories(
    normalizedSlug?: string,
  ): Promise<PublicHistoricalMapTerritoryDto[]> {
    const timelines = await this.prisma.timeline.findMany({
      where: {
        status: ContentStatus.PUBLISHED,
        mapTerritories: { not: Prisma.JsonNull },
        ...(normalizedSlug ? { slug: normalizedSlug } : {}),
      },
      select: { slug: true, title: true, mapTerritories: true },
      orderBy: [{ displayOrder: 'asc' }],
    });

    const result: PublicHistoricalMapTerritoryDto[] = [];
    for (const tl of timelines) {
      const { territories } = unpackTimelineMapData(tl.mapTerritories);
      for (const raw of territories) {
        const dto = toPublicTerritoryDto(raw, tl, result.length + 1);
        if (dto) result.push(dto);
      }
    }
    return result;
  }

  async getPublishedRoutes(
    timelineSlug?: string,
  ): Promise<PublicHistoricalMapRouteDto[]> {
    const normalizedSlug = timelineSlug?.trim();
    return this.cache.getOrLoad(
      PUBLIC_CACHE_KEYS.mapRoutes(normalizedSlug),
      () => this.fetchPublishedRoutes(normalizedSlug),
    );
  }

  private async fetchPublishedRoutes(
    normalizedSlug?: string,
  ): Promise<PublicHistoricalMapRouteDto[]> {
    const timelines = await this.prisma.timeline.findMany({
      where: {
        status: ContentStatus.PUBLISHED,
        mapTerritories: { not: Prisma.JsonNull },
        ...(normalizedSlug ? { slug: normalizedSlug } : {}),
      },
      select: { id: true, slug: true, mapTerritories: true },
      orderBy: [{ displayOrder: 'asc' }],
    });

    const timelineEntries = timelines
      .map((tl) => ({
        id: tl.id,
        slug: tl.slug,
        routes: unpackTimelineMapData(tl.mapTerritories).routes,
      }))
      .filter((entry) => entry.routes.length > 0);

    if (timelineEntries.length === 0) {
      return [];
    }

    const publishedPins = await this.prisma.historicalMapPin.findMany({
      where: {
        isPublished: true,
        timelineId: { in: timelineEntries.map((entry) => entry.id) },
      },
      select: { id: true, slug: true },
    });
    const slugByPinId = new Map(publishedPins.map((pin) => [pin.id, pin.slug]));

    const result: PublicHistoricalMapRouteDto[] = [];
    for (const entry of timelineEntries) {
      for (const raw of entry.routes) {
        const dto = this.toPublicRouteDto(
          raw,
          entry.slug,
          slugByPinId,
          result.length + 1,
        );
        if (dto) result.push(dto);
      }
    }
    return result;
  }

  private resolveRouteStyle(value: unknown): MapRouteEdgeStyle {
    return typeof value === 'string' && VALID_ROUTE_STYLES.has(value)
      ? (value as MapRouteEdgeStyle)
      : 'ADVANCE';
  }

  private resolveRouteLinePattern(value: unknown): MapRouteLinePattern | null {
    return typeof value === 'string' && VALID_LINE_PATTERNS.has(value)
      ? (value as MapRouteLinePattern)
      : null;
  }

  private toPublicRouteDto(
    raw: unknown,
    timelineSlug: string,
    slugByPinId: Map<string, string>,
    fallbackIndex: number,
  ): PublicHistoricalMapRouteDto | null {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const item = raw as Record<string, unknown>;
    const fromPinId =
      typeof item.fromPinId === 'string' ? item.fromPinId : null;
    const toPinId = typeof item.toPinId === 'string' ? item.toPinId : null;
    if (!fromPinId || !toPinId || fromPinId === toPinId) return null;

    const fromPinSlug = slugByPinId.get(fromPinId);
    const toPinSlug = slugByPinId.get(toPinId);
    if (!fromPinSlug || !toPinSlug) return null;

    return {
      id: String(item.id ?? `${timelineSlug}-route-${fallbackIndex}`),
      fromPinId,
      toPinId,
      fromPinSlug,
      toPinSlug,
      style: this.resolveRouteStyle(item.style),
      color: readOptionalTrimmedString(item.color),
      linePattern: this.resolveRouteLinePattern(item.linePattern),
      animated: Boolean(item.animated),
      label: readOptionalTrimmedString(item.label),
      curved: typeof item.curved === 'boolean' ? item.curved : true,
      timelineSlug,
      timelineNodeId:
        typeof item.timelineNodeId === 'string' ? item.timelineNodeId : null,
    };
  }

  async getQuickCheckQuestions(
    topicSlug?: string,
  ): Promise<PublicMapQuickCheckResponse> {
    const normalizedSlug = topicSlug?.trim() ?? '';
    if (!normalizedSlug) {
      return { topicSlug: '', total: 0, questions: [] };
    }

    const rows = await this.prisma.question.findMany({
      where: {
        type: { in: [...QUICK_CHECK_QUESTION_TYPES] },
        topics: {
          some: {
            slug: normalizedSlug,
            status: ContentStatus.PUBLISHED,
          },
        },
      },
      take: QUICK_CHECK_MAX_QUESTIONS,
      orderBy: [{ createdAt: 'asc' }],
      select: {
        id: true,
        type: true,
        prompt: true,
        explanation: true,
        difficulty: true,
        points: true,
        data: true,
      },
    });

    const questions: PublicMapQuickCheckQuestion[] = [];
    for (const row of rows) {
      const parsed = toQuizQuestion(row);
      if (!parsed) continue;
      const publicQuestion = toPublicQuestion({
        ...parsed,
        points: row.points,
      });
      const mapped = toQuickCheckQuestion(publicQuestion, row.difficulty);
      if (mapped) questions.push(mapped);
    }

    return {
      topicSlug: normalizedSlug,
      total: questions.length,
      questions,
    };
  }

  async checkQuickCheckAnswer(
    questionId: string,
    answer: unknown,
  ): Promise<PublicMapQuickCheckResult> {
    const normalizedId = questionId.trim();
    const row = normalizedId
      ? await this.prisma.question.findFirst({
          where: {
            id: normalizedId,
            type: { in: [...QUICK_CHECK_QUESTION_TYPES] },
            topics: {
              some: {
                status: ContentStatus.PUBLISHED,
              },
            },
          },
          select: {
            id: true,
            type: true,
            prompt: true,
            explanation: true,
            data: true,
          },
        })
      : null;

    if (!row) {
      throw new NotFoundException('Không tìm thấy câu hỏi ôn nhanh.');
    }

    const parsed = toQuizQuestion(row);
    if (!parsed) {
      throw new NotFoundException('Không tìm thấy câu hỏi ôn nhanh.');
    }

    const grading = gradeQuizAttempt([parsed], { [parsed.id]: answer });
    const isCorrect = Boolean(grading.results[parsed.id]);

    let correctOptionIds: string[] = [];
    let correctAnswer: boolean | null = null;
    switch (parsed.type) {
      case QuizQuestionType.SINGLE_CHOICE:
      case QuizQuestionType.MULTIPLE_CHOICE:
        correctOptionIds = parsed.options
          .filter((option) => option.isCorrect)
          .map((option) => option.id);
        break;
      case QuizQuestionType.TRUE_FALSE:
        correctAnswer = parsed.correctAnswer;
        break;
      default:
        break;
    }

    return {
      questionId: parsed.id,
      isCorrect,
      explanation: row.explanation ?? parsed.explanation ?? null,
      correctOptionIds,
      correctAnswer,
    };
  }
}
