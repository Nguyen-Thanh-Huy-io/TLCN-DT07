'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookmarkPlus,
  CheckCircle2,
  ListTree,
  Lock,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { LessonProgressionStateEnum } from '@/constants/enums';
import { RemoteImage } from '@/components/common/CommonUi';
import type { LearningPathItem } from '@/services/entities/learner.service';
import {
  ARCHIVED_PATH_BADGE_LABEL,
  DEFAULT_COVER_IMAGES,
  PUBLIC_CURRICULUM_ROUTES,
  isPathOrTrackArchived,
  publishedChapterLessons,
} from '../facades/usePublicCurriculumFacade';
import {
  DEFAULT_CHAPTER_QUIZ_PASS_SCORE,
  evaluatePathJourney,
  isChapterQuizPassedByContext,
  readBestQuizScore,
  type EvaluatedJourneyLesson,
  type EvaluatedJourneyQuiz,
} from '../utils/chapter-progression.util';
import type { CurriculumTrackGroup } from '../utils/curriculum-track.util';
import { CurriculumTrackCarouselSelector } from './CurriculumTrackCarouselSelector';
import { ZigZagChapterQuizNode } from './CurriculumZigZagQuizNode';
import { HubSyllabus, pathLessons } from './hub/HubReaderParts';

enum StageNodeKind {
  LESSON = 'LESSON',
  CHAPTER_QUIZ = 'CHAPTER_QUIZ',
}

interface FlattenedStageLesson {
  readonly kind: StageNodeKind.LESSON;
  readonly lessonOrder: number;
  readonly lesson: {
    readonly id: string;
    readonly title: string;
    readonly slug: string;
    readonly thumbnailUrl?: string | null;
  };
  readonly chapterTitle: string;
  readonly status: EvaluatedJourneyLesson;
}

interface FlattenedStageQuiz {
  readonly kind: StageNodeKind.CHAPTER_QUIZ;
  readonly quiz: EvaluatedJourneyQuiz;
  readonly chapterTitle: string;
}

type FlattenedStageNode = FlattenedStageLesson | FlattenedStageQuiz;

function isStageExamPassedForPath(
  path: LearningPathItem,
  isQuizPassed: (id: string) => boolean,
  bestQuizScores: Record<string, number>,
): boolean {
  if (!path.stageExamQuizId) return false;
  const passScore =
    path.stageExamPassScore ??
    path.stageExamQuiz?.passingScorePercent ??
    DEFAULT_CHAPTER_QUIZ_PASS_SCORE;
  const bestScore = readBestQuizScore(bestQuizScores, path.stageExamQuizId);
  return (bestScore !== null && bestScore >= passScore) || isQuizPassed(path.stageExamQuizId);
}

function isStageLockedByPrereq(
  path: LearningPathItem,
  allPaths: LearningPathItem[],
  isCompleted: (id: string) => boolean,
  isQuizPassed: (id: string) => boolean,
  bestQuizScores: Record<string, number>,
): boolean {
  if (!path.prerequisitePathId) return false;
  const prereq = allPaths.find((p) => p.id === path.prerequisitePathId);
  if (!prereq) return false;

  // Luật vượt cấp (OR): mở khóa chặng sau nếu (1) học xong 100% bài + đề chương bắt buộc HOẶC (2) đậu bài vượt cấp chặng trước.
  const prereqLessons = pathLessons(prereq);
  const prereqDone = prereqLessons.filter((l) => isCompleted(l.id)).length;
  const lessonsOk = prereqLessons.length === 0 || prereqDone === prereqLessons.length;
  const quizzesOk = (prereq.chapters || []).every((ch) =>
    (ch.chapterQuizzes || [])
      .filter((cq) => cq.isRequired)
      .every((cq) =>
        isChapterQuizPassedByContext(cq, { isCompleted, isQuizPassed, bestQuizScores }),
      ),
  );
  const completedRegularly = lessonsOk && quizzesOk;
  const passedSkipExam =
    Boolean(prereq.stageExamQuizId) &&
    isStageExamPassedForPath(prereq, isQuizPassed, bestQuizScores);
  return !(completedRegularly || passedSkipExam);
}

interface ChapterStageGroup {
  readonly chapterId: string;
  readonly chapterNumber: number;
  readonly chapterTitle: string;
  readonly lessonsCount: number;
  readonly doneCount: number;
  readonly nodes: FlattenedStageNode[];
}

