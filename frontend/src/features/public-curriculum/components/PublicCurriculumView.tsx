'use client';

import { useCallback, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Compass,
  Layers,
  ListTree,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { Header } from '@/components/hisgo/Header';
import { Footer } from '@/components/hisgo/Footer';
import type { LearningPathItem, LibraryLesson } from '@/services/entities/learner.service';
import type { TagItem } from '@/types/models';
import { LearningPathType } from '@/constants/enums';
import {
  PUBLIC_CURRICULUM_ROUTES,
  usePublicCurriculumFacade,
} from '../facades/usePublicCurriculumFacade';
import {
  HubButton,
  HubSyllabus,
  chapterLabel,
  pathLessons,
  pathTopics,
} from './hub/HubReaderParts';
import { useLessonProgress } from './hub/LessonQuizIslands';
import { LearningJourneyRoadmap } from './journey/LearningJourneyRoadmap';
import {
  CurriculumNavigationTabs,
  CURRICULUM_TAB_KEYS,
  type CurriculumTabKey,
} from './CurriculumNavigationTabs';
import { CurriculumFilterBar } from './CurriculumFilterBar';
import { CurriculumTrackRoadmap } from './CurriculumTrackRoadmap';
import { CurriculumTrackShowcase } from './CurriculumTrackShowcase';
import { groupPathsIntoTracks, type CurriculumTrackGroup } from '../utils/curriculum-track.util';
import { CurriculumThematicGrid } from './CurriculumThematicGrid';
import { CurriculumLibraryBrowser } from './CurriculumLibraryBrowser';

enum CurriculumDetailViewMode {
  JOURNEY = 'journey',
  SYLLABUS = 'syllabus',
}

interface PublicCurriculumViewProps {
  initialPathId?: string | null;
}

function resolveInitialCurriculumTab(
  urlTabRaw: string | null,
  urlTopicId: string | null,
): CurriculumTabKey {
  const validTabs = Object.values(CURRICULUM_TAB_KEYS) as string[];
  if (urlTabRaw && validTabs.includes(urlTabRaw)) {
    return urlTabRaw as CurriculumTabKey;
  }
  return urlTopicId ? CURRICULUM_TAB_KEYS.LIBRARY : CURRICULUM_TAB_KEYS.CORE_TRACKS;
}

function resolveCurriculumCta(
  loggedIn: boolean,
  filteredPaths: LearningPathItem[],
  isEnrolled: (id: string) => boolean,
  isCompleted: (id: string) => boolean,
): { href: string; label: string } {
  if (!loggedIn) {
    return {
      href: `/dang-ky?redirect=${encodeURIComponent(PUBLIC_CURRICULUM_ROUTES.CURRICULUM)}`,
      label: 'Đăng ký tài khoản',
    };
  }
  const enrolledPaths = filteredPaths.filter((p) => isEnrolled(p.id));
  const path =
    enrolledPaths.find((p) => pathLessons(p).some((l) => isCompleted(l.id))) ??
    enrolledPaths[0];
  const lessons = path ? pathLessons(path) : [];
  const next = lessons.find((l) => !isCompleted(l.id)) ?? lessons[0] ?? null;

  return path && next
    ? { href: PUBLIC_CURRICULUM_ROUTES.LESSON_DETAIL(next.slug, path.id), label: 'Học tiếp ngay' }
    : { href: '#danh-muc-khoa-hoc', label: 'Bắt đầu lộ trình học' };
}

function CompactCurriculumHeader({
  stats,
  completedCount,
  cta,
}: {
  stats: { totalPaths: number; totalChapters: number; totalLessons: number };
  completedCount: number;
  cta: { href: string; label: string };
}) {
  return (
    <section className="flex flex-col justify-between gap-4 border-b border-lh-line/80 pb-6 md:flex-row md:items-center">
      <div>
        <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-lh-brand">
          <Sparkles className="size-3.5 text-lh-gold" /> Chương trình học lịch sử
        </div>
        <h1 className="mt-1 font-[family-name:var(--font-heading)] text-2xl font-extrabold text-lh-ink sm:text-3xl">
          Lộ trình &amp; Chuyên đề Lịch sử
        </h1>
      </div>

      <div className="flex flex-wrap items-center gap-2 sm:gap-3">
        <div className="inline-flex items-center gap-1.5 rounded-xl border border-lh-line bg-lh-surface px-3 py-1.5 text-xs text-lh-ink shadow-xs">
          <Layers className="size-3.5 text-amber-600" />
          <span className="font-bold">{stats.totalPaths}</span>
          <span className="text-lh-muted">lộ trình</span>
        </div>
        <div className="inline-flex items-center gap-1.5 rounded-xl border border-lh-line bg-lh-surface px-3 py-1.5 text-xs text-lh-ink shadow-xs">
          <ListTree className="size-3.5 text-sky-600" />
          <span className="font-bold">{stats.totalChapters}</span>
          <span className="text-lh-muted">chương</span>
        </div>
        <div className="inline-flex items-center gap-1.5 rounded-xl border border-lh-line bg-lh-surface px-3 py-1.5 text-xs text-lh-ink shadow-xs">
          <BookOpen className="size-3.5 text-emerald-600" />
          <span className="font-bold">{stats.totalLessons}</span>
          <span className="text-lh-muted">bài học</span>
        </div>
        {completedCount > 0 && (
          <div className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs text-emerald-800 shadow-xs">
            <CheckCircle2 className="size-3.5 text-emerald-600" />
            <span className="font-bold">{completedCount}</span>
            <span className="text-emerald-700">đã học</span>
          </div>
        )}
        <Link
          href={cta.href}
          className="inline-flex items-center gap-1.5 rounded-xl bg-lh-brand px-3.5 py-1.5 text-xs font-bold text-white shadow-sm transition hover:bg-lh-brand/90"
        >
          {cta.label} <ArrowRight className="size-3.5" />
        </Link>
      </div>
    </section>
  );
}

function CurriculumTabPanel({
  loading,
  error,
  activeTab,
  trackGroups,
  activeTrackId,
  activeTrackPaths,
  thematicCourses,
  filteredLibraryLessons,
  availableTags,
  selectedTagId,
  selectedPathId,
  selectedTopicId,
  loggedIn,
  onReload,
  onSelectTrack,
  onSelectPathAndScroll,
  onSelectTag,
  isCompleted,
  isEnrolled,
  isQuizPassed,
  bestQuizScores,
  onEnroll,
}: {
  loading: boolean;
  error: string | null;
  activeTab: CurriculumTabKey;
  trackGroups: CurriculumTrackGroup[];
  activeTrackId: string | null;
  activeTrackPaths: LearningPathItem[];
  thematicCourses: LearningPathItem[];
  filteredLibraryLessons: LibraryLesson[];
  availableTags: Array<{ id: string; name: string; colorHex: string | null }>;
  selectedTagId: string | null;
  selectedPathId: string | null;
  selectedTopicId: string | null;
  loggedIn: boolean;
  onReload: () => void;
  onSelectTrack: (id: string) => void;
  onSelectPathAndScroll: (path: LearningPathItem) => void;
  onSelectTag: (id: string | null) => void;
  isCompleted: (id: string) => boolean;
  isEnrolled: (id: string) => boolean;
  isQuizPassed: (id: string) => boolean;
  bestQuizScores: Record<string, number>;
  onEnroll: (pathId: string) => Promise<void>;
}) {
  if (loading) {
    return (
      <div className="grid gap-6 md:grid-cols-2">
        {[0, 1].map((i) => (
          <div key={i} className="h-80 animate-pulse rounded-2xl border border-lh-line bg-lh-surface-2" />
        ))}
      </div>
    );
  }
  if (error) {
    return (
      <div className="rounded-2xl border border-lh-red/30 bg-lh-red-soft p-8 text-center">
        <p className="font-[family-name:var(--font-heading)] text-lg font-bold text-lh-red">{error}</p>
        <HubButton variant="outline" className="mt-4" onClick={onReload}>
          <RotateCcw className="size-4" /> Thử lại
        </HubButton>
      </div>
    );
  }
  if (activeTab === CURRICULUM_TAB_KEYS.CORE_TRACKS) {
    return (
      <div className="space-y-6">
        <CurriculumTrackShowcase
          tracks={trackGroups}
          selectedTrackId={activeTrackId}
          onSelectTrack={onSelectTrack}
        />
        <div id="truc-thoi-gian-mach" className="scroll-mt-24 pt-2">
          <CurriculumTrackRoadmap
            paths={activeTrackPaths}
            selectedPathId={selectedPathId}
            selectedTopicId={selectedTopicId}
            onSelectPath={onSelectPathAndScroll}
            isCompleted={isCompleted}
            isEnrolled={isEnrolled}
            isQuizPassed={isQuizPassed}
            bestQuizScores={bestQuizScores}
            onEnroll={onEnroll}
            loggedIn={loggedIn}
          />
        </div>
      </div>
    );
  }
  if (activeTab === CURRICULUM_TAB_KEYS.THEMATIC) {
    return (
      <CurriculumThematicGrid
        paths={thematicCourses}
        selectedPathId={selectedPathId}
        selectedTopicId={selectedTopicId}
        onSelectPath={onSelectPathAndScroll}
        isCompleted={isCompleted}
        isEnrolled={isEnrolled}
        onEnroll={onEnroll}
        loggedIn={loggedIn}
      />
    );
  }
  return (
    <CurriculumLibraryBrowser
      lessons={filteredLibraryLessons}
      availableTags={availableTags.map((t) => ({ id: t.id, name: t.name, colorHex: t.colorHex ?? null }))}
      selectedTagId={selectedTagId}
      onSelectTag={onSelectTag}
      isCompleted={isCompleted}
    />
  );
}

function CurriculumActivePathSection({
  activePath,
  selectedTopicId,
  detailViewMode,
  onChangeDetailViewMode,
  expandedChapterIds,
  onToggleChapter,
  onExpandAll,
  onCollapseAll,
  isCompleted,
  isQuizPassed,
  bestQuizScores,
  isEnrolled,
  onEnroll,
}: {
  activePath: LearningPathItem;
  selectedTopicId: string | null;
  detailViewMode: CurriculumDetailViewMode;
  onChangeDetailViewMode: (mode: CurriculumDetailViewMode) => void;
  expandedChapterIds: string[];
  onToggleChapter: (id: string) => void;
  onExpandAll: () => void;
  onCollapseAll: () => void;
  isCompleted: (id: string) => boolean;
  isQuizPassed: (id: string) => boolean;
  bestQuizScores: Record<string, number>;
  isEnrolled: boolean;
  onEnroll: () => Promise<void>;
}) {
  const isJourneyMode = detailViewMode === CurriculumDetailViewMode.JOURNEY;
  return (
    <section id="de-cuong-chi-tiet" className="scroll-mt-24 border-t border-lh-line py-10">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-lh-brand">
              Đang xem chi tiết khóa học
            </span>
            {pathTopics(activePath).map((top) => (
              <span
                key={top.id}
                className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium border ${
                  selectedTopicId === top.id
                    ? 'border-lh-brand bg-lh-brand/10 text-lh-brand font-semibold'
                    : 'border-lh-line bg-lh-surface text-lh-muted'
                }`}
              >
                #{top.name}
              </span>
            ))}
          </div>
          <h2 className="mt-1 font-[family-name:var(--font-heading)] text-2xl font-bold text-lh-ink sm:text-3xl">
            {activePath.title}
          </h2>
          <p className="mt-1 text-sm text-lh-muted">
            {isJourneyMode
              ? 'Bản đồ hành trình học tập trực quan từng bài học'
              : 'Đề cương chi tiết các chương và bài đọc'}
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-lh-line bg-lh-surface-2 p-1">
          <button
            type="button"
            onClick={() => onChangeDetailViewMode(CurriculumDetailViewMode.JOURNEY)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              isJourneyMode ? 'bg-lh-surface text-lh-brand shadow-sm' : 'text-lh-muted hover:text-lh-ink'
            }`}
          >
            <Compass className="size-3.5" /> Bản đồ hành trình
          </button>
          <button
            type="button"
            onClick={() => onChangeDetailViewMode(CurriculumDetailViewMode.SYLLABUS)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              !isJourneyMode ? 'bg-lh-surface text-lh-brand shadow-sm' : 'text-lh-muted hover:text-lh-ink'
            }`}
          >
            <ListTree className="size-3.5" /> Đề cương chi tiết
          </button>
        </div>
      </div>

      {isJourneyMode ? (
        <div className="mt-8">
          <LearningJourneyRoadmap
            path={activePath}
            isCompleted={isCompleted}
            isQuizPassed={isQuizPassed}
            bestQuizScores={bestQuizScores}
            isEnrolled={isEnrolled}
            onEnroll={onEnroll}
          />
        </div>
      ) : (
        <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_24rem]">
          <div>
            {activePath.description && (
              <p className="max-w-prose text-sm leading-7 text-lh-muted">{activePath.description}</p>
            )}
            <div className="mt-6 divide-y divide-lh-line rounded-2xl border border-lh-line bg-lh-surface">
              {(activePath.chapters || []).map((chapter, i) => (
                <div key={chapter.id} className="p-4">
                  <div className="text-xs font-bold uppercase tracking-wider text-lh-gold">
                    Chương {i + 1}
                  </div>
                  <div className="mt-1 font-semibold text-lh-ink">{chapterLabel(chapter.title)}</div>
                  {chapter.description && (
                    <p className="mt-1 max-w-prose text-sm leading-6 text-lh-muted">
                      {chapter.description}
                    </p>
                  )}
                </div>
              ))}
            </div>
            <div className="mt-5 flex gap-2">
              <HubButton variant="ghost" onClick={onExpandAll}>
                Mở tất cả
              </HubButton>
              <HubButton variant="ghost" onClick={onCollapseAll}>
                Thu gọn
              </HubButton>
            </div>
          </div>
          <HubSyllabus
            path={activePath}
            isCompleted={isCompleted}
            openChapterIds={expandedChapterIds}
            onToggleChapter={onToggleChapter}
          />
        </div>
      )}
    </section>
  );
}

export function PublicCurriculumView({ initialPathId }: PublicCurriculumViewProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const urlPathId = searchParams.get('pathId') || initialPathId;
  const urlTopicId = searchParams.get('topic');
  const initialTab = resolveInitialCurriculumTab(searchParams.get('tab'), urlTopicId);

  const updateQueryParams = useCallback(
    (updates: { tab?: CurriculumTabKey; trackId?: string | null; pathId?: string | null }) => {
      const next = new URLSearchParams(searchParams.toString());
      if (updates.tab !== undefined) next.set('tab', updates.tab);
      if (updates.trackId !== undefined) {
        if (updates.trackId) next.set('trackId', updates.trackId);
        else next.delete('trackId');
      }
      if (updates.pathId !== undefined) {
        if (updates.pathId) next.set('pathId', updates.pathId);
        else next.delete('pathId');
      }
      const query = next.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  const {
    filteredPaths,
    activePath,
    filteredLibraryLessons,
    availableTags,
    activeTopics,
    selectedTopicId,
    setSelectedTopicId,
    loading,
    error,
    stats,
    searchKeyword,
    setSearchKeyword,
    selectedTagId,
    setSelectedTagId,
    expandedChapterIds,
    handleSelectPath,
    toggleChapterAccordion,
    expandAllChapters,
    collapseAllChapters,
    reload,
  } = usePublicCurriculumFacade(urlPathId, urlTopicId);

  const {
    completedIds,
    isCompleted,
    isEnrolled,
    isQuizPassed,
    bestQuizScores,
    enroll,
    loggedIn,
  } = useLessonProgress();
  const [activeTab, setActiveTab] = useState<CurriculumTabKey>(initialTab);
  const [detailViewMode, setDetailViewMode] = useState<CurriculumDetailViewMode>(
    CurriculumDetailViewMode.JOURNEY,
  );

  const handleTabChange = (nextTab: CurriculumTabKey) => {
    setActiveTab(nextTab);
    updateQueryParams({ tab: nextTab });
  };

  const coreTracks = useMemo(
    () => filteredPaths.filter((p) => p.pathType === LearningPathType.CHRONOLOGICAL),
    [filteredPaths],
  );
  const trackGroups = useMemo(
    () => groupPathsIntoTracks(coreTracks, { isCompleted, isEnrolled }),
    [coreTracks, isCompleted, isEnrolled],
  );

  const [selectedTrackId, setSelectedTrackId] = useState<string | null>(
    () => searchParams.get('trackId'),
  );

  const activeTrack = useMemo(() => {
    if (!trackGroups.length) return null;
    if (selectedTrackId) {
      const explicit = trackGroups.find((t) => t.id === selectedTrackId);
      if (explicit) return explicit;
    }
    const matchedByPath = activePath
      ? trackGroups.find((t) => t.paths.some((p) => p.id === activePath.id))
      : null;
    return matchedByPath ?? trackGroups[0];
  }, [activePath, selectedTrackId, trackGroups]);

  const activeTrackPaths = useMemo(() => activeTrack?.paths || [], [activeTrack]);
  const thematicCourses = useMemo(
    () => filteredPaths.filter((p) => p.pathType === LearningPathType.THEMATIC),
    [filteredPaths],
  );
  const cta = useMemo(
    () => resolveCurriculumCta(loggedIn, filteredPaths, isEnrolled, isCompleted),
    [filteredPaths, isCompleted, isEnrolled, loggedIn],
  );

  const handleSelectTrack = (trackId: string) => {
    setSelectedTrackId(trackId);
    const targetTrack = trackGroups.find((t) => t.id === trackId);
    const firstPath = targetTrack?.paths[0];
    let nextPathId: string | null = activePath?.id ?? null;
    if (firstPath && (!activePath || !targetTrack.paths.some((p) => p.id === activePath.id))) {
      handleSelectPath(firstPath);
      nextPathId = firstPath.id;
    }
    updateQueryParams({ tab: CURRICULUM_TAB_KEYS.CORE_TRACKS, trackId, pathId: nextPathId });
    requestAnimationFrame(() => {
      document.getElementById('truc-thoi-gian-mach')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const onSelectPathAndScroll = (path: LearningPathItem) => {
    handleSelectPath(path);
    updateQueryParams({ pathId: path.id });
    requestAnimationFrame(() => {
      document.getElementById('de-cuong-chi-tiet')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const resultCount =
    activeTab === CURRICULUM_TAB_KEYS.CORE_TRACKS
      ? coreTracks.length
      : activeTab === CURRICULUM_TAB_KEYS.THEMATIC
        ? thematicCourses.length
        : filteredLibraryLessons.length;
  const showActivePathDetail =
    Boolean(activePath) &&
    (activeTab === CURRICULUM_TAB_KEYS.CORE_TRACKS || activeTab === CURRICULUM_TAB_KEYS.THEMATIC);

  return (
    <div className="lh-app">
      <Header activeTab="curriculum" />
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8 space-y-6">
        <CompactCurriculumHeader stats={stats} completedCount={completedIds?.length || 0} cta={cta} />

        <section id="danh-muc-khoa-hoc" className="scroll-mt-24">
          <div className="space-y-5">
            <CurriculumNavigationTabs
              activeTab={activeTab}
              onTabChange={handleTabChange}
              counts={{
                coreTracks: coreTracks.length,
                thematic: thematicCourses.length,
                library: filteredLibraryLessons.length,
              }}
            />

            <CurriculumFilterBar
              searchKeyword={searchKeyword}
              onSearchChange={setSearchKeyword}
              topics={activeTopics}
              selectedTopicId={selectedTopicId}
              onSelectTopic={setSelectedTopicId}
              resultCount={resultCount}
            />
          </div>

          <div className="mt-8">
            <CurriculumTabPanel
              loading={loading}
              error={error}
              activeTab={activeTab}
              trackGroups={trackGroups}
              activeTrackId={activeTrack?.id || null}
              activeTrackPaths={activeTrackPaths}
              thematicCourses={thematicCourses}
              filteredLibraryLessons={filteredLibraryLessons}
              availableTags={availableTags.map((t) => ({ id: t.id, name: t.name, colorHex: t.colorHex ?? null }))}
              selectedTagId={selectedTagId}
              selectedPathId={activePath?.id || null}
              selectedTopicId={selectedTopicId}
              loggedIn={loggedIn}
              onReload={reload}
              onSelectTrack={handleSelectTrack}
              onSelectPathAndScroll={onSelectPathAndScroll}
              onSelectTag={setSelectedTagId}
              isCompleted={isCompleted}
              isEnrolled={isEnrolled}
              isQuizPassed={isQuizPassed}
              bestQuizScores={bestQuizScores ?? {}}
              onEnroll={enroll}
            />
          </div>
        </section>

        {showActivePathDetail && activePath && (
          <CurriculumActivePathSection
            activePath={activePath}
            selectedTopicId={selectedTopicId}
            detailViewMode={detailViewMode}
            onChangeDetailViewMode={setDetailViewMode}
            expandedChapterIds={expandedChapterIds}
            onToggleChapter={toggleChapterAccordion}
            onExpandAll={expandAllChapters}
            onCollapseAll={collapseAllChapters}
            isCompleted={isCompleted}
            isQuizPassed={isQuizPassed}
            bestQuizScores={bestQuizScores ?? {}}
            isEnrolled={isEnrolled(activePath.id)}
            onEnroll={() => enroll(activePath.id)}
          />
        )}
      </main>
      <Footer />
    </div>
  );
}
