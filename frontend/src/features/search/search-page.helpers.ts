import { LEARNING_ROUTES, PRACTICE_TOPIC_PARAM } from '@/constants/routes';
import { SearchResultFilter } from '@/constants/enums';
import {
  PUBLIC_ROUTES,
  type PublicArticleSummary,
  type PublicLibraryLesson,
  type PublicTimeline,
} from '@/services/public/public-content.service';
import type { PracticeQuizItem } from '@/services/entities/quiz.service';
import { normalizeSearch } from './search-index';

export type UnifiedSearchKind = Exclude<SearchResultFilter, SearchResultFilter.ALL>;

export interface UnifiedSearchResult {
  id: string;
  kind: UnifiedSearchKind;
  title: string;
  descriptor: string;
  summary: string;
  href: string;
  thumbnailUrl?: string | null;
  dateLabel?: string | null;
  tags?: Array<{ id: string; name: string }>;
  score: number;
}

export interface SearchFilterMeta {
  label: string;
  badgeClass: string;
}

export const SEARCH_FILTER_ORDER: readonly SearchResultFilter[] = [
  SearchResultFilter.ALL,
  SearchResultFilter.ARTICLE,
  SearchResultFilter.LESSON,
  SearchResultFilter.TIMELINE,
  SearchResultFilter.QUIZ,
];

export const SEARCH_FILTER_META: Record<SearchResultFilter, SearchFilterMeta> = {
  [SearchResultFilter.ALL]: {
    label: 'Tất cả',
    badgeClass: 'border-[#D9C7A1] bg-[#FAF4E6] text-[#7A1F24]',
  },
  [SearchResultFilter.ARTICLE]: {
    label: 'Bài viết',
    badgeClass: 'border-[#D9B8B8] bg-[#FDF3F2] text-[#7A1F24]',
  },
  [SearchResultFilter.LESSON]: {
    label: 'Bài học',
    badgeClass: 'border-[#D7C49E] bg-[#FBF4E4] text-[#8A5A19]',
  },
  [SearchResultFilter.TIMELINE]: {
    label: 'Dòng thời gian',
    badgeClass: 'border-[#C5D5C8] bg-[#F1F6F2] text-[#28543E]',
  },
  [SearchResultFilter.QUIZ]: {
    label: 'Đề luyện tập',
    badgeClass: 'border-[#C4CFE0] bg-[#F2F5FA] text-[#29487A]',
  },
};

export const POPULAR_SEARCH_QUERIES: readonly string[] = [
  'Chiến thắng Bạch Đằng 938',
  'Điện Biên Phủ 1954',
  'Cách mạng tháng Tám 1945',
  'Nhà Trần',
  'Quang Trung',
  'Hiệp định Giơ-ne-vơ',
  'Liên Xô',
  'Cách mạng công nghiệp',
];

export function parseSearchResultFilter(raw?: string | null): SearchResultFilter {
  const upper = raw?.trim().toUpperCase();
  switch (upper) {
    case SearchResultFilter.ARTICLE:
    case SearchResultFilter.LESSON:
    case SearchResultFilter.TIMELINE:
    case SearchResultFilter.QUIZ:
      return upper;
    default:
      return SearchResultFilter.ALL;
  }
}

export function scoreSearchText(
  queryNorm: string,
  title: string,
  aliasesOrTags: readonly string[],
  summary: string,
  extraBoost = 0,
): number {
  if (!queryNorm) return extraBoost;
  const titleNorm = normalizeSearch(title);
  if (titleNorm === queryNorm) return 100 + extraBoost;
  if (titleNorm.startsWith(queryNorm)) return 80 + extraBoost;
  if (titleNorm.includes(queryNorm)) return 60 + extraBoost;

  const keywordsNorm = aliasesOrTags.map(normalizeSearch);
  if (keywordsNorm.some((kw) => kw.includes(queryNorm))) return 45 + extraBoost;

  const summaryNorm = normalizeSearch(summary);
  if (summaryNorm.includes(queryNorm)) return 25 + extraBoost;

  return 0;
}