function buildChapterStageGroups(
  path: LearningPathItem,
  isCompleted: (id: string) => boolean,
  isQuizPassed: (id: string) => boolean,
  bestQuizScores: Record<string, number>,
): ChapterStageGroup[] {
  const journeyMap = evaluatePathJourney(path, {
    isCompleted,
    isQuizPassed,
    bestQuizScores,
  });
  const groups: ChapterStageGroup[] = [];
  const chapters = path.chapters || [];
  for (let cIdx = 0; cIdx < chapters.length; cIdx += 1) {
    const ch = chapters[cIdx];
    const chEval = journeyMap.get(ch.id);
    const nodes: FlattenedStageNode[] = [];
    let lessonOrder = 0;
    let doneCount = 0;
    for (const cl of publishedChapterLessons(ch)) {
      lessonOrder += 1;
      const status: EvaluatedJourneyLesson = chEval?.lessons.get(cl.lesson.id) ?? {
        lessonId: cl.lesson.id,
        state: LessonProgressionStateEnum.CURRENT_UNLOCKED,
      };
      if (status.state === LessonProgressionStateEnum.COMPLETED) {
        doneCount += 1;
      }
      nodes.push({
        kind: StageNodeKind.LESSON,
        lessonOrder,
        lesson: cl.lesson,
        chapterTitle: ch.title,
        status,
      });
    }
    for (const quiz of chEval?.quizzes ?? []) {
      nodes.push({
        kind: StageNodeKind.CHAPTER_QUIZ,
        quiz,
        chapterTitle: ch.title,
      });
    }
    if (nodes.length > 0) {
      groups.push({
        chapterId: ch.id,
        chapterNumber: cIdx + 1,
        chapterTitle: ch.title,
        lessonsCount: lessonOrder,
        doneCount,
        nodes,
      });
    }
  }
  return groups;
}

