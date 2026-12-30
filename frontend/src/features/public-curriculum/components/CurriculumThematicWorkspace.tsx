'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, BookmarkPlus, CheckCircle2, ListTree, Sparkles, Trophy } from 'lucide-react';
import { LessonProgressionStateEnum } from '@/constants/enums';
import type { LearningPathItem } from '@/services/entities/learner.service';
import {
  ARCHIVED_PATH_BADGE_LABEL,
  PUBLIC_CURRICULUM_ROUTES,
  isPathOrTrackArchived,
  publishedChapterLessons,
} from '../facades/usePublicCurriculumFacade';
import {
  DEFAULT_CHAPTER_QUIZ_PASS_SCORE,
  evaluatePathJourney,
  readBestQuizScore,
} from '../utils/chapter-progression.util';
import { HubSyllabus, pathLessons } from './hub/HubReaderParts';
import { ThematicLessonStepCard, type ThematicLessonEntry } from './ThematicLessonStepCard';

const BADGE_TONES = [
  'bg-[#7A1F24] text-[#FFF8EC]',
  'bg-[#9A4E2A] text-[#FFF8EC]',
  'bg-[#8A6824] text-[#FFF8EC]',
  'bg-[#2F6351] text-[#FFF8EC]',
  'bg-[#38517A] text-[#FFF8EC]',
  'bg-[#6D3B5E] text-[#FFF8EC]',
] as const;

function flattenThematicLessons(
  path: LearningPathItem,
  isCompleted: (id: string) => boolean,
  isQuizPassed: (id: string) => boolean,
  bestQuizScores: Record<string, number>,
): ThematicLessonEntry[] {
  const journeyMap = evaluatePathJourney(path, {
    isCompleted,
    isQuizPassed,
    bestQuizScores,
  });
  const items: ThematicLessonEntry[] = [];
  for (const ch of path.chapters || []) {
    const chEval = journeyMap.get(ch.id);
    const firstQuizId = ch.chapterQuizzes?.[0]?.quizId ?? null;
    for (const cl of publishedChapterLessons(ch)) {
      items.push({
        lesson: cl.lesson,
        chapterTitle: ch.title,
        chapterQuizId: firstQuizId,
        status: chEval?.lessons.get(cl.lesson.id) ?? {
          lessonId: cl.lesson.id,
          state: LessonProgressionStateEnum.CURRENT_UNLOCKED,
        },
      });
    }
  }
  return items;
}

function ThematicExamStatusPill({
  examPassed,
  bestScore,
}: {
  readonly examPassed: boolean;
  readonly bestScore: number | null;
}) {
  if (examPassed) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300/45 bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-bold text-emerald-100">
        <CheckCircle2 size={12} />
        <span>{bestScore !== null ? `Đã đạt · Cao nhất ${bestScore}%` : 'Đã đạt'}</span>
      </span>
    );
  }
  if (bestScore !== null) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-[#E7C77E]/45 bg-[#E7C77E]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#F9E7B9]">
        Đã thử · Cao nhất {bestScore}%
      </span>
    );
  }
  return null;
}

