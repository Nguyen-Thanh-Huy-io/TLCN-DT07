'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { PUBLIC_CURRICULUM_ROUTES, LessonAccessState } from '../../facades/usePublicCurriculumFacade';
import { LessonEditorialHero } from './LessonEditorialHero';
import { LessonRelated, type RelatedEntities } from '../hub/HubReaderParts';
import { DiscussionSection } from '@/features/discussions/components/DiscussionSection';
import { HubSyllabus, chapterLabel } from '../hub/HubReaderParts';
import { LessonItem } from '@/types/models';
import { LearningPathItem } from '@/services/entities/learner.service';
import type { QuizBlockData, ResourceLinkBlockData } from '@/features/lessons/types/block-builder.types';
import type { InteractiveBlockItem } from '@/features/lessons/utils/interactive-media.strategy';
import { useInteractiveBlockIslands, useLessonMedia } from '../hub/LessonQuizIslands';
import { useLessonAnnotations } from '@/features/lessons/hooks/useLessonAnnotations';
import { HubLessonGate } from '../hub/HubReaderParts';
import { X, ExternalLink, BookOpen, CheckCircle2, Clock3, ArrowRight, ChevronLeft, ArrowLeft, PenLine } from 'lucide-react';
import { HubButton, HubBadge, HUB_BUTTON_BASE, HUB_BUTTON_VARIANTS } from '../hub/HubReaderParts';
import {
  formatPublishedDate,
  getSafeExternalHref,
  hasMeaningfulUpdate,
  sanitizeRichHtml,
} from '@/utils/common';
import { AuthorFollowButton } from '@/components/common/AuthorFollowButton';
import { AuthorHoverLink } from '@/components/common/AuthorHoverLink';
import { ContentRevisionHistoryTrigger } from '@/components/common/ContentRevisionHistoryModal';
import { PublicRevisionContentKind } from '@/services/public/public-content.service';
import type { ReadingPreferences } from '@/features/reading-aids/components/ReadingAidsPanel';
import { READER_RIGHT_SIDEBAR_ATTR } from '@/features/notes/utils/note-cluster.util';
import {
  StudyNextStepsCard,
  StudyNextStepsVariant,
} from '@/components/common/StudyNextStepsCard';
import { GamificationActivityType } from '@/features/gamification/constants/gamification.constants';
import { useActivityXpReward } from '@/features/gamification/services/gamification.service';

interface LessonReaderMainLayoutProps {
  readerColumns: string;
  learningPath: LearningPathItem | null;
  syllabusOpen: boolean;
  onToggleSyllabus: () => void;
  lesson: LessonItem;
  isCompleted: (id: string) => boolean;
  currentIndex: number;
  flatLessonsCount: number;
  currentChapter: { index: number; title: string } | null;
  done: boolean;
  contentRef: React.RefObject<HTMLDivElement | null>;
  compiledHtml: string;
  resourceLinks: ResourceLinkBlockData[];
  quizBlocks: Map<string, QuizBlockData>;
  interactiveBlocks?: readonly InteractiveBlockItem[];
  prevLessonHref?: string | null;
  nextLesson?: boolean;
  onCompleteAndContinue: () => void;
  onMarkCompleted: () => void;
  hasRightSidebar: boolean;
  rightRailOpen: boolean;
  onToggleRightRail: () => void;
  hasRelated: boolean;
  related: RelatedEntities;
  SyllabusColumnComponent: React.ComponentType<{
    open: boolean;
    onToggle: () => void;
    children: React.ReactNode;
  }>;
  focusMode?: boolean;
  prefs?: ReadingPreferences;
}

