import { useCallback, useEffect, useState } from 'react';
import {
  buildLessonTocAndHtml,
  type LessonTocEntry,
  normalizeContentToBlocks,
} from '@/features/lessons/utils/lesson-toc.util';
import {
  collectInteractiveBlocks,
  type InteractiveBlockItem,
} from '@/features/lessons/utils/interactive-media.strategy';
import { extractErrorMessage } from '@/services/api';
import {
  LearnerApiService,
  NOT_ENROLLED_CODE,
} from '@/services/entities/learner.service';
import {
  PUBLIC_ROUTES,
  type PublicArticleSummary,
} from '@/services/public/public-content.service';
import { useSavedMaterialsSnapshot } from '@/features/saved-materials/services/saved-material.service';
import {
  ReaderSourceKind,
  type ReadableMaterialKind,
} from '../constants/mindmap.constants';
import {
  MindmapApiService,
  type MindmapArticleRef,
  type MindmapFilterOption,
} from '../services/mindmap.service';
import { useSavedPersonalCatalog } from '../services/saved-materials.service';
import {
  buildEnrolledPathGroups,
  type EnrolledPathLessonsGroup,
} from '../components/MindmapReferenceBrowser';

export interface ReadableStudyMaterial {
  kind: ReadableMaterialKind;
  id: string;
  slug: string;
  title: string;
  subtitle?: string | null;
  coverImageUrl?: string | null;
  summary?: string | null;
  compiledHtml: string;
  interactiveBlocks: InteractiveBlockItem[];
  tocItems: LessonTocEntry[];
  publicHref: string;
  articleRef?: MindmapArticleRef;
}

export interface RequestedReaderSource {
  kind: ReadableMaterialKind;
  slug: string;
  seq: number;
}

export interface RequestedReaderSearch {
  query: string;
  seq: number;
}

async function loadArticleMaterial(slug: string): Promise<ReadableStudyMaterial> {
  const art = await MindmapApiService.getArticleDetail(slug);
  if (!art) throw new Error('Không tìm thấy bài viết này.');
  const { blocks } = normalizeContentToBlocks(art.contentBlocks);
  const compiled = buildLessonTocAndHtml(blocks);
  return {
    kind: ReaderSourceKind.ARTICLE,
    id: art.id,
    slug: art.slug,
    title: art.title,
    subtitle: art.dateLabel || art.category?.name || null,
    coverImageUrl: art.coverImageUrl,
    summary: art.summary,
    compiledHtml: compiled.html,
    interactiveBlocks: collectInteractiveBlocks(blocks),
    tocItems: compiled.tocItems,
    publicHref: PUBLIC_ROUTES.ARTICLE(art.slug),
    articleRef: {
      id: art.id,
      slug: art.slug,
      title: art.title,
      coverImageUrl: art.coverImageUrl,
    },
  };
}

async function loadLessonMaterial(slug: string): Promise<ReadableStudyMaterial> {
  const { lesson } = await LearnerApiService.getLesson(slug);
  const { blocks } = normalizeContentToBlocks(lesson.content ?? lesson.contentRichText);
  const compiled = buildLessonTocAndHtml(blocks);
  return {
    kind: ReaderSourceKind.LESSON,
    id: lesson.id,
    slug: lesson.slug,
    title: lesson.title,
    subtitle: `${lesson.estimatedReadMinutes} phút đọc`,
    coverImageUrl: lesson.thumbnailUrl,
    summary: lesson.description,
    compiledHtml: compiled.html,
    interactiveBlocks: collectInteractiveBlocks(blocks),
    tocItems: compiled.tocItems,
    publicHref: PUBLIC_ROUTES.LESSON(lesson.slug),
  };
}

const READER_LOADERS: Record<
  ReadableMaterialKind,
  (slug: string) => Promise<ReadableStudyMaterial>
> = {
  [ReaderSourceKind.ARTICLE]: loadArticleMaterial,
  [ReaderSourceKind.LESSON]: loadLessonMaterial,
};

async function fetchEnrolledLessonGroups(): Promise<{
  groups: EnrolledPathLessonsGroup[];
  notSignedIn: boolean;
}> {
  try {
    const overview = await LearnerApiService.getOverview();
    if (!overview.enrolledPathIds.length) {
      return { groups: [], notSignedIn: false };
    }
    const [libraryRows, progressions] = await Promise.all([
      LearnerApiService.getLibrary().catch(() => []),
      Promise.all(
        overview.enrolledPathIds.map((pathId) =>
          LearnerApiService.getPathProgression(pathId).catch(() => null),
        ),
      ),
    ]);
    const valid = progressions.filter(
      (p): p is NonNullable<typeof p> => p !== null,
    );
    return {
      groups: buildEnrolledPathGroups(valid, libraryRows),
      notSignedIn: false,
    };
  } catch (err: unknown) {
    const status = (err as { response?: { status?: number } })?.response?.status;
    return { groups: [], notSignedIn: status === 401 };
  }
}