function ThematicActionBanner({
  path,
  nextLesson,
  isQuizPassed,
  bestQuizScores,
}: {
  readonly path: LearningPathItem;
  readonly nextLesson?: ThematicLessonEntry;
  readonly isQuizPassed: (quizId: string) => boolean;
  readonly bestQuizScores: Record<string, number>;
}) {
  const stageExam = path.stageExamQuizId && path.stageExamQuiz ? path.stageExamQuiz : null;
  const passScore =
    path.stageExamPassScore ?? stageExam?.passingScorePercent ?? DEFAULT_CHAPTER_QUIZ_PASS_SCORE;
  const bestScore = stageExam ? readBestQuizScore(bestQuizScores, stageExam.id) : null;
  const examPassed = Boolean(
    stageExam && ((bestScore !== null && bestScore >= passScore) || isQuizPassed(stageExam.id)),
  );

  const returnToThematic = `${PUBLIC_CURRICULUM_ROUTES.CURRICULUM}?tab=chuyen-de&pathId=${path.id}`;
  const ctaHref = stageExam
    ? `/luyen-tap?quizId=${stageExam.id}&returnTo=${encodeURIComponent(returnToThematic)}`
    : nextLesson
      ? PUBLIC_CURRICULUM_ROUTES.LESSON_DETAIL(nextLesson.lesson.slug, path.id)
      : null;

  const ctaLabel = stageExam
    ? examPassed
      ? 'Làm lại'
      : bestScore !== null
        ? 'Thi lại'
        : 'Làm bài thi'
    : 'Bắt đầu học';

  return (
    <div className="mt-5 flex flex-col justify-between gap-4 rounded-2xl border border-[#7A1F24]/25 bg-gradient-to-r from-[#7A1F24] via-[#6A181D] to-[#561216] p-5 text-[#FFF8EC] shadow-[0_10px_28px_rgba(122,31,36,0.18)] sm:flex-row sm:items-center">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <Trophy size={16} className="shrink-0 text-[#E7C77E]" />
          <h3 className="font-[family-name:var(--font-heading)] text-base font-extrabold sm:text-lg">
            {stageExam ? 'Kiểm tra tổng hợp chủ đề' : path.title}
          </h3>
          {stageExam && <ThematicExamStatusPill examPassed={examPassed} bestScore={bestScore} />}
        </div>
        <p className="text-xs leading-relaxed text-[#F5EEDC]/85 sm:text-[13px]">
          {stageExam
            ? `${stageExam.title} · Đạt từ ${passScore}% để hoàn tất chuyên đề.`
            : path.description ||
              'Học sâu theo từng chuyên đề lịch sử, kết hợp đọc bài, làm bài tập và ôn thẻ SM-2.'}
        </p>
      </div>

      {ctaHref && (
        <Link
          href={ctaHref}
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-full border border-[#F5DEC0]/45 bg-[#FFF8EC] px-5 py-2.5 text-xs font-extrabold text-[#5C1218] shadow-xs transition hover:bg-[#F7E9CE]"
        >
          <span>{ctaLabel}</span>
          <ArrowRight size={14} />
        </Link>
      )}
    </div>
  );
}

function ThematicTopicSidebar({
  paths,
  activePathId,
  isCompleted,
  onSelectPath,
}: {
  readonly paths: LearningPathItem[];
  readonly activePathId: string;
  readonly isCompleted: (lessonId: string) => boolean;
  readonly onSelectPath: (path: LearningPathItem) => void;
}) {
  const totalLessonsAll = paths.reduce((sum, p) => sum + pathLessons(p).length, 0);

  return (
    <aside className="overflow-hidden rounded-2xl border border-[#DFD1B8] bg-[#FFFDF8] shadow-[0_8px_24px_rgba(61,32,20,0.07)] lg:sticky lg:top-24">
      <div className="relative overflow-hidden bg-gradient-to-br from-[#6B191E] to-[#4E1015] px-5 py-4 text-[#FFF8EC]">
        <div className="pointer-events-none absolute -top-6 -right-6 h-20 w-20 rounded-full border border-[#E7C77E]/25" />
        <p className="text-[10.5px] font-bold tracking-[0.12em] text-[#E7C77E] uppercase">
          Thư viện chuyên đề
        </p>
        <h2 className="mt-1 font-[family-name:var(--font-heading)] text-lg font-extrabold tracking-tight">
          Chọn chủ đề
        </h2>
        <p className="mt-0.5 text-xs tabular-nums text-[#F5EEDC]/80">
          {paths.length} chuyên đề · {totalLessonsAll} bài học
        </p>
      </div>

      <div className="max-h-[560px] space-y-2 overflow-y-auto p-3">
        {paths.map((path, idx) => {
          const pLessons = pathLessons(path);
          const pDone = pLessons.filter((l) => isCompleted(l.id)).length;
          const pPct = pLessons.length > 0 ? Math.round((pDone / pLessons.length) * 100) : 0;
          const isSelected = path.id === activePathId;
          const num = String(idx + 1).padStart(2, '0');
          const toneClass = BADGE_TONES[idx % BADGE_TONES.length];

          return (
            <button
              key={path.id}
              type="button"
              onClick={() => onSelectPath(path)}
              aria-pressed={isSelected}
              className={`group flex w-full cursor-pointer items-center gap-3 rounded-xl border p-3 text-left transition ${
                isSelected
                  ? 'border-[#7A1F24] bg-[#7A1F24]/[0.08] shadow-xs ring-1 ring-[#7A1F24]/20'
                  : 'border-[#EFE4CE] bg-white hover:border-[#D4BE98] hover:bg-[#FAF5EA]'
              }`}
            >
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold tabular-nums shadow-2xs ${toneClass}`}
              >
                {num}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <p
                    className={`truncate text-[13px] font-bold ${
                      isSelected ? 'text-[#7A1F24]' : 'text-[#2D1A10]'
                    }`}
                  >
                    {path.title}
                  </p>
                  {isPathOrTrackArchived(path) && (
                    <span className="shrink-0 rounded-full border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[9.5px] font-semibold text-amber-800 whitespace-nowrap">
                      {ARCHIVED_PATH_BADGE_LABEL}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-[11px] tabular-nums text-[#6E5D4C]">
                  {pDone}/{pLessons.length} bài đã hoàn thành · {pPct}%
                </p>
              </div>
              {isSelected ? (
                <ArrowRight size={14} className="shrink-0 text-[#7A1F24]" />
              ) : (
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#F4ECDC] text-[10px] font-bold tabular-nums text-[#6E5D4C]">
                  {num}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </aside>
  );
}

interface CurriculumThematicWorkspaceProps {
  readonly paths: LearningPathItem[];
  readonly selectedPathId: string | null;
  readonly loggedIn: boolean;
  readonly onSelectPath: (path: LearningPathItem) => void;
  readonly isCompleted: (lessonId: string) => boolean;
  readonly isEnrolled: (pathId: string) => boolean;
  readonly isQuizPassed: (quizId: string) => boolean;
  readonly bestQuizScores: Record<string, number>;
  readonly onEnroll: (pathId: string) => Promise<void>;
}

/**
 * Giao diện 2 cột riêng cho tab "Chuyên đề" (/chuong-trinh-hoc?tab=chuyen-de):
 * - Cột trái: Danh sách chuyên đề độc lập đánh số 01, 02, 03... (không khóa tuần tự).
 * - Cột phải: KPI chuyên đề + Banner hành động + Danh sách thẻ bài học 2 bước (Đọc bài -> Bài tập + Luyện thêm SM-2 & Mindmap AI).
 */
export function CurriculumThematicWorkspace({
  paths,
  selectedPathId,
  loggedIn,
  onSelectPath,
  isCompleted,
  isEnrolled,
  isQuizPassed,
  bestQuizScores,
  onEnroll,
}: CurriculumThematicWorkspaceProps) {
  const [showSyllabus, setShowSyllabus] = useState(false);

  const activePath = useMemo(
    () => paths.find((p) => p.id === selectedPathId) ?? paths[0] ?? null,
    [paths, selectedPathId],
  );
  const activeIndex = activePath ? paths.findIndex((p) => p.id === activePath.id) : 0;

  const entries = useMemo(
    () =>
      activePath
        ? flattenThematicLessons(activePath, isCompleted, isQuizPassed, bestQuizScores)
        : [],
    [activePath, isCompleted, isQuizPassed, bestQuizScores],
  );

  if (!paths.length || !activePath) {
    return (
      <div className="rounded-2xl border border-[#DFD1B8] bg-[#FFFDF8] p-12 text-center">
        <Sparkles className="mx-auto size-9 text-[#9A6E30]" />
        <h3 className="mt-3 font-[family-name:var(--font-heading)] text-lg font-bold text-[#2D1A10]">
          Chưa có chuyên đề nào phù hợp
        </h3>
        <p className="mt-1 text-sm text-[#6E5D4C]">
          Thử thay đổi từ khóa hoặc đặt lại bộ lọc phía trên.
        </p>
      </div>
    );
  }

  const doneCount = entries.filter(
    (e) => e.status.state === LessonProgressionStateEnum.COMPLETED,
  ).length;
  const pct = entries.length > 0 ? Math.round((doneCount / entries.length) * 100) : 0;
  const enrolled = isEnrolled(activePath.id);
  const nextLesson =
    entries.find((e) => e.status.state === LessonProgressionStateEnum.CURRENT_UNLOCKED) ??
    entries[0];

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[310px_minmax(0,1fr)] xl:grid-cols-[330px_minmax(0,1fr)]">
      <ThematicTopicSidebar
        paths={paths}
        activePathId={activePath.id}
        isCompleted={isCompleted}
        onSelectPath={onSelectPath}
      />

      <section className="rounded-2xl border border-[#DFD1B8] bg-[#FFFDF8] p-5 shadow-[0_8px_24px_rgba(61,32,20,0.06)] sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-[11px] font-bold tracking-[0.12em] text-[#6E5D4C] uppercase">
                CHỦ ĐỀ {String(activeIndex + 1).padStart(2, '0')} · {activePath.title}
              </p>
              {isPathOrTrackArchived(activePath) && (
                <span className="inline-flex items-center rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10.5px] font-semibold text-amber-800 whitespace-nowrap">
                  {ARCHIVED_PATH_BADGE_LABEL}
                </span>
              )}
            </div>
            <div className="inline-flex flex-wrap items-center divide-x divide-[#E5D7BC] rounded-xl border border-[#E5D7BC] bg-[#FAF5EA]">
              <div className="flex items-baseline gap-1.5 px-3.5 py-2">
                <strong className="text-base font-extrabold tabular-nums text-[#2D1A10]">
                  {doneCount}/{entries.length}
                </strong>
                <span className="text-xs font-medium text-[#6E5D4C]">bài học</span>
              </div>
              <div className="flex items-baseline gap-1.5 px-3.5 py-2">
                <strong className="text-base font-extrabold tabular-nums text-[#7A1F24]">
                  {pct}%
                </strong>
                <span className="text-xs font-medium text-[#6E5D4C]">tiến độ ★</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {loggedIn && !enrolled && !isPathOrTrackArchived(activePath) && (
              <button
                type="button"
                onClick={() => void onEnroll(activePath.id)}
                className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl bg-[#7A1F24] px-3.5 py-2 text-xs font-bold text-[#FFF8EC] transition hover:bg-[#61171B]"
              >
                <BookmarkPlus size={14} />
                <span>Ghi danh</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowSyllabus((prev) => !prev)}
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#DFD1B8] bg-[#FAF5EA] px-3.5 py-2 text-xs font-bold text-[#7A1F24] transition hover:bg-[#F2E7CF]"
            >
              <ListTree size={14} />
              <span>{showSyllabus ? 'Xem dạng thẻ bài' : 'Toàn bộ đề cương'}</span>
            </button>
          </div>
        </div>

        <ThematicActionBanner
          path={activePath}
          nextLesson={nextLesson}
          isQuizPassed={isQuizPassed}
          bestQuizScores={bestQuizScores}
        />

        <div className="mt-6">
          {showSyllabus ? (
            <HubSyllabus path={activePath} isCompleted={isCompleted} />
          ) : entries.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#6E5D4C]">
              Chuyên đề này chưa có bài học nào được xuất bản.
            </p>
          ) : (
            <div className="space-y-4">
              {entries.map((entry, idx) => (
                <ThematicLessonStepCard
                  key={entry.lesson.id}
                  entry={entry}
                  index={idx}
                  pathId={activePath.id}
                  coverFallback={activePath.coverImageUrl}
                />
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
