'use client';

import React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  ListTree,
  BookOpen,
  CheckCircle2,
  Lock,
  Unlock,
  ChevronRight,
  ArrowDown,
  Layers,
  BookmarkPlus,
  LogIn,
} from 'lucide-react';
import type { LearningPathItem } from '@/services/entities/learner.service';
import {
  DEFAULT_COVER_IMAGES,
  PUBLIC_CURRICULUM_ROUTES,
} from '../facades/usePublicCurriculumFacade';
import {
  HUB_BUTTON_BASE,
  HUB_BUTTON_VARIANTS,
  HubBadge,
  HubButton,
  HubProgress,
  pathLessons,
  pathTopics,
} from './hub/HubReaderParts';
import { isChapterQuizPassedByContext } from '../utils/chapter-progression.util';

interface CurriculumTrackRoadmapProps {
  paths: LearningPathItem[];
  selectedPathId: string | null;
  onSelectPath: (path: LearningPathItem) => void;
  isCompleted: (lessonId: string) => boolean;
  isEnrolled: (pathId: string) => boolean;
  isQuizPassed?: (quizId: string) => boolean;
  bestQuizScores?: Record<string, number>;
  onEnroll: (pathId: string) => Promise<void>;
  loggedIn: boolean;
  selectedTopicId?: string | null;
}

interface PrereqLockState {
  readonly isLockedByPrereq: boolean;
  readonly prereqPathTitle: string;
  readonly prereqNeedsExam: boolean;
}

interface RoadmapProgressContext {
  readonly isCompleted: (lessonId: string) => boolean;
  readonly isQuizPassed: (quizId: string) => boolean;
  readonly bestQuizScores?: Record<string, number>;
}

function areRequiredChapterQuizzesPassed(
  prereqFull: LearningPathItem,
  ctx: RoadmapProgressContext,
): boolean {
  return (prereqFull.chapters || []).every((ch) =>
    (ch.chapterQuizzes || [])
      .filter((cq) => cq.isRequired)
      .every((cq) => isChapterQuizPassedByContext(cq, ctx)),
  );
}

function resolvePrerequisiteLockState(
  path: LearningPathItem,
  paths: LearningPathItem[],
  ctx: RoadmapProgressContext,
): PrereqLockState {
  if (!path.prerequisitePath) {
    return { isLockedByPrereq: false, prereqPathTitle: '', prereqNeedsExam: false };
  }
  const prereqPathTitle = path.prerequisitePath.title;
  const prereqFull = paths.find((p) => p.id === path.prerequisitePathId);
  if (!prereqFull) {
    return { isLockedByPrereq: false, prereqPathTitle, prereqNeedsExam: false };
  }
  const prereqLessons = pathLessons(prereqFull);
  const prereqDone = prereqLessons.filter((l) => ctx.isCompleted(l.id)).length;
  const prereqCompleted = prereqLessons.length === 0 || prereqDone === prereqLessons.length;
  const unlockedRegularly = prereqCompleted && areRequiredChapterQuizzesPassed(prereqFull, ctx);
  const prereqExamPassed = Boolean(
    prereqFull.stageExamQuizId && ctx.isQuizPassed(prereqFull.stageExamQuizId),
  );
  if (unlockedRegularly || prereqExamPassed) {
    return { isLockedByPrereq: false, prereqPathTitle, prereqNeedsExam: false };
  }
  return {
    isLockedByPrereq: true,
    prereqPathTitle,
    prereqNeedsExam: Boolean(prereqFull.stageExamQuizId),
  };
}

function StageIndexNode({
  idx,
  isDone,
  isLockedByPrereq,
  isSelected,
}: {
  readonly idx: number;
  readonly isDone: boolean;
  readonly isLockedByPrereq: boolean;
  readonly isSelected: boolean;
}) {
  const toneClass = isDone
    ? 'border-emerald-600 bg-emerald-600 text-white shadow-emerald-600/20'
    : isLockedByPrereq
      ? 'border-lh-line bg-lh-surface-2 text-lh-muted'
      : isSelected
        ? 'border-lh-brand bg-lh-brand text-white shadow-lh-brand/20 ring-4 ring-lh-brand/15'
        : 'border-lh-brand/40 bg-lh-surface text-lh-brand';

  return (
    <div
      className={`relative z-10 grid size-12 shrink-0 place-items-center rounded-2xl border-2 font-bold shadow-md transition sm:size-14 ${toneClass}`}
    >
      {isDone ? (
        <CheckCircle2 className="size-6" />
      ) : isLockedByPrereq ? (
        <Lock className="size-5" />
      ) : (
        <span className="text-base sm:text-lg">0{idx + 1}</span>
      )}
    </div>
  );
}