export function useMindmapReferenceDrawer({
  requestedSource,
  requestedSearch,
}: {
  requestedSource: RequestedReaderSource | null;
  requestedSearch?: RequestedReaderSearch | null;
}) {
  const [kind, setKind] = useState<ReaderSourceKind>(ReaderSourceKind.ARTICLE);
  const [query, setQuery] = useState('');
  const [wide, setWide] = useState(false);

  const [articles, setArticles] = useState<PublicArticleSummary[]>([]);
  const [categories, setCategories] = useState<MindmapFilterOption[]>([]);
  const [topics, setTopics] = useState<MindmapFilterOption[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [selectedTopicId, setSelectedTopicId] = useState('');
  const [enrolledGroups, setEnrolledGroups] = useState<EnrolledPathLessonsGroup[]>([]);
  const [enrolledNotSignedIn, setEnrolledNotSignedIn] = useState(false);
  const [selectedPathId, setSelectedPathId] = useState('');
  const [selectedLessonTopicId, setSelectedLessonTopicId] = useState('');
  const [listLoading, setListLoading] = useState(false);

  const [material, setMaterial] = useState<ReadableStudyMaterial | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [lockedSlug, setLockedSlug] = useState<string | null>(null);
  const [selectedExcerpt, setSelectedExcerpt] = useState('');

  const savedSnapshot = useSavedMaterialsSnapshot();
  const { loading: savedLoading, catalog: savedCatalog } = useSavedPersonalCatalog(
    kind === ReaderSourceKind.SAVED,
  );

  const openMaterial = useCallback(async (targetKind: ReadableMaterialKind, slug: string) => {
    setDetailLoading(true);
    setDetailError(null);
    setLockedSlug(null);
    setSelectedExcerpt('');
    try {
      const loaded = await READER_LOADERS[targetKind](slug);
      setMaterial(loaded);
    } catch (err: unknown) {
      const axiosErr = err as { response?: { status?: number; data?: { code?: string } } };
      if (axiosErr?.response?.status === 403 && axiosErr?.response?.data?.code === NOT_ENROLLED_CODE) {
        setLockedSlug(slug);
      } else {
        setDetailError(extractErrorMessage(err, 'Không tải được nội dung tài liệu.'));
      }
      setMaterial(null);
    } finally {
      setDetailLoading(false);
    }
  }, []);

  const clearDetail = useCallback(() => {
    setMaterial(null);
    setLockedSlug(null);
    setDetailError(null);
    setSelectedExcerpt('');
  }, []);

  useEffect(() => {
    if (!requestedSource) return;
    const timer = setTimeout(() => {
      setKind(requestedSource.kind);
      void openMaterial(requestedSource.kind, requestedSource.slug);
    }, 0);
    return () => clearTimeout(timer);
  }, [openMaterial, requestedSource]);

  useEffect(() => {
    if (!requestedSearch) return;
    const cleanQ = requestedSearch.query.trim();
    const timer = setTimeout(() => {
      setKind(ReaderSourceKind.ARTICLE);
      setMaterial(null);
      setDetailError(null);
      setLockedSlug(null);
      setQuery(cleanQ);
      if (!cleanQ) return;
      void MindmapApiService.searchArticles(cleanQ).then((rows) => {
        const needle = cleanQ.toLowerCase();
        const exact =
          rows.find((r) => r.title.trim().toLowerCase() === needle) ??
          (rows.length === 1 ? rows[0] : undefined);
        if (exact) {
          void openMaterial(ReaderSourceKind.ARTICLE, exact.slug);
        }
      });
    }, 0);
    return () => clearTimeout(timer);
  }, [openMaterial, requestedSearch]);

  useEffect(() => {
    let alive = true;
    void Promise.all([
      MindmapApiService.getPublicCategories().catch(() => []),
      MindmapApiService.getPublicTopics().catch(() => []),
    ]).then(([cats, tops]) => {
      if (!alive) return;
      setCategories(cats);
      setTopics(tops);
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (kind === ReaderSourceKind.SAVED) return;
    let alive = true;
    const timer = setTimeout(() => {
      setListLoading(true);
      const loader =
        kind === ReaderSourceKind.ARTICLE
          ? MindmapApiService.searchArticles(query, {
              categoryId: selectedCategoryId || undefined,
              topicId: selectedTopicId || undefined,
            }).then((rows) => {
              if (alive) setArticles(rows);
            })
          : fetchEnrolledLessonGroups().then(({ groups, notSignedIn }) => {
              if (!alive) return;
              setEnrolledNotSignedIn(notSignedIn);
              setEnrolledGroups(groups);
            });
      void loader.finally(() => {
        if (alive) setListLoading(false);
      });
    }, 180);

    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [kind, query, selectedCategoryId, selectedTopicId]);

  const hasDetailState = Boolean(material || lockedSlug || detailError);

  return {
    kind, setKind, query, setQuery, wide, setWide,
    articles, categories, topics,
    selectedCategoryId, setSelectedCategoryId,
    selectedTopicId, setSelectedTopicId,
    enrolledGroups, enrolledNotSignedIn,
    selectedPathId, setSelectedPathId,
    selectedLessonTopicId, setSelectedLessonTopicId,
    listLoading, material, detailLoading, detailError, lockedSlug,
    selectedExcerpt, setSelectedExcerpt,
    savedSnapshot, savedLoading, savedCatalog,
    hasDetailState, openMaterial, clearDetail,
  };
}
