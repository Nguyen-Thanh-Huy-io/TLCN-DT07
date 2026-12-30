'use client';

import { useCallback, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  ListTree,
  RotateCcw,
} from 'lucide-react';
import { Header } from '@/components/hisgo/Header';
import { Footer } from '@/components/hisgo/Footer';
import {
  GuidedTourButton,
  TourButtonVariant,
} from '@/features/guided-tour/components/GuidedTourTrigger';
import { TourId } from '@/features/guided-tour/utils/tour.registry';
import type { LearningPathItem, LibraryLesson } from '@/services/entities/learner.service';
import { LearningPathType } from '@/constants/enums';
import {
  ARCHIVED_PATH_BADGE_LABEL,
  PUBLIC_CURRICULUM_ROUTES,
  isPathOrTrackArchived,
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
  CURRICULUM_TAB_KEYS,
  type CurriculumTabKey,
} from './CurriculumNavigationTabs';
import { CurriculumFilterBar } from './CurriculumFilterBar';
import { CurriculumZigZagWorkspace } from './CurriculumZigZagWorkspace';
import { CurriculumThematicWorkspace } from './CurriculumThematicWorkspace';
import { groupPathsIntoTracks, type CurriculumTrackGroup } from '../utils/curriculum-track.util';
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
      <div id="truc-thoi-gian-mach" className="scroll-mt-24">
        <CurriculumZigZagWorkspace
          tracks={trackGroups}
          activeTrackId={activeTrackId}
          paths={activeTrackPaths}
          selectedPathId={selectedPathId}
          loggedIn={loggedIn}
          onSelectTrack={onSelectTrack}
          onSelectPath={onSelectPathAndScroll}
          isCompleted={isCompleted}
          isEnrolled={isEnrolled}
          isQuizPassed={isQuizPassed}
          bestQuizScores={bestQuizScores}
          onEnroll={onEnroll}
        />
      </div>
    );
  }
  if (activeTab === CURRICULUM_TAB_KEYS.THEMATIC) {
    return (
      <CurriculumThematicWorkspace
        paths={thematicCourses}
        selectedPathId={selectedPathId}
        loggedIn={loggedIn}
        onSelectPath={onSelectPathAndScroll}
        isCompleted={isCompleted}
        isEnrolled={isEnrolled}
        isQuizPassed={isQuizPassed}
        bestQuizScores={bestQuizScores}
        onEnroll={onEnroll}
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
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="mt-1 font-[family-name:var(--font-heading)] text-2xl font-bold text-lh-ink sm:text-3xl">
              {activePath.title}
            </h2>
            {isPathOrTrackArchived(activePath) && (
              <span className="mt-1 inline-flex items-center rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 whitespace-nowrap">
                {ARCHIVED_PATH_BADGE_LABEL}
              </span>
            )}
          </div>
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
  };

  const resultCount =
    activeTab === CURRICULUM_TAB_KEYS.CORE_TRACKS
      ? coreTracks.length
      : activeTab === CURRICULUM_TAB_KEYS.THEMATIC
        ? thematicCourses.length
        : filteredLibraryLessons.length;
  const showActivePathDetail = false;

  const curriculumHeroTabs: ReadonlyArray<{ key: CurriculumTabKey; label: string }> = [
    { key: CURRICULUM_TAB_KEYS.CORE_TRACKS, label: 'Lộ trình cốt lõi' },
    { key: CURRICULUM_TAB_KEYS.THEMATIC, label: 'Chuyên đề' },
    { key: CURRICULUM_TAB_KEYS.LIBRARY, label: 'Thư viện bài học' },
  ];

  return (
    <div className="lh-app">
      <Header activeTab="curriculum" />

      {/* Hero Band đồng bộ bộ 3 Học tập + ảnh mẫu: Trái (Eyebrow + H1 + mô tả), Phải (3 tab chuyển chế độ) */}
      <section className="relative overflow-hidden border-b border-[#5D1519]/30 bg-gradient-to-br from-[#4E1015] via-[#65171D] to-[#4A1015] pt-8 pb-7 text-white shadow-inner">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(212,174,103,0.18),transparent_55%)]" />
        <div className="relative z-10 mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl space-y-2.5">
              <div className="inline-flex items-center gap-2 text-[11px] font-bold tracking-[0.12em] text-[#E7C77E] uppercase">
                <span className="h-2 w-2 rounded-full bg-[#E7C77E]" aria-hidden="true" />
                <span>Lộ trình chương trình học · {stats.totalLessons} bài học</span>
              </div>
              <h1 className="font-[family-name:var(--font-heading)] text-2xl font-extrabold tracking-tight text-[#FFF8EC] sm:text-4xl">
                {activeTab === CURRICULUM_TAB_KEYS.CORE_TRACKS && activeTrack
                  ? activeTrack.title
                  : activeTab === CURRICULUM_TAB_KEYS.THEMATIC
                    ? 'Khóa học theo Chuyên đề'
                    : 'Thư viện Bài học Lịch sử'}
              </h1>
              <p className="text-sm leading-relaxed text-[#F5EEDC]/85">
                Học lịch sử theo chặng tuần tự từ khởi thủy đến hiện đại, mở khóa từng bài và kiểm tra vượt cấp cuối chặng.
              </p>
            </div>

            <div className="flex flex-col items-start gap-3 lg:items-end">
              <div className="flex flex-wrap items-center gap-2">
                {(completedIds?.length || 0) > 0 && (
                  <span className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-emerald-300/35 bg-emerald-950/35 px-3 py-1.5 text-xs font-bold text-emerald-200 tabular-nums">
                    <CheckCircle2 className="size-3.5 text-emerald-400" />
                    <span>{completedIds?.length || 0} bài đã học</span>
                  </span>
                )}
                <GuidedTourButton
                  tourId={TourId.CURRICULUM}
                  variant={TourButtonVariant.DARK_HERO}
                />
                <Link
                  href={cta.href}
                  data-tour="curriculum-cta"
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#D4AE67]/45 bg-black/25 px-3.5 py-1.5 text-xs font-bold text-[#FFF6E3] transition hover:bg-white/15"
                >
                  <span>{cta.label}</span>
                  <ArrowRight className="size-3.5 text-[#E7C77E]" />
                </Link>
              </div>

              <nav
                aria-label="Chuyển đổi chế độ Chương trình học"
                data-tour="curriculum-tabs"
                className="inline-flex w-full flex-wrap items-center gap-1 rounded-2xl border border-[#D4AE67]/30 bg-black/25 p-1.5 backdrop-blur-xs sm:w-auto sm:flex-nowrap"
              >
                {curriculumHeroTabs.map((tab) => {
                  const isActive = activeTab === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => handleTabChange(tab.key)}
                      aria-pressed={isActive}
                      className={`inline-flex min-h-[40px] flex-1 cursor-pointer items-center justify-center rounded-xl px-4 py-2 text-xs font-bold whitespace-nowrap transition sm:flex-initial sm:text-[13px] ${
                        isActive
                          ? 'bg-[#FFF8EC] text-[#5C1218] shadow-sm ring-1 ring-[#D4AE67]/60'
                          : 'text-[#F5EEDC]/85 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </nav>
            </div>
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        <section
          id="danh-muc-khoa-hoc"
          data-tour="curriculum-workspace"
          className="scroll-mt-24"
        >
          {activeTab !== CURRICULUM_TAB_KEYS.CORE_TRACKS && (
            <div className="mb-6">
              <CurriculumFilterBar
                searchKeyword={searchKeyword}
                onSearchChange={setSearchKeyword}
                topics={activeTopics}
                selectedTopicId={selectedTopicId}
                onSelectTopic={setSelectedTopicId}
                resultCount={resultCount}
              />
            </div>
          )}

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