export function LessonReaderMainLayout({
  readerColumns,
  learningPath,
  syllabusOpen,
  onToggleSyllabus,
  lesson,
  isCompleted,
  currentIndex,
  flatLessonsCount,
  currentChapter,
  done,
  contentRef,
  compiledHtml,
  resourceLinks,
  quizBlocks,
  interactiveBlocks,
  prevLessonHref,
  nextLesson,
  onCompleteAndContinue,
  onMarkCompleted,
  hasRightSidebar,
  rightRailOpen,
  onToggleRightRail,
  hasRelated,
  related,
  SyllabusColumnComponent,
  focusMode = false,
  prefs,
}: LessonReaderMainLayoutProps) {
  const containerGridClass = focusMode ? 'grid-cols-1' : readerColumns;
  const contentWidthClass = prefs?.contentWidth
    ? `ue-content-width-${prefs.contentWidth}`
    : 'ue-content-width-medium';
  const sectionClass = focusMode
    ? `mx-auto w-full min-w-0 lh-lesson-col ue-article-col ${contentWidthClass}`
    : `min-w-0 ${!hasRightSidebar ? 'mx-auto w-full max-w-4xl' : ''}`;

  return (
    <div className={`grid gap-8 ${containerGridClass}`}>
      {learningPath && !focusMode && (
        <SyllabusColumnComponent open={syllabusOpen} onToggle={onToggleSyllabus}>
          <HubSyllabus path={learningPath} activeLessonId={lesson.id} isCompleted={isCompleted} />
        </SyllabusColumnComponent>
      )}

      <AnimatePresence mode="wait">
        <motion.section
          key={lesson.id}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.25 }}
          className={sectionClass}
        >
          {focusMode ? (
            <LessonReaderHeader
              lesson={lesson}
              currentIndex={currentIndex}
              flatLessonsCount={flatLessonsCount}
              currentChapter={currentChapter}
              done={done}
            />
          ) : (
            <LessonEditorialHero
              lesson={lesson}
              currentIndex={currentIndex}
              flatLessonsCount={flatLessonsCount}
              currentChapter={currentChapter}
              done={done}
            />
          )}

          <div
            className={
              prefs
                ? `ue-text-size-${prefs.textSize} ue-line-spacing-${prefs.lineSpacing}`
                : ''
            }
          >
            <LessonReaderArticle
              contentRef={contentRef}
              compiledHtml={compiledHtml}
              resourceLinks={resourceLinks}
              quizBlocks={quizBlocks}
              interactiveBlocks={interactiveBlocks}
              lessonId={lesson.id}
            />
          </div>

          <LessonReaderNavigationFooter
            prevLessonHref={prevLessonHref}
            nextLesson={Boolean(nextLesson)}
            done={done}
            onCompleteAndContinue={onCompleteAndContinue}
            onMarkCompleted={onMarkCompleted}
          />

          {!focusMode && <DiscussionSection targetType="LESSON" targetId={lesson.id} />}
        </motion.section>
      </AnimatePresence>

      {!focusMode && (
        <LessonReaderDesktopSidebar
          hasRightSidebar={hasRightSidebar}
          rightRailOpen={rightRailOpen}
          onToggleRightRail={onToggleRightRail}
          hasLearningPath={Boolean(learningPath)}
          lesson={lesson}
          hasRelated={hasRelated}
          compiledHtml={compiledHtml}
          related={related}
        />
      )}
    </div>
  );
}

// --- LessonGateSection.tsx ---
export interface LessonGatePreview {
  title: string;
  description?: string | null;
  thumbnailUrl?: string | null;
}

interface LessonGateSectionProps {
  access: Exclude<LessonAccessState, LessonAccessState.GRANTED>;
  learningPath: LearningPathItem | null;
  syllabusOpen: boolean;
  onToggleSyllabus: () => void;
  isCompleted: (id: string) => boolean;
  lockedPreview: LessonGatePreview | null;
  lockedReason?: string | null;
  onEnroll: (pathId: string) => Promise<void>;
  onReload: () => Promise<void>;
  SyllabusColumnComponent: React.ComponentType<{
    open: boolean;
    onToggle: () => void;
    children: React.ReactNode;
  }>;
}

export function LessonGateSection({
  access,
  learningPath,
  syllabusOpen,
  onToggleSyllabus,
  isCompleted,
  lockedPreview,
  lockedReason,
  onEnroll,
  onReload,
  SyllabusColumnComponent,
}: LessonGateSectionProps) {
  const gridClass = learningPath
    ? syllabusOpen
      ? 'lg:grid-cols-[17rem_minmax(0,1fr)]'
      : 'lg:grid-cols-[3rem_minmax(0,1fr)]'
    : '';

  return (
    <div className={`grid gap-8 ${gridClass}`}>
      {learningPath && (
        <SyllabusColumnComponent open={syllabusOpen} onToggle={onToggleSyllabus}>
          <HubSyllabus path={learningPath} isCompleted={isCompleted} />
        </SyllabusColumnComponent>
      )}
      <HubLessonGate
        access={access}
        preview={lockedPreview}
        learningPath={learningPath}
        lockedReason={lockedReason}
        onEnroll={async (pathId) => {
          await onEnroll(pathId);
          await onReload();
        }}
      />
    </div>
  );
}