function StagePrereqBanner({ lockState }: { readonly lockState: PrereqLockState }) {
  if (!lockState.prereqPathTitle) return null;
  const { isLockedByPrereq, prereqPathTitle, prereqNeedsExam } = lockState;

  return (
    <div
      className={`mt-3 inline-flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-medium ${
        isLockedByPrereq
          ? 'border border-amber-300 bg-amber-50 text-amber-900'
          : 'border border-emerald-200 bg-emerald-50 text-emerald-800'
      }`}
    >
      {isLockedByPrereq ? (
        <>
          <Lock className="size-3.5 shrink-0 text-amber-700" />
          <span>
            {prereqNeedsExam ? (
              <>
                Cần vượt qua <strong>bài kiểm tra cuối chặng</strong> của{' '}
                <strong className="font-bold underline">{prereqPathTitle}</strong>
              </>
            ) : (
              <>
                Yêu cầu tiên quyết: Hoàn thành khóa{' '}
                <strong className="font-bold underline">{prereqPathTitle}</strong>
              </>
            )}
          </span>
        </>
      ) : (
        <>
          <Unlock className="size-3.5 shrink-0 text-emerald-600" />
          <span>
            Đã mở khóa (Kế thừa từ: <strong>{prereqPathTitle}</strong>)
          </span>
        </>
      )}
    </div>
  );
}

function StageExamRow({
  stageExamQuiz,
  stageExamPassed,
  stageExamPassScore,
  isLockedByPrereq,
}: {
  readonly stageExamQuiz: NonNullable<LearningPathItem['stageExamQuiz']>;
  readonly stageExamPassed: boolean;
  readonly stageExamPassScore: number;
  readonly isLockedByPrereq: boolean;
}) {
  return (
    <div
      className={`mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
        stageExamPassed
          ? 'border-emerald-200 bg-emerald-50/80 text-emerald-900'
          : 'border-indigo-200 bg-indigo-50/70 text-indigo-950'
      }`}
    >
      <div className="flex items-center gap-2 font-medium">
        {stageExamPassed ? (
          <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />
        ) : (
          <Layers className="size-4 shrink-0 text-indigo-600" />
        )}
        <span>
          {stageExamPassed ? 'Đã vượt qua kiểm tra cuối chặng: ' : 'Kiểm tra cuối chặng: '}
          <strong>{stageExamQuiz.title || 'Stage Exam'}</strong>
          {!stageExamPassed && ` (đạt ≥ ${stageExamPassScore}%)`}
        </span>
      </div>
      {!stageExamPassed &&
        (isLockedByPrereq ? (
          <span className="inline-flex items-center gap-1 rounded-lg bg-slate-200/80 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
            <Lock className="size-3" /> Chưa mở khóa
          </span>
        ) : (
          <Link
            href={`/luyen-tap?quizId=${encodeURIComponent(stageExamQuiz.id)}`}
            className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-indigo-700"
          >
            Làm bài thi <ChevronRight className="size-3.5" />
          </Link>
        ))}
    </div>
  );
}

function StagePrimaryAction({
  pathId,
  loggedIn,
  enrolled,
  lockState,
  completedCount,
  nextLessonSlug,
  onEnroll,
}: {
  readonly pathId: string;
  readonly loggedIn: boolean;
  readonly enrolled: boolean;
  readonly lockState: PrereqLockState;
  readonly completedCount: number;
  readonly nextLessonSlug: string | null;
  readonly onEnroll: (pathId: string) => Promise<void>;
}) {
  if (!loggedIn) {
    return (
      <Link
        href={`/login?redirect=${encodeURIComponent(`${PUBLIC_CURRICULUM_ROUTES.CURRICULUM}?pathId=${pathId}`)}`}
        className={`${HUB_BUTTON_BASE} ${HUB_BUTTON_VARIANTS.outline}`}
      >
        <LogIn className="size-4" /> Đăng nhập để học
      </Link>
    );
  }
  if (!enrolled) {
    if (lockState.isLockedByPrereq) {
      return (
        <span
          aria-disabled="true"
          className="inline-flex items-center gap-1.5 rounded-xl border border-lh-line bg-lh-surface-2 px-3.5 py-2 text-xs font-semibold text-lh-muted cursor-not-allowed"
        >
          <Lock className="size-3.5" />
          {lockState.prereqNeedsExam ? 'Đậu bài thi chặng trước để mở' : 'Hoàn thành chặng trước để mở'}
        </span>
      );
    }
    return (
      <HubButton onClick={() => void onEnroll(pathId).catch(() => {})}>
        <BookmarkPlus className="size-4" /> Đăng ký học
      </HubButton>
    );
  }
  if (!nextLessonSlug) return null;
  return (
    <Link
      href={PUBLIC_CURRICULUM_ROUTES.LESSON_DETAIL(nextLessonSlug, pathId)}
      className={`${HUB_BUTTON_BASE} ${HUB_BUTTON_VARIANTS.primary}`}
    >
      {completedCount > 0 ? 'Học tiếp' : 'Bắt đầu học'} <ChevronRight className="size-4" />
    </Link>
  );
}

