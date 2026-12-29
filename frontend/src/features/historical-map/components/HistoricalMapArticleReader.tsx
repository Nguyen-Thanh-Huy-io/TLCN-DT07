'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  Calendar,
  ExternalLink,
  Loader2,
  PanelRightClose,
  RotateCcw,
  StickyNote,
  User,
} from 'lucide-react';
import { useLessonAnnotations } from '@/features/lessons/hooks/useLessonAnnotations';
import { NoteDrawerSide } from '@/features/notes/components/NoteDrawer';
import { NoteReaderLayer } from '@/features/notes/components/NoteReaderLayer';
import { useNoteFacade } from '@/features/notes/facades/useNoteFacade';
import { NOTE_TARGET_TYPE } from '@/features/notes/services/note.service';
import {
  PUBLIC_ROUTES,
  fetchPublicArticleClient,
  type PublicArticleDetail,
} from '@/services/public/public-content.service';
import {
  buildLessonTocAndHtml,
  normalizeContentToBlocks,
} from '@/features/lessons/utils/lesson-toc.util';
import {
  collectInteractiveBlocks,
  type InteractiveBlockItem,
} from '@/features/lessons/utils/interactive-media.strategy';
import {
  useInteractiveBlockIslands,
  useLessonMedia,
} from '@/features/public-curriculum/components/hub/LessonQuizIslands';
import { formatPublishedDate, sanitizeRichHtml } from '@/utils/common';

export interface HistoricalMapArticleReaderProps {
  readonly slug: string;
  readonly isDrawerOpen?: boolean;
  readonly onBack: () => void;
  readonly onClosePanel?: () => void;
}

const HTTP_URL_REGEX = /^https?:\/\//i;
const SAFE_IMAGE_URL_REGEX = /^(?:https?:\/\/|\/(?!\/))/i;

const READER_HTML_CLASS = [
  'space-y-3 text-[15px] leading-[1.75] text-[#3B2A1E]',
  '[&_h1]:mt-5 [&_h1]:font-serif [&_h1]:text-xl [&_h1]:font-bold [&_h1]:text-[#5C191C]',
  '[&_h2]:mt-5 [&_h2]:border-b [&_h2]:border-[#B8893F]/25 [&_h2]:pb-1 [&_h2]:font-serif [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-[#5C191C]',
  '[&_h3]:mt-4 [&_h3]:font-serif [&_h3]:text-base [&_h3]:font-bold [&_h3]:text-[#6B4C1F]',
  '[&_p]:m-0 [&_p]:leading-[1.75]',
  '[&_ul]:my-2 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5',
  '[&_ol]:my-2 [&_ol]:list-decimal [&_ol]:space-y-1 [&_ol]:pl-5',
  '[&_blockquote]:my-3 [&_blockquote]:rounded-r-lg [&_blockquote]:border-l-4 [&_blockquote]:border-[#B8893F] [&_blockquote]:bg-[#FAF4E6] [&_blockquote]:px-4 [&_blockquote]:py-2.5 [&_blockquote]:italic [&_blockquote]:text-[#5C4432]',
  '[&_a]:font-medium [&_a]:text-[#7A1F24] [&_a]:underline [&_a]:decoration-[#7A1F24]/40 [&_a]:underline-offset-2 hover:[&_a]:text-[#5C191C]',
  '[&_img]:my-3 [&_img]:h-auto [&_img]:max-w-full [&_img]:rounded-xl [&_img]:border [&_img]:border-[#B8893F]/25',
  '[&_figure]:my-3 [&_figcaption]:mt-1.5 [&_figcaption]:text-center [&_figcaption]:text-xs [&_figcaption]:italic [&_figcaption]:text-[#7A5B36]',
  '[&_table]:my-3 [&_table]:w-full [&_table]:border-collapse [&_table]:text-sm',
  '[&_th]:border [&_th]:border-[#B8893F]/30 [&_th]:bg-[#FAF4E6] [&_th]:px-2.5 [&_th]:py-1.5 [&_th]:text-left [&_th]:font-semibold [&_th]:text-[#5C191C]',
  '[&_td]:border [&_td]:border-[#B8893F]/25 [&_td]:px-2.5 [&_td]:py-1.5',
].join(' ');