// --- LessonMobileSyllabusDrawer.tsx ---
interface LessonMobileSyllabusDrawerProps {
  isOpen: boolean;
  learningPath: LearningPathItem | null;
  activeLessonId?: string;
  isCompleted: (id: string) => boolean;
  onClose: () => void;
}

export function LessonMobileSyllabusDrawer({
  isOpen,
  learningPath,
  activeLessonId,
  isCompleted,
  onClose,
}: LessonMobileSyllabusDrawerProps) {
  if (!learningPath) return null;

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.button
            aria-label="Đóng nội dung"
            onClick={onClose}
            className="fixed inset-0 z-[60] bg-black/45 backdrop-blur-sm lg:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          />
          <motion.aside
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 280 }}
            className="fixed bottom-0 left-0 top-0 z-[70] w-[min(92vw,24rem)] overflow-y-auto bg-lh-canvas p-4 shadow-2xl lg:hidden"
          >
            <div className="mb-4 flex items-center justify-between">
              <div className="font-[family-name:var(--font-heading)] text-xl font-bold text-lh-ink">
                Chương trình học
              </div>
              <HubButton
                variant="ghost"
                className="size-10 p-0"
                onClick={onClose}
                aria-label="Đóng"
              >
                <X className="size-5" />
              </HubButton>
            </div>
            <HubSyllabus
              path={learningPath}
              activeLessonId={activeLessonId}
              isCompleted={isCompleted}
              onNavigate={onClose}
            />
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}

// --- LessonReaderArticle.tsx ---
interface LessonReaderArticleProps {
  contentRef: React.RefObject<HTMLDivElement | null>;
  compiledHtml: string;
  resourceLinks: ResourceLinkBlockData[];
  quizBlocks: Map<string, QuizBlockData>;
  interactiveBlocks?: readonly InteractiveBlockItem[];
  lessonId?: string;
}

export function LessonReaderArticle({
  contentRef,
  compiledHtml,
  resourceLinks,
  quizBlocks,
  interactiveBlocks,
  lessonId,
}: LessonReaderArticleProps) {
  const resolvedInteractive = useMemo(
    () => interactiveBlocks ?? [...quizBlocks.values()],
    [interactiveBlocks, quizBlocks],
  );
  const sanitizedHtmlMarkup = useMemo(
    () => ({
      __html: sanitizeRichHtml(
        compiledHtml ||
          '<p class="italic">Nội dung bài học đang được biên tập viên cập nhật.</p>',
      ),
    }),
    [compiledHtml],
  );
  const quizIslands = useInteractiveBlockIslands(
    contentRef,
    compiledHtml,
    resolvedInteractive,
    lessonId ? `lesson:${lessonId}` : 'lesson',
  );
  useLessonMedia(contentRef, compiledHtml);
  const annotationTooltip = useLessonAnnotations(contentRef, compiledHtml);
  return (
    <article className="lh-lesson-article rounded-2xl border border-lh-line bg-lh-surface p-6 md:p-9 transition-colors duration-200">
      <div
        ref={contentRef}
        className="tiptap-content-box !p-0 leading-relaxed text-lh-ink"
        dangerouslySetInnerHTML={sanitizedHtmlMarkup}
      />
      {quizIslands}
      {annotationTooltip}
      {resourceLinks.length > 0 && (
        <div className="mt-8 border-t border-lh-line pt-6">
          <h2 className="font-[family-name:var(--font-heading)] text-lg font-bold text-lh-ink">
            Sử liệu & liên kết tham khảo
          </h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {resourceLinks.map((link) => {
              const safeHref = getSafeExternalHref(link.url);
              if (!safeHref) {
                return (
                  <div
                    key={link.id}
                    className="rounded-xl border border-lh-line bg-lh-surface-2 p-4"
                  >
                    <span className="flex items-center gap-1.5 text-sm font-semibold text-lh-ink">
                      {link.title}
                    </span>
                    {link.note && <p className="mt-1 text-xs leading-5 text-lh-muted">{link.note}</p>}
                  </div>
                );
              }
              return (
                <a
                  key={link.id}
                  href={safeHref}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-xl border border-lh-line bg-lh-surface-2 p-4 transition hover:border-lh-brand/40"
                >
                  <span className="flex items-center gap-1.5 text-sm font-semibold text-lh-brand">
                    {link.title} <ExternalLink className="size-3.5" />
                  </span>
                  {link.note && <p className="mt-1 text-xs leading-5 text-lh-muted">{link.note}</p>}
                </a>
              );
            })}
          </div>
        </div>
      )}
    </article>
  );
}

