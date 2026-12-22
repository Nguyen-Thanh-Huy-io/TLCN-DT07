'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import api from '@/services/api';
import {
  PUBLIC_ROUTES,
  type PublicArticleCatalogResponse,
  type PublicArticleSummary,
} from '@/services/public/public-content.service';
import {
  QuizApiService,
  type PracticeQuizItem,
} from '@/services/entities/quiz.service';
import { SearchResultFilter } from '@/constants/enums';
import {
  loadPublicCatalog,
  normalizeSearch,
  searchPublicTagsServer,
  type PublicSearchTagHit,
  type SearchSource,
} from '../search-index';
import {
  mapArticleToResult,
  mapLessonToResult,
  mapQuizToResult,
  mapTimelineToResult,
  matchesQueryInText,
  pickTopResult,
  type UnifiedSearchResult,
} from '../search-page.helpers';

const PAGE_SIZE = 20;
const EMPTY_CATALOG: SearchSource = { articles: [], timelines: [], lessons: [] };

let cachedQuizzesPromise: Promise<PracticeQuizItem[]> | null = null;

function loadPublicQuizzesCached(): Promise<PracticeQuizItem[]> {
  if (!cachedQuizzesPromise) {
    cachedQuizzesPromise = QuizApiService.getPracticeQuizzes().catch(() => {
      cachedQuizzesPromise = null;
      return [];
    });
  }
  return cachedQuizzesPromise;
}

async function fetchCatalogArticlesClient(
  q: string,
  page: number,
  limit = PAGE_SIZE,
): Promise<PublicArticleCatalogResponse> {
  const res = await api.get('/public/articles/catalog', {
    params: { q, page, limit },
  });
  const payload = res.data?.data ?? res.data;
  if (payload && Array.isArray(payload.items)) {
    return payload as PublicArticleCatalogResponse;
  }
  return {
    items: [],
    total: 0,
    page,
    limit,
    totalPages: 1,
    facets: { categoryCounts: {}, topicCounts: {}, tags: [] },
  };
}

function syncBrowserUrl(q: string, filter: SearchResultFilter): void {
  if (typeof window === 'undefined') return;
  const nextUrl = PUBLIC_ROUTES.SEARCH_QUERY(q, filter);
  window.history.replaceState(null, '', nextUrl);
}

export interface UseSearchPageFacadeInput {
  initialQuery: string;
  initialFilter: SearchResultFilter;
}