function getSafeImageUrl(url: string | null | undefined): string | null {
  const trimmed = url?.trim();
  if (!trimmed || !SAFE_IMAGE_URL_REGEX.test(trimmed)) return null;
  return trimmed;
}

function getSafeHttpUrl(text: string): string | null {
  const trimmed = text.trim();
  if (!HTTP_URL_REGEX.test(trimmed)) return null;
  return trimmed;
}

function compileSafeArticleContent(contentBlocks: unknown): {
  html: string;
  interactiveBlocks: InteractiveBlockItem[];
} {
  if (!contentBlocks) return { html: '', interactiveBlocks: [] };
  try {
    const normalized = normalizeContentToBlocks(contentBlocks);
    if (normalized.blocks.length === 0) return { html: '', interactiveBlocks: [] };
    const { html } = buildLessonTocAndHtml(normalized.blocks);
    return {
      html: sanitizeRichHtml(html),
      interactiveBlocks: collectInteractiveBlocks(normalized.blocks),
    };
  } catch {
    return { html: '', interactiveBlocks: [] };
  }
}

function extractArticleSources(article: PublicArticleDetail): string[] {
  const rawSources = article.metadata?.sources;
  if (!Array.isArray(rawSources)) return [];
  return rawSources
    .map((entry) => (typeof entry === 'string' ? entry.trim() : ''))
    .filter(Boolean);
}