export function mapArticleToResult(
  article: PublicArticleSummary,
  queryNorm: string,
): UnifiedSearchResult {
  const keywords = [
    ...article.tags.map((t) => t.name),
    ...(article.metadata?.aliases ?? []),
  ];
  const boost = (article.isFeatured ? 8 : 0) + (article.coverImageUrl ? 4 : 0);
  const summary = article.summary?.trim() ?? '';
  const descriptor = [article.category?.name, article.dateLabel].filter(Boolean).join(' · ');

  return {
    id: `article:${article.id}`,
    kind: SearchResultFilter.ARTICLE,
    title: article.title,
    descriptor: descriptor || 'Bài viết tư liệu lịch sử',
    summary,
    href: PUBLIC_ROUTES.ARTICLE(article.slug),
    thumbnailUrl: article.coverImageUrl,
    dateLabel: article.dateLabel,
    tags: article.tags.slice(0, 4).map((t) => ({ id: t.id, name: t.name })),
    score: scoreSearchText(queryNorm, article.title, keywords, summary, boost),
  };
}

export function mapLessonToResult(
  lesson: PublicLibraryLesson,
  queryNorm: string,
): UnifiedSearchResult {
  const keywords = lesson.tags.map((t) => t.name);
  const summary = lesson.description?.trim() ?? '';
  const descriptor = `Bài học · ${lesson.estimatedReadMinutes} phút đọc`;

  return {
    id: `lesson:${lesson.id}`,
    kind: SearchResultFilter.LESSON,
    title: lesson.title,
    descriptor,
    summary,
    href: PUBLIC_ROUTES.LESSON(lesson.slug),
    thumbnailUrl: lesson.thumbnailUrl,
    tags: lesson.tags.slice(0, 4).map((t) => ({ id: t.id, name: t.name })),
    score: scoreSearchText(queryNorm, lesson.title, keywords, summary, lesson.thumbnailUrl ? 3 : 0),
  };
}

export function mapTimelineToResult(
  timeline: PublicTimeline,
  queryNorm: string,
): UnifiedSearchResult {
  const nodeKeywords = timeline.nodes.map((n) => n.title);
  if (timeline.topic?.name) nodeKeywords.push(timeline.topic.name);
  const summary = timeline.description?.trim() ?? '';
  const descriptor = `${timeline.nodes.length} mốc lịch sử`;

  return {
    id: `timeline:${timeline.id}`,
    kind: SearchResultFilter.TIMELINE,
    title: timeline.title,
    descriptor,
    summary,
    href: PUBLIC_ROUTES.TIMELINE(timeline.slug),
    thumbnailUrl: timeline.coverImageUrl,
    score: scoreSearchText(
      queryNorm,
      timeline.title,
      nodeKeywords,
      summary,
      timeline.coverImageUrl ? 4 : 0,
    ),
  };
}

export function mapQuizToResult(
  quiz: PracticeQuizItem,
  queryNorm: string,
): UnifiedSearchResult {
  const topicNames = (quiz.topics ?? []).map((t) => t.name);
  const firstTopicSlug = quiz.topics?.[0]?.slug;
  const href = firstTopicSlug
    ? `${LEARNING_ROUTES.PRACTICE}?${PRACTICE_TOPIC_PARAM}=${encodeURIComponent(firstTopicSlug)}`
    : LEARNING_ROUTES.PRACTICE;
  const summary = quiz.description?.trim() ?? '';
  const descriptor = `${quiz.questions.length} câu hỏi · ${quiz.timeLimitMinutes} phút`;

  return {
    id: `quiz:${quiz.id}`,
    kind: SearchResultFilter.QUIZ,
    title: quiz.title,
    descriptor,
    summary,
    href,
    score: scoreSearchText(queryNorm, quiz.title, topicNames, summary),
  };
}

export function matchesQueryInText(
  queryNorm: string,
  parts: ReadonlyArray<string | null | undefined>,
): boolean {
  if (!queryNorm) return true;
  return parts.some((part) => (part ? normalizeSearch(part).includes(queryNorm) : false));
}

function topKindPriority(kind: UnifiedSearchKind): number {
  if (kind === SearchResultFilter.ARTICLE) return 3;
  if (kind === SearchResultFilter.TIMELINE) return 2;
  if (kind === SearchResultFilter.LESSON) return 1;
  return 0;
}

export function pickTopResult(
  items: readonly UnifiedSearchResult[],
  query: string,
): UnifiedSearchResult | null {
  if (query.trim().length < 2 || items.length === 0) return null;
  const sorted = [...items].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return topKindPriority(b.kind) - topKindPriority(a.kind);
  });
  return sorted[0] ?? null;
}