export function useSearchPageFacade({
  initialQuery,
  initialFilter,
}: UseSearchPageFacadeInput) {
  const cleanInitial = initialQuery.trim();
  const [inputValue, setInputValue] = useState(cleanInitial);
  const [committedQuery, setCommittedQuery] = useState(cleanInitial);
  const [filter, setFilter] = useState<SearchResultFilter>(initialFilter);

  const [articles, setArticles] = useState<PublicArticleSummary[]>([]);
  const [articleTotal, setArticleTotal] = useState(0);
  const [articlePage, setArticlePage] = useState(1);
  const [articleTotalPages, setArticleTotalPages] = useState(1);
  const [matchedTags, setMatchedTags] = useState<PublicSearchTagHit[]>([]);
  const [catalog, setCatalog] = useState<SearchSource>(EMPTY_CATALOG);
  const [quizzes, setQuizzes] = useState<PracticeQuizItem[]>([]);
  const [loading, setLoading] = useState(cleanInitial.length >= 2);
  const [loadingMore, setLoadingMore] = useState(false);
  const [nonArticleVisibleCount, setNonArticleVisibleCount] = useState(PAGE_SIZE);

  // Load cached timelines, lessons, and practice quizzes once per session
  useEffect(() => {
    let alive = true;
    Promise.all([loadPublicCatalog(), loadPublicQuizzesCached()]).then(
      ([cat, quizItems]) => {
        if (!alive) return;
        setCatalog(cat);
        setQuizzes(quizItems);
      },
    );
    return () => {
      alive = false;
    };
  }, []);

  // Fetch server-side articles & tags whenever committedQuery changes (>= 2 chars)
  useEffect(() => {
    if (committedQuery.length < 2) return undefined;
    let cancelled = false;

    async function runSearch() {
      try {
        const [catalogRes, tagsRes] = await Promise.all([
          fetchCatalogArticlesClient(committedQuery, 1, PAGE_SIZE),
          searchPublicTagsServer(committedQuery, 10),
        ]);
        if (cancelled) return;
        setArticles(catalogRes.items);
        setArticleTotal(catalogRes.total);
        setArticlePage(catalogRes.page);
        setArticleTotalPages(catalogRes.totalPages);
        setMatchedTags(tagsRes);
      } catch {
        if (cancelled) return;
        setArticles([]);
        setArticleTotal(0);
        setArticlePage(1);
        setArticleTotalPages(1);
        setMatchedTags([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void runSearch();
    return () => {
      cancelled = true;
    };
  }, [committedQuery]);

  const queryNorm = useMemo(() => normalizeSearch(committedQuery), [committedQuery]);

  const articleResults = useMemo(
    () => articles.map((a) => mapArticleToResult(a, queryNorm)),
    [articles, queryNorm],
  );

  const lessonResults = useMemo(() => {
    if (queryNorm.length < 2) return [];
    return catalog.lessons
      .filter((l) =>
        matchesQueryInText(queryNorm, [
          l.title,
          l.description,
          ...l.tags.map((t) => t.name),
        ]),
      )
      .map((l) => mapLessonToResult(l, queryNorm))
      .sort((a, b) => b.score - a.score);
  }, [catalog.lessons, queryNorm]);

  const timelineResults = useMemo(() => {
    if (queryNorm.length < 2) return [];
    return catalog.timelines
      .filter((t) =>
        matchesQueryInText(queryNorm, [
          t.title,
          t.description,
          t.topic?.name,
          ...t.nodes.map((n) => n.title),
        ]),
      )
      .map((t) => mapTimelineToResult(t, queryNorm))
      .sort((a, b) => b.score - a.score);
  }, [catalog.timelines, queryNorm]);

  const quizResults = useMemo(() => {
    if (queryNorm.length < 2) return [];
    return quizzes
      .filter((q) =>
        matchesQueryInText(queryNorm, [
          q.title,
          q.description,
          ...(q.topics ?? []).map((t) => t.name),
        ]),
      )
      .map((q) => mapQuizToResult(q, queryNorm))
      .sort((a, b) => b.score - a.score);
  }, [quizzes, queryNorm]);

  const counts = useMemo<Record<SearchResultFilter, number>>(() => {
    const lessonsCount = lessonResults.length;
    const timelinesCount = timelineResults.length;
    const quizzesCount = quizResults.length;
    return {
      [SearchResultFilter.ALL]:
        articleTotal + lessonsCount + timelinesCount + quizzesCount,
      [SearchResultFilter.ARTICLE]: articleTotal,
      [SearchResultFilter.LESSON]: lessonsCount,
      [SearchResultFilter.TIMELINE]: timelinesCount,
      [SearchResultFilter.QUIZ]: quizzesCount,
    };
  }, [articleTotal, lessonResults.length, timelineResults.length, quizResults.length]);

  const allCombined = useMemo<UnifiedSearchResult[]>(() => {
    const combined = [
      ...articleResults,
      ...timelineResults,
      ...lessonResults,
      ...quizResults,
    ];
    return combined.sort((a, b) => b.score - a.score);
  }, [articleResults, timelineResults, lessonResults, quizResults]);

  const topResult = useMemo(() => {
    if (filter !== SearchResultFilter.ALL) return null;
    return pickTopResult(allCombined, committedQuery);
  }, [allCombined, committedQuery, filter]);

  const visibleResults = useMemo<UnifiedSearchResult[]>(() => {
    if (filter === SearchResultFilter.ARTICLE) return articleResults;
    if (filter === SearchResultFilter.LESSON) {
      return lessonResults.slice(0, nonArticleVisibleCount);
    }
    if (filter === SearchResultFilter.TIMELINE) {
      return timelineResults.slice(0, nonArticleVisibleCount);
    }
    if (filter === SearchResultFilter.QUIZ) {
      return quizResults.slice(0, nonArticleVisibleCount);
    }

    const excludedId = topResult?.id;
    return excludedId
      ? allCombined.filter((item) => item.id !== excludedId)
      : allCombined;
  }, [
    allCombined,
    articleResults,
    filter,
    lessonResults,
    nonArticleVisibleCount,
    quizResults,
    timelineResults,
    topResult,
  ]);

  const hasMore = useMemo(() => {
    if (committedQuery.length < 2) return false;
    if (filter === SearchResultFilter.ARTICLE || filter === SearchResultFilter.ALL) {
      return articlePage < articleTotalPages;
    }
    if (filter === SearchResultFilter.LESSON) {
      return nonArticleVisibleCount < lessonResults.length;
    }
    if (filter === SearchResultFilter.TIMELINE) {
      return nonArticleVisibleCount < timelineResults.length;
    }
    return nonArticleVisibleCount < quizResults.length;
  }, [
    articlePage,
    articleTotalPages,
    committedQuery.length,
    filter,
    lessonResults.length,
    nonArticleVisibleCount,
    quizResults.length,
    timelineResults.length,
  ]);

  const handleLoadMore = useCallback(async () => {
    if (loadingMore) return;
    if (
      filter === SearchResultFilter.LESSON ||
      filter === SearchResultFilter.TIMELINE ||
      filter === SearchResultFilter.QUIZ
    ) {
      setNonArticleVisibleCount((prev) => prev + PAGE_SIZE);
      return;
    }
    if (articlePage >= articleTotalPages) return;

    setLoadingMore(true);
    try {
      const nextPage = articlePage + 1;
      const res = await fetchCatalogArticlesClient(committedQuery, nextPage, PAGE_SIZE);
      setArticles((prev) => {
        const seen = new Set(prev.map((item) => item.id));
        const extra = res.items.filter((item) => !seen.has(item.id));
        return [...prev, ...extra];
      });
      setArticlePage(res.page);
      setArticleTotal(res.total);
      setArticleTotalPages(res.totalPages);
    } finally {
      setLoadingMore(false);
    }
  }, [articlePage, articleTotalPages, committedQuery, filter, loadingMore]);

  const commitQuery = useCallback(
    (nextRaw: string) => {
      const trimmed = nextRaw.trim();
      setInputValue(trimmed);
      setCommittedQuery(trimmed);
      setNonArticleVisibleCount(PAGE_SIZE);

      if (trimmed.length < 2) {
        setArticles([]);
        setArticleTotal(0);
        setArticlePage(1);
        setArticleTotalPages(1);
        setMatchedTags([]);
        setLoading(false);
        syncBrowserUrl('', filter);
        return;
      }

      if (trimmed !== committedQuery) {
        setLoading(true);
      }
      syncBrowserUrl(trimmed, filter);
    },
    [committedQuery, filter],
  );

  const handleClearInput = useCallback(() => {
    setInputValue('');
    setCommittedQuery('');
    setArticles([]);
    setArticleTotal(0);
    setArticlePage(1);
    setArticleTotalPages(1);
    setMatchedTags([]);
    setLoading(false);
    setNonArticleVisibleCount(PAGE_SIZE);
    syncBrowserUrl('', filter);
  }, [filter]);

  const handleChangeFilter = useCallback(
    (nextFilter: SearchResultFilter) => {
      setFilter(nextFilter);
      setNonArticleVisibleCount(PAGE_SIZE);
      syncBrowserUrl(committedQuery, nextFilter);
    },
    [committedQuery],
  );

  return {
    inputValue,
    setInputValue,
    committedQuery,
    filter,
    matchedTags,
    counts,
    topResult,
    visibleResults,
    loading,
    loadingMore,
    hasMore,
    commitQuery,
    handleClearInput,
    handleChangeFilter,
    handleLoadMore,
  };
}