// --- LessonReaderDesktopSidebar.tsx ---
interface LessonReaderDesktopSidebarProps {
  hasRightSidebar: boolean;
  rightRailOpen: boolean;
  onToggleRightRail: () => void;
  hasLearningPath: boolean;
  lesson: LessonItem;
  hasRelated: boolean;
  compiledHtml: string;
  related: RelatedEntities;
}

export function LessonReaderDesktopSidebar({
  hasRightSidebar,
  rightRailOpen,
  onToggleRightRail,
  hasLearningPath,
  lesson,
  hasRelated,
  compiledHtml,
  related,
}: LessonReaderDesktopSidebarProps) {
  if (!hasRightSidebar) return null;

  return (
    <aside
      {...{ [READER_RIGHT_SIDEBAR_ATTR]: '' }}
      className={hasLearningPath ? 'min-w-0 lg:col-start-2 xl:col-start-auto' : 'min-w-0'}
    >
      <div className="grid gap-5 xl:sticky xl:top-24 xl:max-h-[calc(100vh-7rem)] xl:overflow-y-auto xl:pb-4 xl:pr-1">
        <StudyNextStepsCard
          title={lesson.title}
          currentPath={`/bai-hoc/${lesson.slug}`}
          topicId={lesson.topicId}
          sourceKind="lesson"
          variant={StudyNextStepsVariant.SIDEBAR}
          collapsed={!rightRailOpen}
          onToggleCollapse={onToggleRightRail}
        />
        {rightRailOpen && hasRelated && (
          <LessonRelated html={compiledHtml} compact precomputed={related} />
        )}
      </div>
    </aside>
  );
}

// --- LessonReaderHeader.tsx ---
interface LessonReaderHeaderProps {
  lesson: LessonItem;
  currentIndex: number;
  flatLessonsCount: number;
  currentChapter: { index: number; title: string } | null;
  done: boolean;
}