function resolveRoadmapProgressText(
  enrolled: boolean,
  completedCount: number,
  totalLessons: number,
): string {
  if (!enrolled) return 'Chưa đăng ký';
  if (completedCount > 0) return `Đã hoàn thành ${completedCount}/${totalLessons} bài`;
  return 'Đã đăng ký · Chưa bắt đầu';
}

function TrackRoadmapStageItem({
  path,
  idx,
  totalPaths,
  allPaths,
  isSelected,
  enrolled,
  loggedIn,
  selectedTopicId,
  progressCtx,
  onSelectPath,
  onEnroll,
}: {
  readonly path: LearningPathItem;
  readonly idx: number;
  readonly totalPaths: number;
  readonly allPaths: LearningPathItem[];
  readonly isSelected: boolean;
  readonly enrolled: boolean;
  readonly loggedIn: boolean;
  readonly selectedTopicId?: string | null;
  readonly progressCtx: RoadmapProgressContext;
  readonly onSelectPath: (path: LearningPathItem) => void;
  readonly onEnroll: (pathId: string) => Promise<void>;
}) {
  const lessons = pathLessons(path);
  const completedCount = lessons.filter((l) => progressCtx.isCompleted(l.id)).length;
  const percent = lessons.length ? Math.round((completedCount / lessons.length) * 100) : 0;
  const isDone = lessons.length > 0 && completedCount === lessons.length;
  const lockState = resolvePrerequisiteLockState(path, allPaths, progressCtx);
  const hasStageExam = Boolean(path.stageExamQuizId && path.stageExamQuiz);
  const stageExamPassed = !path.stageExamQuizId || progressCtx.isQuizPassed(path.stageExamQuizId);
  const stageExamPassScore = path.stageExamPassScore ?? path.stageExamQuiz?.passingScorePercent ?? 70;
  const nextLesson = lessons.find((l) => !progressCtx.isCompleted(l.id)) ?? lessons[0] ?? null;
  const topics = pathTopics(path);

  return (
    <div className="relative">
      <div className="flex items-start gap-4 sm:gap-6">
        <StageIndexNode
          idx={idx}
          isDone={isDone}
          isLockedByPrereq={lockState.isLockedByPrereq}
          isSelected={isSelected}
        />

        <motion.article
          layout
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className={`flex-1 overflow-hidden rounded-2xl border bg-lh-surface shadow-lh-card transition hover:shadow-lh-card-hover ${
            isSelected ? 'border-lh-brand/60 ring-2 ring-lh-brand/15' : 'border-lh-line'
          }`}
        >
          <div className="grid gap-4 md:grid-cols-[260px_minmax(0,1fr)]">
            <div className="relative aspect-[16/10] overflow-hidden md:aspect-auto md:h-full">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={path.coverImageUrl || DEFAULT_COVER_IMAGES[idx % DEFAULT_COVER_IMAGES.length]}
                alt=""
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
              <div className="absolute left-3 top-3 flex gap-1.5">
                <HubBadge tone="brand">Chặng 0{idx + 1}</HubBadge>
                {path.isSequential && <HubBadge tone="neutral">Học tuần tự</HubBadge>}
              </div>
              <div className="absolute bottom-3 left-3 flex items-center gap-2 text-xs font-semibold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">
                <ListTree className="size-3.5" /> {(path.chapters || []).length} chương
                <span>•</span>
                <BookOpen className="size-3.5" /> {lessons.length} bài
              </div>
            </div>

            <div className="flex flex-col p-5 md:pl-2">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5 mb-1">
                    {topics.length > 0 ? (
                      topics.map((top) => (
                        <span
                          key={top.id}
                          className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide transition ${
                            selectedTopicId === top.id
                              ? 'bg-lh-brand text-white shadow-2xs'
                              : 'bg-lh-brand/10 text-lh-brand hover:bg-lh-brand/15'
                          }`}
                        >
                          {top.name}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs font-bold uppercase tracking-wider text-lh-brand">
                        Tiến trình lịch sử
                      </span>
                    )}
                  </div>
                  <h3 className="mt-1 font-[family-name:var(--font-heading)] text-xl font-bold leading-snug text-lh-ink">
                    {path.title}
                  </h3>
                </div>
                {isDone && (
                  <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">
                    ✓ Đã hoàn thành
                  </span>
                )}
              </div>

              {path.description && (
                <p className="mt-2 line-clamp-2 text-sm leading-6 text-lh-muted">{path.description}</p>
              )}

              <StagePrereqBanner lockState={lockState} />

              <div className="mt-4">
                <div className="mb-1.5 flex justify-between text-xs font-semibold text-lh-ink">
                  <span>{resolveRoadmapProgressText(enrolled, completedCount, lessons.length)}</span>
                  <span className="font-bold text-lh-brand">{percent}%</span>
                </div>
                <HubProgress value={percent} />
              </div>

              {hasStageExam && path.stageExamQuiz && (
                <StageExamRow
                  stageExamQuiz={path.stageExamQuiz}
                  stageExamPassed={stageExamPassed}
                  stageExamPassScore={stageExamPassScore}
                  isLockedByPrereq={lockState.isLockedByPrereq}
                />
              )}

              <div className="mt-5 flex flex-wrap items-center gap-2 pt-2">
                <StagePrimaryAction
                  pathId={path.id}
                  loggedIn={loggedIn}
                  enrolled={enrolled}
                  lockState={lockState}
                  completedCount={completedCount}
                  nextLessonSlug={nextLesson?.slug ?? null}
                  onEnroll={onEnroll}
                />

                <HubButton variant={isSelected ? 'secondary' : 'ghost'} onClick={() => onSelectPath(path)}>
                  <ListTree className="size-4" />
                  {isSelected ? 'Đang xem đề cương' : 'Xem đề cương'}
                </HubButton>
              </div>
            </div>
          </div>
        </motion.article>
      </div>

      {idx < totalPaths - 1 && (
        <div className="my-2 ml-5 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-lh-muted sm:ml-7">
          <div className="grid size-6 place-items-center rounded-full bg-lh-surface-2 text-lh-brand">
            <ArrowDown className="size-3.5" />
          </div>
          <span>Tiếp nối chặng 0{idx + 2}</span>
        </div>
      )}
    </div>
  );
}

export function CurriculumTrackRoadmap({
  paths,
  selectedPathId,
  onSelectPath,
  isCompleted,
  isEnrolled,
  isQuizPassed = () => false,
  bestQuizScores,
  onEnroll,
  loggedIn,
  selectedTopicId,
}: CurriculumTrackRoadmapProps) {
  if (!paths.length) {
    return (
      <div className="rounded-2xl border border-lh-line bg-lh-surface p-12 text-center">
        <Layers className="mx-auto size-10 text-lh-muted" />
        <h3 className="mt-3 font-[family-name:var(--font-heading)] text-lg font-bold text-lh-ink">
          Không tìm thấy lộ trình tiến trình lịch sử
        </h3>
        <p className="mt-1 text-sm text-lh-muted">
          Thử thay đổi từ khóa hoặc đặt lại bộ lọc chủ đề.
        </p>
      </div>
    );
  }

  const progressCtx: RoadmapProgressContext = { isCompleted, isQuizPassed, bestQuizScores };

  return (
    <div className="relative mx-auto max-w-4xl py-4">
      <div className="absolute left-8 top-12 bottom-12 hidden w-0.5 bg-gradient-to-b from-lh-brand/40 via-lh-gold/40 to-lh-line sm:block md:left-12" />

      <div className="space-y-8">
        {paths.map((path, idx) => (
          <TrackRoadmapStageItem
            key={path.id}
            path={path}
            idx={idx}
            totalPaths={paths.length}
            allPaths={paths}
            isSelected={selectedPathId === path.id}
            enrolled={isEnrolled(path.id)}
            loggedIn={loggedIn}
            selectedTopicId={selectedTopicId}
            progressCtx={progressCtx}
            onSelectPath={onSelectPath}
            onEnroll={onEnroll}
          />
        ))}
      </div>
    </div>
  );
}