function ReaderHeader({
  slug,
  onBack,
  onClosePanel,
}: {
  slug: string;
  onBack: () => void;
  onClosePanel?: () => void;
}) {
  return (
    <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#B8893F]/25 bg-[#FAF4E6]/95 px-4 py-2.5">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#B8893F]/40 bg-white px-3 py-1 text-xs font-bold text-[#5C191C] transition hover:bg-[#F3E7CC]"
      >
        <ArrowLeft size={13} aria-hidden="true" />
        <span>Quay lại hồ sơ</span>
      </button>

      <div className="flex items-center gap-1.5">
        <Link
          href={PUBLIC_ROUTES.ARTICLE(slug)}
          target="_blank"
          rel="noreferrer noopener"
          className="inline-flex items-center gap-1 rounded-full border border-[#7A1F24]/30 bg-white px-2.5 py-1 text-xs font-semibold text-[#7A1F24] transition hover:bg-[#FBECEB]"
        >
          <span>Mở trang đầy đủ</span>
          <ExternalLink size={12} aria-hidden="true" />
        </Link>

        {onClosePanel && (
          <button
            type="button"
            onClick={onClosePanel}
            title="Thu gọn bảng thông tin"
            aria-label="Thu gọn bảng thông tin"
            className="cursor-pointer rounded-full p-1 text-[#6E5846] hover:bg-[#F3E7CC] hover:text-[#5C191C]"
          >
            <PanelRightClose size={16} aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}

function ReaderLoadingState() {
  return (
    <div className="flex flex-col items-center justify-center gap-2.5 px-6 py-16 text-center text-[#6B4C1F]">
      <Loader2 size={22} className="animate-spin text-[#7A1F24]" aria-hidden="true" />
      <p className="m-0 text-sm font-medium">Đang tải nội dung bài viết…</p>
    </div>
  );
}

function ReaderErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div className="mx-auto flex max-w-sm flex-col items-center justify-center gap-3 px-6 py-14 text-center">
      <AlertCircle size={26} className="text-[#9B1B20]" aria-hidden="true" />
      <div className="space-y-1">
        <p className="m-0 text-sm font-bold text-[#5C191C]">
          Không thể tải bài viết
        </p>
        <p className="m-0 text-xs leading-relaxed text-[#6E5846]">{message}</p>
      </div>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#7A1F24] px-4 py-1.5 text-xs font-bold text-[#FFF6E3] transition hover:bg-[#5C191C]"
      >
        <RotateCcw size={12} aria-hidden="true" />
        <span>Thử lại</span>
      </button>
    </div>
  );
}

function ReaderMetadataRow({ article }: { article: PublicArticleDetail }) {
  const publishedText = formatPublishedDate(article.publishedAt);
  const categoryName = article.category?.name?.trim() || null;
  const authorName = article.author?.displayName?.trim() || null;
  const dateLabel = article.dateLabel?.trim() || null;

  if (!categoryName && !dateLabel && !authorName && !publishedText) {
    return null;
  }

  return (
    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs text-[#6E5846]">
      {categoryName && (
        <span className="rounded-full bg-[#7A1F24]/10 px-2.5 py-0.5 text-[11px] font-bold text-[#7A1F24]">
          {categoryName}
        </span>
      )}
      {dateLabel && (
        <span className="inline-flex items-center gap-1 rounded-full bg-[#B8893F]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#6B4C1F]">
          <Calendar size={11} aria-hidden="true" />
          <span>{dateLabel}</span>
        </span>
      )}
      {authorName && (
        <span className="inline-flex items-center gap-1">
          <User size={11} aria-hidden="true" />
          <span>{authorName}</span>
        </span>
      )}
      {publishedText && <span>Đăng {publishedText}</span>}
    </div>
  );
}

function ReaderSourcesBox({ sources }: { sources: readonly string[] }) {
  if (sources.length === 0) return null;

  return (
    <section className="mt-6 rounded-xl border border-[#B8893F]/30 bg-[#FAF4E6]/80 p-3.5 text-xs text-[#4F3B2C]">
      <h3 className="m-0 mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#7A1F24]">
        <BookOpen size={12} aria-hidden="true" />
        <span>Nguồn tham khảo</span>
      </h3>
      <ul className="m-0 list-decimal space-y-1.5 pl-4 leading-relaxed">
        {sources.map((src) => {
          const safeUrl = getSafeHttpUrl(src);
          return (
            <li key={src} className="break-words">
              {safeUrl ? (
                <a
                  href={safeUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="font-medium text-[#7A1F24] underline decoration-[#7A1F24]/40 underline-offset-2 hover:text-[#5C191C]"
                >
                  {src}
                </a>
              ) : (
                src
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function ReaderArticleBody({
  article,
  isDrawerOpen = true,
}: {
  article: PublicArticleDetail;
  isDrawerOpen?: boolean;
}) {
  const contentRef = useRef<HTMLDivElement>(null);
  const { html: safeHtml, interactiveBlocks } = useMemo(
    () => compileSafeArticleContent(article.contentBlocks),
    [article.contentBlocks],
  );
  const sanitizedHtmlMarkup = useMemo(
    () => ({ __html: safeHtml }),
    [safeHtml],
  );
  const quizScopeKey = `map-article:${article.id || article.slug}`;
  useLessonMedia(contentRef, safeHtml);
  const interactiveIslands = useInteractiveBlockIslands(
    contentRef,
    safeHtml,
    interactiveBlocks,
    quizScopeKey,
  );
  const annotationTooltip = useLessonAnnotations(contentRef, safeHtml);
  const noteFacade = useNoteFacade(
    NOTE_TARGET_TYPE.ARTICLE,
    article.id || article.slug,
  );
  const sources = useMemo(() => extractArticleSources(article), [article]);
  const coverUrl = getSafeImageUrl(article.coverImageUrl);
  const summary = article.summary?.trim() || null;

  return (
    <article className="space-y-4">
      <header className="space-y-2.5 border-b border-[#B8893F]/20 pb-3.5">
        <ReaderMetadataRow article={article} />
        <h2 className="m-0 font-serif text-xl font-bold leading-snug text-[#5C191C] sm:text-2xl">
          {article.title}
        </h2>
        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          <button
            type="button"
            onClick={noteFacade.openDrawer}
            className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#B8893F]/40 bg-[#FAF4E6] px-2.5 py-1 text-[11px] font-bold text-[#6B4C1F] transition hover:bg-[#F3E7CC]"
            title="Xem và tạo ghi chú cá nhân cho bài viết này"
          >
            <StickyNote size={12} aria-hidden="true" />
            <span>
              Ghi chú{noteFacade.allNotesCount > 0 ? ` (${noteFacade.allNotesCount})` : ''}
            </span>
          </button>
        </div>
        {summary && safeHtml && (
          <p className="m-0 text-sm italic leading-relaxed text-[#5C4432]">
            {summary}
          </p>
        )}
      </header>

      {coverUrl && (
        <figure className="m-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={coverUrl}
            alt={article.coverCaption?.trim() || article.title}
            className="max-h-72 w-full rounded-xl border border-[#B8893F]/25 object-cover"
          />
          {article.coverCaption?.trim() && (
            <figcaption className="mt-1.5 text-center text-xs italic text-[#7A5B36]">
              {article.coverCaption.trim()}
            </figcaption>
          )}
        </figure>
      )}

      {safeHtml ? (
        <div
          ref={contentRef}
          className={READER_HTML_CLASS}
          dangerouslySetInnerHTML={sanitizedHtmlMarkup}
        />
      ) : summary ? (
        <p className="m-0 text-[15px] leading-[1.75] text-[#3B2A1E]">
          {summary}
        </p>
      ) : (
        <p className="m-0 rounded-lg border border-dashed border-[#B8893F]/40 bg-[#FAF4E6] px-3 py-4 text-center text-xs text-[#6E5846]">
          Bài viết này chưa có nội dung chi tiết. Bạn có thể mở trang đầy đủ để
          xem thêm.
        </p>
      )}

      {interactiveIslands}
      {annotationTooltip}
      {isDrawerOpen && (
        <NoteReaderLayer
          contentRef={contentRef}
          htmlTrigger={safeHtml}
          facade={noteFacade}
          targetTitle={article.title}
          targetType={NOTE_TARGET_TYPE.ARTICLE}
          showMarginSticky={false}
          drawerSide={NoteDrawerSide.LEFT}
        />
      )}
      <ReaderSourcesBox sources={sources} />
    </article>
  );
}

interface ReaderFetchState {
  readonly key: string;
  readonly article: PublicArticleDetail | null;
  readonly errorMessage: string | null;
}

export function HistoricalMapArticleReader({
  slug,
  isDrawerOpen = true,
  onBack,
  onClosePanel,
}: HistoricalMapArticleReaderProps) {
  const [fetchState, setFetchState] = useState<ReaderFetchState | null>(null);
  const [retryToken, setRetryToken] = useState(0);
  const requestKey = `${slug}:${retryToken}`;

  useEffect(() => {
    let cancelled = false;

    fetchPublicArticleClient(slug)
      .then((data) => {
        if (cancelled) return;
        setFetchState({ key: requestKey, article: data, errorMessage: null });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const message =
          err instanceof Error && err.message.trim()
            ? err.message
            : 'Vui lòng kiểm tra kết nối và thử lại.';
        setFetchState({ key: requestKey, article: null, errorMessage: message });
      });

    return () => {
      cancelled = true;
    };
  }, [slug, requestKey]);

  const loading = !fetchState || fetchState.key !== requestKey;
  const article = loading ? null : fetchState.article;
  const errorMessage = loading ? null : fetchState.errorMessage;

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col bg-[#FFFBF2]">
      <ReaderHeader slug={slug} onBack={onBack} onClosePanel={onClosePanel} />
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 pb-8">
        {loading ? (
          <ReaderLoadingState />
        ) : errorMessage || !article ? (
          <ReaderErrorState
            message={errorMessage ?? 'Không tìm thấy nội dung bài viết.'}
            onRetry={() => setRetryToken((prev) => prev + 1)}
          />
        ) : (
          <ReaderArticleBody
            key={article.id || article.slug}
            article={article}
            isDrawerOpen={isDrawerOpen}
          />
        )}
      </div>
    </div>
  );
}