export function LessonReaderHeader({
  lesson,
  currentIndex,
  flatLessonsCount,
  currentChapter,
  done,
}: LessonReaderHeaderProps) {
  const publishedBaseline = lesson.publishedAt ?? lesson.createdAt;
  const publishedDateLabel = formatPublishedDate(publishedBaseline);
  const updatedDateLabel = hasMeaningfulUpdate(publishedBaseline, lesson.updatedAt)
    ? formatPublishedDate(lesson.updatedAt)
    : null;

  return (
    <div className="mb-5">
      <div className="flex flex-wrap items-center gap-2">
        <HubBadge tone="brand">
          <BookOpen className="size-3.5" /> Bài đọc
        </HubBadge>
        {currentIndex >= 0 && (
          <span className="text-xs text-lh-muted">
            Bài {currentIndex + 1}/{flatLessonsCount}
          </span>
        )}
        {currentChapter && (
          <>
            <span className="text-lh-muted/40">•</span>
            <span className="text-xs text-lh-muted">
              Chương {currentChapter.index}: {chapterLabel(currentChapter.title)}
            </span>
          </>
        )}
        <span className="text-lh-muted/40">•</span>
        <span className="flex items-center gap-1 text-xs text-lh-muted">
          <Clock3 className="size-3.5" /> ~{lesson.estimatedReadMinutes || 3} phút
        </span>
        {done && (
          <HubBadge tone="brand">
            <CheckCircle2 className="size-3.5" /> Đã hoàn thành
          </HubBadge>
        )}
      </div>

      <h1 className="mt-3 font-[family-name:var(--font-heading)] text-3xl font-bold leading-tight text-lh-ink sm:text-4xl">
        {lesson.title}
      </h1>

      {lesson.description && (
        <p className="mt-2 text-base leading-7 text-lh-muted">{lesson.description}</p>
      )}

      <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs text-lh-muted">
        <span className="inline-flex items-center gap-1.5">
          <PenLine className="size-3.5" />
          <span>Biên soạn:</span>
          <AuthorHoverLink
            author={lesson.author}
            linkClassName="font-semibold text-lh-brand underline-offset-2 transition hover:underline"
            fallbackClassName="font-semibold text-lh-ink"
          />
          {lesson.author?.username && (
            <AuthorFollowButton
              authorId={lesson.author.id}
              authorUsername={lesson.author.username}
            />
          )}
        </span>
        {publishedDateLabel && <span>· Đăng ngày {publishedDateLabel}</span>}
        {updatedDateLabel && <span>· Cập nhật {updatedDateLabel}</span>}
        <span>·</span>
        <ContentRevisionHistoryTrigger
          contentKind={PublicRevisionContentKind.LESSON}
          slug={lesson.slug}
          title={lesson.title}
          publishedAt={publishedBaseline}
          updatedAt={lesson.updatedAt}
        />
      </div>

      {(lesson.tags || []).length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {(lesson.tags || []).map((tag) => (
            <span
              key={tag.id}
              className="rounded-full bg-lh-surface-2 px-2.5 py-1 text-xs font-semibold text-lh-muted"
            >
              #{tag.name}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

// --- LessonReaderLoadingSkeleton.tsx ---
export function LessonReaderLoadingSkeleton() {
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="space-y-4">
        <div className="h-10 w-2/3 animate-pulse rounded-xl bg-lh-surface-2" />
        <div className="aspect-[2.2/1] animate-pulse rounded-2xl bg-lh-surface-2" />
        <div className="h-40 animate-pulse rounded-2xl bg-lh-surface-2" />
      </div>
      <div className="hidden h-96 animate-pulse rounded-2xl bg-lh-surface-2 lg:block" />
    </div>
  );
}

// --- LessonReaderNavigationFooter.tsx ---
interface LessonReaderNavigationFooterProps {
  prevLessonHref?: string | null;
  nextLesson?: boolean;
  done: boolean;
  onCompleteAndContinue: () => void;
  onMarkCompleted: () => void;
}

export function LessonReaderNavigationFooter({
  prevLessonHref,
  nextLesson,
  done,
  onCompleteAndContinue,
  onMarkCompleted,
}: LessonReaderNavigationFooterProps) {
  const lessonXp = useActivityXpReward(GamificationActivityType.LESSON_COMPLETED);
  const xpSuffix = !done && lessonXp && lessonXp > 0 ? ` (+${lessonXp} XP)` : '';

  return (
    <div className="mt-8 flex flex-col-reverse justify-between gap-3 border-t border-lh-line pt-5 sm:flex-row">
      {prevLessonHref ? (
        <Link
          href={prevLessonHref}
          className={`${HUB_BUTTON_BASE} ${HUB_BUTTON_VARIANTS.outline}`}
        >
          <ChevronLeft className="size-4" /> Bài trước
        </Link>
      ) : (
        <span />
      )}

      {nextLesson ? (
        <HubButton onClick={onCompleteAndContinue}>
          {done ? 'Sang bài tiếp theo' : `Đánh dấu hoàn thành & tiếp tục${xpSuffix}`}
          {done ? <ArrowRight className="size-4" /> : <CheckCircle2 className="size-4" />}
        </HubButton>
      ) : (
        <HubButton onClick={onMarkCompleted} disabled={done}>
          {done ? 'Đã hoàn thành bài học' : `Đánh dấu hoàn thành${xpSuffix}`} <CheckCircle2 className="size-4" />
        </HubButton>
      )}
    </div>
  );
}

// --- LessonReaderNotFound.tsx ---
export function LessonReaderNotFound({ error }: { error?: string | null }) {
  return (
    <div className="mx-auto max-w-xl rounded-2xl border border-lh-red/30 bg-lh-red-soft p-10 text-center">
      <h1 className="font-[family-name:var(--font-heading)] text-2xl font-bold text-lh-red">
        Không tìm thấy bài học
      </h1>
      <p className="mt-2 text-sm text-lh-muted">
        {error || 'Bài học bạn yêu cầu không tồn tại hoặc đã bị gỡ.'}
      </p>
      <Link
        href={PUBLIC_CURRICULUM_ROUTES.CURRICULUM}
        className={`${HUB_BUTTON_BASE} ${HUB_BUTTON_VARIANTS.primary} mt-5`}
      >
        <ArrowLeft className="size-4" /> Về Chương trình học
      </Link>
    </div>
  );
}
