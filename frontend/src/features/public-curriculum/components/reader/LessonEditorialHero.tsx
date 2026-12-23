'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { BookOpen, CheckCircle2, Clock3, PenLine, Sparkles } from 'lucide-react';
import { LessonItem } from '@/types/models';
import {
  PUBLIC_ROUTES,
  PublicRevisionContentKind,
} from '@/services/public/public-content.service';
import {
  EcosystemCustomEvent,
  type OpenAiAssistantDetail,
} from '@/services/navigation/ecosystem-bridge.facade';
import { AuthorFollowButton } from '@/components/common/AuthorFollowButton';
import { AuthorHoverLink } from '@/components/common/AuthorHoverLink';
import { ContentRevisionHistoryTrigger } from '@/components/common/ContentRevisionHistoryModal';
import { formatPublishedDate, hasMeaningfulUpdate } from '@/utils/common';
import { chapterLabel, HubBadge } from '../hub/HubReaderParts';

interface LessonEditorialHeroProps {
  lesson: LessonItem;
  currentIndex: number;
  flatLessonsCount: number;
  currentChapter: { index: number; title: string } | null;
  done: boolean;
}

function dispatchOpenAiAssistant(detail: OpenAiAssistantDetail): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<OpenAiAssistantDetail>(EcosystemCustomEvent.OPEN_AI_CHAT, {
      detail,
    }),
  );
}

export function LessonEditorialHero({
  lesson,
  currentIndex,
  flatLessonsCount,
  currentChapter,
  done,
}: LessonEditorialHeroProps) {
  const [failedThumbUrl, setFailedThumbUrl] = useState<string | null>(null);
  const rawThumb = lesson.thumbnailUrl?.trim() || '';
  const showThumbnail = Boolean(rawThumb) && rawThumb !== failedThumbUrl;

  const publishedBaseline = lesson.publishedAt ?? lesson.createdAt;
  const publishedDateLabel = formatPublishedDate(publishedBaseline);
  const updatedDateLabel = hasMeaningfulUpdate(publishedBaseline, lesson.updatedAt)
    ? formatPublishedDate(lesson.updatedAt)
    : null;

  const handleAskAi = () => {
    dispatchOpenAiAssistant({
      prompt: `Giải thích sâu hơn về bài học "${lesson.title}"`,
      autoSend: false,
    });
  };

  const handleQuickSummary = () => {
    dispatchOpenAiAssistant({
      prompt: `Tóm tắt 3 ý trọng tâm dễ nhớ của bài học "${lesson.title}"`,
      autoSend: true,
    });
  };

  return (
    <header className="mb-7 overflow-hidden rounded-2xl border border-lh-line border-t-[3px] border-t-[#8C2D19] bg-lh-surface p-5 shadow-[0_8px_28px_rgba(45,26,16,0.06)] sm:p-7">
      <div
        className={`grid gap-6 ${
          showThumbnail
            ? 'md:grid-cols-[minmax(0,1fr)_240px] lg:grid-cols-[minmax(0,1fr)_285px] md:items-start'
            : 'grid-cols-1'
        }`}
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <HubBadge tone="brand">
              <BookOpen className="size-3.5" /> Bài học
            </HubBadge>
            {currentIndex >= 0 && (
              <span className="rounded-full bg-lh-surface-2 px-2.5 py-0.5 text-xs font-semibold text-lh-muted tabular-nums">
                Bài {currentIndex + 1}/{flatLessonsCount}
              </span>
            )}
            {currentChapter && (
              <span className="text-xs font-medium text-lh-muted">
                · Chương {currentChapter.index}: {chapterLabel(currentChapter.title)}
              </span>
            )}
            <span className="inline-flex items-center gap-1 text-xs text-lh-muted">
              · <Clock3 className="size-3.5" /> ~{lesson.estimatedReadMinutes || 3} phút đọc
            </span>
            {done && (
              <HubBadge tone="brand">
                <CheckCircle2 className="size-3.5" /> Đã hoàn thành
              </HubBadge>
            )}
          </div>

          <h1 className="mt-3 font-[family-name:var(--font-heading)] text-2xl font-bold leading-tight text-lh-ink sm:text-3xl lg:text-[2.15rem]">
            {lesson.title}
          </h1>

          {lesson.description && (
            <p className="mt-3.5 rounded-r-xl border-l-[3px] border-[#8C2D19] bg-lh-surface-2/65 px-4 py-3 text-sm leading-relaxed text-lh-ink/90 sm:text-[15px]">
              {lesson.description}
            </p>
          )}

          <div className="mt-3.5 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs text-lh-muted">
            <span className="inline-flex items-center gap-1.5">
              <PenLine className="size-3.5 text-lh-gold" />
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
            <div className="mt-3 flex flex-wrap gap-1.5">
              {(lesson.tags || []).slice(0, 8).map((tag) => (
                <span
                  key={tag.id}
                  className="rounded-full border border-lh-line bg-lh-surface-2/75 px-2.5 py-0.5 text-[11px] font-semibold text-lh-muted"
                >
                  #{tag.name}
                </span>
              ))}
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-lh-line/75 pt-4">
            <button
              type="button"
              onClick={handleAskAi}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#8C2D19]/35 bg-[#8C2D19]/8 px-3.5 py-1.5 text-xs font-bold text-[#8C2D19] transition hover:border-[#8C2D19] hover:bg-[#8C2D19]/15"
            >
              <Sparkles className="size-3.5" />
              <span>Hỏi Sử Gia AI</span>
            </button>
            <button
              type="button"
              onClick={handleQuickSummary}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-lh-line bg-lh-surface-2 px-3.5 py-1.5 text-xs font-semibold text-lh-ink transition hover:border-lh-gold hover:text-lh-brand"
            >
              <BookOpen className="size-3.5 text-lh-gold" />
              <span>Tóm tắt nhanh</span>
            </button>
            <Link
              href={PUBLIC_ROUTES.CONCEPT_CANVAS_EXPLORE(lesson.title, lesson.slug)}
              className="inline-flex items-center gap-1.5 rounded-full border border-lh-line bg-transparent px-3.5 py-1.5 text-xs font-semibold text-lh-muted transition hover:border-lh-gold hover:text-lh-ink"
            >
              <Sparkles className="size-3.5 text-lh-gold" />
              <span>Khám phá trên Canvas AI</span>
            </Link>
          </div>
        </div>

        {showThumbnail && (
          <figure className="overflow-hidden rounded-xl border border-lh-line bg-lh-surface-2 shadow-sm">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={rawThumb}
              alt={lesson.title}
              className="aspect-[4/3] w-full object-cover transition duration-500 hover:scale-[1.02]"
              onError={() => setFailedThumbUrl(rawThumb)}
            />
          </figure>
        )}
      </div>
    </header>
  );
}