function LessonStatusCaption({
  isLocked,
  isCompleted,
  stageLocked,
  lockedReason,
}: {
  readonly isLocked: boolean;
  readonly isCompleted: boolean;
  readonly stageLocked: boolean;
  readonly lockedReason?: string;
}) {
  if (isLocked) {
    const reason = stageLocked
      ? 'Chưa mở khóa'
      : lockedReason || 'Hoàn thành bài trước để mở';
    return (
      <span className="inline-flex items-center gap-1.5 text-[#7A6B57]">
        <Lock size={13} className="shrink-0" />
        <span className="line-clamp-2">{reason}</span>
      </span>
    );
  }
  if (isCompleted) {
    return (
      <span className="inline-flex items-center gap-1.5 text-emerald-700">
        <CheckCircle2 size={14} />
        <span>Đã hoàn thành · Xem lại →</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-[#7A1F24]">
      <span>Xem thông tin bài học</span>
      <ArrowRight size={14} />
    </span>
  );
}

function ZigZagLessonNode({
  item,
  index,
  isLast,
  pathId,
  stageCoverUrl,
  stageLocked,
  unlockedBySkipExam,
}: {
  readonly item: FlattenedStageLesson;
  readonly index: number;
  readonly isLast: boolean;
  readonly pathId: string;
  readonly stageCoverUrl?: string | null;
  readonly stageLocked: boolean;
  readonly unlockedBySkipExam: boolean;
}) {
  const isLeftCircle = index % 2 === 0;
  const numLabel = String(item.lessonOrder).padStart(2, '0');
  const isCompleted = item.status.state === LessonProgressionStateEnum.COMPLETED;
  const isLocked =
    stageLocked ||
    (!unlockedBySkipExam && item.status.state === LessonProgressionStateEnum.LOCKED_PREREQUISITE);
  const href = PUBLIC_CURRICULUM_ROUTES.LESSON_DETAIL(item.lesson.slug, pathId);
  const thumbSrc =
    item.lesson.thumbnailUrl ||
    stageCoverUrl ||
    DEFAULT_COVER_IMAGES[index % DEFAULT_COVER_IMAGES.length];

  const circleEl = (
    <div
      className={`relative z-10 flex h-[74px] w-[74px] shrink-0 flex-col items-center justify-center rounded-full border-2 transition sm:h-[82px] sm:w-[82px] ${
        isCompleted
          ? 'border-emerald-600 bg-emerald-50 text-emerald-700 shadow-xs'
          : isLocked
            ? 'border-[#D8CBB3] bg-[#F5EFE2] text-[#7A6B57]'
            : 'border-[#7A1F24] bg-[#FFFDF8] text-[#7A1F24] shadow-[0_6px_18px_rgba(122,31,36,0.16)] ring-4 ring-[#7A1F24]/10'
      }`}
    >
      {isCompleted ? (
        <>
          <CheckCircle2 size={20} className="text-emerald-600" />
          <span className="mt-0.5 text-[11px] font-extrabold tabular-nums">{numLabel}</span>
        </>
      ) : (
        <span className="text-lg font-extrabold tabular-nums leading-none">{numLabel}</span>
      )}
    </div>
  );

  const cardInner = (
    <div
      className={`group flex w-full items-stretch gap-4 overflow-hidden rounded-2xl border p-3.5 transition sm:gap-5 sm:p-4.5 ${
        isLocked
          ? 'border-[#E6DAC4] bg-[#FAF6EC]/85 opacity-85'
          : isCompleted
            ? 'border-emerald-300/80 bg-white hover:border-emerald-500 hover:shadow-md'
            : 'border-[#DECBA9] bg-white shadow-xs hover:-translate-y-0.5 hover:border-[#7A1F24]/55 hover:shadow-md'
      }`}
    >
      {/* Ảnh minh họa bài học / chương */}
      <div className="relative h-28 w-32 shrink-0 overflow-hidden rounded-xl border border-[#E6DAC2] bg-[#F3E9D4] sm:h-32 sm:w-48">
        <RemoteImage
          src={thumbSrc}
          alt={item.lesson.title}
          loading="lazy"
          className={`h-full w-full object-cover transition-transform duration-300 ${
            isLocked ? 'grayscale-[55%] opacity-75' : 'group-hover:scale-105'
          }`}
        />
        {isLocked && (
          <span
            aria-hidden="true"
            className="absolute inset-0 flex items-center justify-center bg-black/25"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-black/55 text-[#FFF8EC]">
              <Lock size={14} />
            </span>
          </span>
        )}
        {isCompleted && !isLocked && (
          <span
            aria-hidden="true"
            className="absolute top-2 left-2 flex h-6 w-6 items-center justify-center rounded-full bg-emerald-600 text-white shadow-xs"
          >
            <CheckCircle2 size={13} />
          </span>
        )}
      </div>

      {/* Nội dung chữ bài học */}
      <div className="flex min-w-0 flex-1 flex-col justify-between py-0.5">
        <div>
          <p className="line-clamp-1 text-[11px] font-extrabold tracking-[0.08em] text-[#9A6E30] uppercase">
            {item.chapterTitle}
          </p>
          <h4 className="mt-1.5 line-clamp-2 font-[family-name:var(--font-heading)] text-base leading-snug font-bold text-[#2D1A10] sm:text-lg">
            {item.lesson.title}
          </h4>
        </div>
        <div className="mt-3 flex items-center gap-1.5 text-[13px] font-semibold">
          <LessonStatusCaption
            isLocked={isLocked}
            isCompleted={isCompleted}
            stageLocked={stageLocked}
            lockedReason={item.status.lockedReason}
          />
        </div>
      </div>
    </div>
  );

  const cardEl = isLocked ? (
    <div className="min-w-0 flex-1">{cardInner}</div>
  ) : (
    <Link href={href} className="block min-w-0 flex-1">
      {cardInner}
    </Link>
  );

  return (
    <div className="relative">
      {/* Hàng bài học Zig-Zag rộng toàn khung (chẵn: vòng tròn trái - thẻ phải; lẻ: thẻ trái - vòng tròn phải) */}
      <div
        className={`relative z-10 flex items-center gap-3 md:gap-0 ${
          isLeftCircle ? 'flex-row' : 'flex-row md:flex-row-reverse'
        }`}
      >
        <div className="flex shrink-0 items-center justify-center md:w-[116px]">{circleEl}</div>

        {/* Đường nối ngang đứt nét giữa vòng tròn và thẻ */}
        <div
          aria-hidden="true"
          className="hidden w-14 shrink-0 items-center md:flex"
        >
          <div className="h-px w-full border-t-2 border-dashed border-[#CBB997]" />
        </div>

        <div className="min-w-0 flex-1">{cardEl}</div>
      </div>

      {/* Đường nối đứt nét dẫn xuống bài tiếp theo (tạo hình chữ S / Zig-Zag trên desktop) */}
      {!isLast && (
        <div
          aria-hidden="true"
          className={`hidden h-11 md:flex ${
            isLeftCircle ? 'justify-end pr-[58px]' : 'justify-start pl-[58px]'
          }`}
        >
          <div className="h-full w-px border-r-2 border-dashed border-[#CBB997]" />
        </div>
      )}
    </div>
  );
}

interface CurriculumZigZagWorkspaceProps {
  readonly tracks: CurriculumTrackGroup[];
  readonly activeTrackId: string | null;
  readonly paths: LearningPathItem[];
  readonly selectedPathId: string | null;
  readonly loggedIn: boolean;
  readonly onSelectTrack: (trackId: string) => void;
  readonly onSelectPath: (path: LearningPathItem) => void;
  readonly isCompleted: (lessonId: string) => boolean;
  readonly isEnrolled: (pathId: string) => boolean;
  readonly isQuizPassed: (quizId: string) => boolean;
  readonly bestQuizScores: Record<string, number>;
  readonly onEnroll: (pathId: string) => Promise<void>;
  readonly sidebarEyebrow?: string;
  readonly sidebarTitle?: string;
  readonly sidebarSubtitle?: string;
  readonly stageCodePrefix?: string;
  readonly stageUnitLabel?: string;
}

function StageExamStatusPill({
  passed,
  bestScore,
}: {
  readonly passed: boolean;
  readonly bestScore: number | null;
}) {
  if (passed) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300/45 bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-bold text-emerald-100">
        <CheckCircle2 size={12} />
        <span>{bestScore !== null ? `Đã đạt · Cao nhất ${bestScore}%` : 'Đã vượt cấp'}</span>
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

function resolveStageBannerDescription(
  stageExam: LearningPathItem['stageExamQuiz'] | null,
  stageExamPassed: boolean,
  stageIndex: number,
  stageExamPassScore: number,
  fallbackDescription?: string | null,
): string {
  if (!stageExam) {
    return (
      fallbackDescription ||
      'Khám phá lần lượt các bài học lịch sử theo trình tự trực quan bên dưới.'
    );
  }
  if (stageExamPassed) {
    return `Bạn đã vượt cấp Chặng ${stageIndex + 1} · Toàn bộ bài học trong chặng và chặng tiếp theo đã được mở khóa.`;
  }
  return `${stageExam.title} · Đạt từ ${stageExamPassScore}% để vượt cấp và mở khóa ngay chặng tiếp theo.`;
}

function StageExamBannerHeader({
  stageLocked,
  stageIndex,
  stageExam,
  stageExamPassed,
  stageExamBestScore,
  stageExamPassScore,
  prereqPathTitle,
  fallbackDescription,
}: {
  readonly stageLocked: boolean;
  readonly stageIndex: number;
  readonly stageExam: NonNullable<LearningPathItem['stageExamQuiz']> | null;
  readonly stageExamPassed: boolean;
  readonly stageExamBestScore: number | null;
  readonly stageExamPassScore: number;
  readonly prereqPathTitle: string | null;
  readonly fallbackDescription: string | null | undefined;
}) {
  const heading = stageLocked
    ? `Chặng ${stageIndex + 1} đang khóa`
    : stageExam
      ? `Kiểm tra kiến thức Chặng ${stageIndex + 1}`
      : `Bắt đầu hành trình Chặng ${stageIndex + 1}`;

  const lockedMessage = prereqPathTitle
    ? `Hoàn thành toàn bộ bài học hoặc đậu bài vượt cấp của "${prereqPathTitle}" để mở khóa chặng này.`
    : 'Hoàn thành chặng tiên quyết trước đó để mở khóa nội dung và bài thi của chặng này.';

  return (
    <div className="min-w-0 space-y-1">
      <div className="flex flex-wrap items-center gap-2">
        {stageLocked ? (
          <Lock size={16} className="shrink-0 text-[#E7C77E]" />
        ) : (
          <Trophy size={16} className="shrink-0 text-[#E7C77E]" />
        )}
        <h4 className="font-[family-name:var(--font-heading)] text-base font-extrabold sm:text-lg">
          {heading}
        </h4>
        {stageExam && !stageLocked && (
          <StageExamStatusPill passed={stageExamPassed} bestScore={stageExamBestScore} />
        )}
      </div>
      <p className="text-xs leading-relaxed text-[#F5EEDC]/85 sm:text-[13px]">
        {stageLocked
          ? lockedMessage
          : resolveStageBannerDescription(
              stageExam,
              stageExamPassed,
              stageIndex,
              stageExamPassScore,
              fallbackDescription,
            )}
      </p>
    </div>
  );
}

function StageExamBannerActions({
  activePathId,
  stageIndex,
  stageLocked,
  prereqPath,
  nextStagePath,
  stageExam,
  stageExamPassed,
  nextUnlockedLesson,
  onSelectPath,
}: {
  readonly activePathId: string;
  readonly stageIndex: number;
  readonly stageLocked: boolean;
  readonly prereqPath: LearningPathItem | null;
  readonly nextStagePath: LearningPathItem | null;
  readonly stageExam: NonNullable<LearningPathItem['stageExamQuiz']> | null;
  readonly stageExamPassed: boolean;
  readonly nextUnlockedLesson: FlattenedStageLesson | undefined;
  readonly onSelectPath: (path: LearningPathItem) => void;
}) {
  if (stageLocked) {
    return (
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        {prereqPath ? (
          <button
            type="button"
            onClick={() => onSelectPath(prereqPath)}
            className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-full border border-[#F5DEC0]/45 bg-[#FFF8EC] px-5 py-2.5 text-xs font-extrabold text-[#5C1218] shadow-xs transition hover:bg-[#F7E9CE]"
          >
            <span>Quay về chặng trước để mở khóa</span>
            <ArrowRight size={14} />
          </button>
        ) : (
          <span className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-4 py-2 text-xs font-bold text-[#F5EEDC]">
            <Lock size={13} /> Chưa mở khóa
          </span>
        )}
      </div>
    );
  }

  if (stageExam) {
    return (
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        {stageExamPassed && nextStagePath && (
          <button
            type="button"
            onClick={() => onSelectPath(nextStagePath)}
            className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-full border border-[#F5DEC0]/45 bg-[#FFF8EC] px-5 py-2.5 text-xs font-extrabold text-[#5C1218] shadow-xs transition hover:bg-[#F7E9CE]"
          >
            <span>Sang Chặng {stageIndex + 2}</span>
            <ArrowRight size={14} />
          </button>
        )}
        <Link
          href={`/luyen-tap?quizId=${stageExam.id}&returnTo=${encodeURIComponent(`${PUBLIC_CURRICULUM_ROUTES.CURRICULUM}?tab=lo-trinh&pathId=${activePathId}`)}`}
          className={`inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-full px-5 py-2.5 text-xs font-extrabold transition ${
            stageExamPassed && nextStagePath
              ? 'border border-[#F5DEC0]/40 bg-white/10 text-[#FFF8EC] hover:bg-white/20'
              : 'border border-[#F5DEC0]/45 bg-[#FFF8EC] text-[#5C1218] shadow-xs hover:bg-[#F7E9CE]'
          }`}
        >
          <span>{stageExamPassed ? 'Làm lại bài vượt cấp' : 'Làm bài vượt cấp'}</span>
          <ArrowRight size={14} />
        </Link>
      </div>
    );
  }

  if (!nextUnlockedLesson) return null;
  return (
    <Link
      href={PUBLIC_CURRICULUM_ROUTES.LESSON_DETAIL(nextUnlockedLesson.lesson.slug, activePathId)}
      className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-full border border-[#F5DEC0]/45 bg-[#FFF8EC] px-5 py-2.5 text-xs font-extrabold text-[#5C1218] shadow-xs transition hover:bg-[#F7E9CE]"
    >
      <span>Học bài tiếp theo</span>
      <ArrowRight size={14} />
    </Link>
  );
}

function StageExamHeroBanner({
  activePath,
  stageIndex,
  stageLocked,
  prereqPath,
  nextStagePath,
  onSelectPath,
  nextUnlockedLesson,
  isQuizPassed,
  bestQuizScores,
}: {
  readonly activePath: LearningPathItem;
  readonly stageIndex: number;
  readonly stageLocked: boolean;
  readonly prereqPath: LearningPathItem | null;
  readonly nextStagePath: LearningPathItem | null;
  readonly onSelectPath: (path: LearningPathItem) => void;
  readonly nextUnlockedLesson: FlattenedStageLesson | undefined;
  readonly isQuizPassed: (quizId: string) => boolean;
  readonly bestQuizScores: Record<string, number>;
}) {
  const stageExam =
    activePath.stageExamQuizId && activePath.stageExamQuiz ? activePath.stageExamQuiz : null;
  const stageExamPassScore =
    activePath.stageExamPassScore ??
    stageExam?.passingScorePercent ??
    DEFAULT_CHAPTER_QUIZ_PASS_SCORE;
  const stageExamBestScore = stageExam ? readBestQuizScore(bestQuizScores, stageExam.id) : null;
  const stageExamPassed = isStageExamPassedForPath(activePath, isQuizPassed, bestQuizScores);

  return (
    <div className="mt-5 flex flex-col justify-between gap-4 rounded-2xl border border-[#7A1F24]/25 bg-gradient-to-r from-[#7A1F24] via-[#6A181D] to-[#561216] p-5 text-[#FFF8EC] shadow-[0_10px_28px_rgba(122,31,36,0.18)] sm:flex-row sm:items-center">
      <StageExamBannerHeader
        stageLocked={stageLocked}
        stageIndex={stageIndex}
        stageExam={stageExam}
        stageExamPassed={stageExamPassed}
        stageExamBestScore={stageExamBestScore}
        stageExamPassScore={stageExamPassScore}
        prereqPathTitle={prereqPath?.title ?? null}
        fallbackDescription={activePath.description}
      />
      <StageExamBannerActions
        activePathId={activePath.id}
        stageIndex={stageIndex}
        stageLocked={stageLocked}
        prereqPath={prereqPath}
        nextStagePath={nextStagePath}
        stageExam={stageExam}
        stageExamPassed={stageExamPassed}
        nextUnlockedLesson={nextUnlockedLesson}
        onSelectPath={onSelectPath}
      />
    </div>
  );
}

/**
 * Giao diện Chương trình học 2 cột + Lộ trình bài học Zig-Zag (01 -> 02 -> 03 -> 04)
 * đồng bộ tông kem giấy + đỏ rượu vang HISGO.
 */
export function CurriculumZigZagWorkspace({
  tracks,
  activeTrackId,
  paths,
  selectedPathId,
  loggedIn,
  onSelectTrack,
  onSelectPath,
  isCompleted,
  isEnrolled,
  isQuizPassed,
  bestQuizScores,
  onEnroll,
  sidebarEyebrow = 'Lộ trình cốt lõi',
  sidebarTitle = 'Chọn chặng học',
  sidebarSubtitle,
  stageCodePrefix = 'C',
  stageUnitLabel = 'chặng',
}: CurriculumZigZagWorkspaceProps) {
  const [showSyllabus, setShowSyllabus] = useState(false);

  const activePath = useMemo(
    () => paths.find((p) => p.id === selectedPathId) ?? paths[0] ?? null,
    [paths, selectedPathId],
  );
  const activeStageIndex = activePath ? paths.findIndex((p) => p.id === activePath.id) : 0;

  const chapterGroups = useMemo(
    () =>
      activePath
        ? buildChapterStageGroups(activePath, isCompleted, isQuizPassed, bestQuizScores)
        : [],
    [activePath, isCompleted, isQuizPassed, bestQuizScores],
  );
  const flattenedLessons = useMemo(
    () =>
      chapterGroups.flatMap((group) =>
        group.nodes.filter(
          (node): node is FlattenedStageLesson => node.kind === StageNodeKind.LESSON,
        ),
      ),
    [chapterGroups],
  );

  if (!paths.length || !activePath) {
    return (
      <div className="rounded-2xl border border-[#DFD1B8] bg-[#FFFDF8] p-12 text-center">
        <Sparkles className="mx-auto size-9 text-[#9A6E30]" />
        <h3 className="mt-3 font-[family-name:var(--font-heading)] text-lg font-bold text-[#2D1A10]">
          Chưa có chặng học nào phù hợp
        </h3>
        <p className="mt-1 text-sm text-[#6E5D4C]">
          Thử thay đổi bộ lọc hoặc chọn một tuyến lộ trình khác.
        </p>
      </div>
    );
  }

  const activeStageLocked = isStageLockedByPrereq(
    activePath,
    paths,
    isCompleted,
    isQuizPassed,
    bestQuizScores,
  );
  const activeStageExamPassed = isStageExamPassedForPath(activePath, isQuizPassed, bestQuizScores);
  const prereqPath = activePath.prerequisitePathId
    ? (paths.find((p) => p.id === activePath.prerequisitePathId) ?? null)
    : null;
  const nextStagePath = paths[activeStageIndex + 1] ?? null;
  const stageDoneCount = flattenedLessons.filter(
    (item) => item.status.state === LessonProgressionStateEnum.COMPLETED,
  ).length;
  const nextUnlockedLesson =
    flattenedLessons.find(
      (i) => i.status.state === LessonProgressionStateEnum.CURRENT_UNLOCKED,
    ) ?? flattenedLessons[0];
  const enrolled = isEnrolled(activePath.id);

  return (
    <div className="space-y-5">
      {/* Thanh "Đang học" + Hàng thẻ chương trình cuộn ngang 1 hàng + Modal "Xem tất cả (N)" */}
      <CurriculumTrackCarouselSelector
        tracks={tracks}
        activeTrackId={activeTrackId}
        onSelectTrack={onSelectTrack}
      />

      {/* Bố cục 2 cột: Trái (Chọn chặng học) · Phải (Banner Thi vượt cấp + Lộ trình Zig-Zag 01 -> 02 -> 03) */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[310px_minmax(0,1fr)] xl:grid-cols-[330px_minmax(0,1fr)]">
        {/* CỘT TRÁI: Chọn chặng học */}
        <aside className="overflow-hidden rounded-2xl border border-[#DFD1B8] bg-[#FFFDF8] shadow-[0_8px_24px_rgba(61,32,20,0.07)] lg:sticky lg:top-24">
          <div className="relative overflow-hidden bg-gradient-to-br from-[#6B191E] to-[#4E1015] px-5 py-4 text-[#FFF8EC]">
            <div className="pointer-events-none absolute -top-6 -right-6 h-20 w-20 rounded-full border border-[#E7C77E]/25" />
            <p className="text-[10.5px] font-bold tracking-[0.12em] text-[#E7C77E] uppercase">
              {sidebarEyebrow}
            </p>
            <h2 className="mt-1 font-[family-name:var(--font-heading)] text-lg font-extrabold tracking-tight">
              {sidebarTitle}
            </h2>
            <p className="mt-0.5 text-xs text-[#F5EEDC]/80">
              {sidebarSubtitle ?? `${paths.length} ${stageUnitLabel} từ khởi thủy đến hiện đại`}
            </p>
          </div>

          <div className="max-h-[560px] space-y-2 overflow-y-auto p-3">
            {paths.map((path, idx) => {
              const pLessons = pathLessons(path);
              const pDone = pLessons.filter((l) => isCompleted(l.id)).length;
              const pct = pLessons.length > 0 ? Math.round((pDone / pLessons.length) * 100) : 0;
              const isSelected = path.id === activePath.id;
              const locked = isStageLockedByPrereq(
                path,
                paths,
                isCompleted,
                isQuizPassed,
                bestQuizScores,
              );
              const code = `${stageCodePrefix}${idx + 1}`;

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
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold tabular-nums transition ${
                      isSelected
                        ? 'bg-[#7A1F24] text-[#FFF8EC]'
                        : locked
                          ? 'bg-[#EFE8DA] text-[#8A7864]'
                          : 'bg-[#F4E8CF] text-[#7A1F24]'
                    }`}
                  >
                    {code}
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
                      {pDone}/{pLessons.length} bài đã hoàn thành
                    </p>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#ECE2CE]">
                      <div
                        className="h-full rounded-full bg-[#7A1F24] transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  {locked ? (
                    <span className="shrink-0 rounded-md bg-[#EFE8DA] px-1.5 py-0.5 text-[9.5px] font-extrabold tracking-wide text-[#7A6B57] uppercase">
                      KHÓA
                    </span>
                  ) : (
                    <ArrowRight
                      size={14}
                      className={`shrink-0 transition-transform ${
                        isSelected
                          ? 'translate-x-0.5 text-[#7A1F24]'
                          : 'text-[#A08E77] group-hover:translate-x-0.5 group-hover:text-[#7A1F24]'
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </aside>

        {/* CỘT PHẢI: Chặng học thoáng trực tiếp trên nền giấy dó + Banner vượt cấp + Lộ trình Zig-Zag */}
        <section className="border-t border-[#DFD1B8] pt-5 lg:border-t-0 lg:border-l lg:border-[#DFD1B8]/80 lg:pt-1 lg:pl-7">
          {/* Tiêu đề chặng & thao tác */}
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#7A1F24] text-sm font-extrabold text-[#FFF8EC] shadow-xs">
                {stageCodePrefix}
                {activeStageIndex + 1}
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-[family-name:var(--font-heading)] text-xl font-extrabold text-[#2D1A10] sm:text-2xl">
                    {activePath.title}
                  </h3>
                  {isPathOrTrackArchived(activePath) && (
                    <span className="inline-flex items-center rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 whitespace-nowrap">
                      {ARCHIVED_PATH_BADGE_LABEL}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-xs tabular-nums text-[#6E5D4C] sm:text-[13px]">
                  {flattenedLessons.length} bài học trong chặng này ·{' '}
                  <strong className="text-[#2D1A10]">
                    {stageDoneCount}/{flattenedLessons.length}
                  </strong>{' '}
                  đã hoàn thành
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {loggedIn && !enrolled && !activeStageLocked && !isPathOrTrackArchived(activePath) && (
                <button
                  type="button"
                  onClick={() => void onEnroll(activePath.id)}
                  className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl bg-[#7A1F24] px-3.5 py-2 text-xs font-bold text-[#FFF8EC] shadow-xs transition hover:bg-[#61171B]"
                >
                  <BookmarkPlus size={14} />
                  <span>Ghi danh chặng</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowSyllabus((prev) => !prev)}
                className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#DFD1B8] bg-[#FAF5EA] px-3.5 py-2 text-xs font-bold text-[#2D1A10] transition hover:border-[#B8893F] hover:bg-[#F3E9D4]"
              >
                <ListTree size={14} className="text-[#7A1F24]" />
                <span>{showSyllabus ? 'Xem dạng lộ trình' : 'Xem mục lục chương'}</span>
              </button>
            </div>
          </div>

          <StageExamHeroBanner
            activePath={activePath}
            stageIndex={activeStageIndex}
            stageLocked={activeStageLocked}
            prereqPath={prereqPath}
            nextStagePath={nextStagePath}
            onSelectPath={onSelectPath}
            nextUnlockedLesson={nextUnlockedLesson}
            isQuizPassed={isQuizPassed}
            bestQuizScores={bestQuizScores}
          />

          {/* Nội dung chính: Lộ trình bài học Zig-Zag chia theo từng chương (hoặc Đề cương) */}
          <div className="mt-7">
            {showSyllabus ? (
              <HubSyllabus path={activePath} isCompleted={isCompleted} />
            ) : chapterGroups.length === 0 ? (
              <p className="py-10 text-center text-sm text-[#6E5D4C]">
                Chặng học này chưa có bài học nào được xuất bản.
              </p>
            ) : (
              <div className="w-full space-y-8">
                {chapterGroups.map((group) => (
                  <div key={group.chapterId} className="space-y-4">
                    <div className="flex items-center gap-3">
                      <span className="h-px flex-1 bg-[#DFD1B8]" aria-hidden="true" />
                      <div className="flex flex-wrap items-center justify-center gap-2 rounded-full border border-[#DFD1B8] bg-[#FAF5EA] px-4 py-1 text-center">
                        <span className="text-[11px] font-extrabold tracking-[0.08em] text-[#7A1F24] uppercase">
                          Chương {group.chapterNumber}. {group.chapterTitle}
                        </span>
                        <span className="text-[11px] font-semibold tabular-nums text-[#6E5D4C]">
                          · {group.doneCount}/{group.lessonsCount} bài
                        </span>
                      </div>
                      <span className="h-px flex-1 bg-[#DFD1B8]" aria-hidden="true" />
                    </div>

                    <div className="w-full space-y-4 md:space-y-0">
                      {group.nodes.map((node, idx) =>
                        node.kind === StageNodeKind.CHAPTER_QUIZ ? (
                          <ZigZagChapterQuizNode
                            key={`quiz-${group.chapterId}-${node.quiz.id || node.quiz.quizId}`}
                            quiz={node.quiz}
                            chapterTitle={node.chapterTitle}
                            index={idx}
                            isLast={idx === group.nodes.length - 1}
                            pathId={activePath.id}
                            stageLocked={activeStageLocked}
                            unlockedBySkipExam={activeStageExamPassed}
                          />
                        ) : (
                          <ZigZagLessonNode
                            key={`${group.chapterId}-${node.lesson.id}`}
                            item={node}
                            index={idx}
                            isLast={idx === group.nodes.length - 1}
                            pathId={activePath.id}
                            stageCoverUrl={activePath.coverImageUrl}
                            stageLocked={activeStageLocked}
                            unlockedBySkipExam={activeStageExamPassed}
                          />
                        ),
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
