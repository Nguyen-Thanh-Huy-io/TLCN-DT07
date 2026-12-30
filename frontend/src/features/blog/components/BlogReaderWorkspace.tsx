'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CalendarDays,
  Clock,
  List,
  MessageSquare,
  Share2,
  Tag,
  Users,
} from 'lucide-react';
import { AuthorFollowButton, AuthorFollowVariant } from '@/components/common/AuthorFollowButton';
import { AUTHOR_ROLE_LABELS, AuthorHoverLink } from '@/components/common/AuthorHoverLink';
import { SmartBackButton } from '@/components/common/SmartBackButton';
import { UserRole } from '@/constants/enums';
import {
  ReadingAidsPanel,
  type ReadingPreferences,
} from '@/features/reading-aids/components/ReadingAidsPanel';
import { useReadingControls } from '@/features/reading-aids/components/ReadingAidsParts';
import { useLessonAnnotations } from '@/features/lessons/hooks/useLessonAnnotations';
import { useLessonMedia } from '@/features/public-curriculum/components/hub/LessonQuizIslands';
import type { LessonTocEntry } from '@/features/lessons/utils/lesson-toc.util';
import type { PublicBlogPostSummary } from '@/services/public/public-content.service';
import { BlogApiService } from '@/services/entities/dashboard.service';
import type { BlogMetadataReference } from '../utils/blog-metadata.util';
import {
  formatPublishedDate,
  getInitials,
  getSafeExternalHref,
  hasMeaningfulUpdate,
  sanitizeRichHtml,
} from '@/utils/common';
import '@/components/entity-detail/entity-reader.css';

export interface BlogRelatedItem {
  post: PublicBlogPostSummary;
  tags: string[];
  index: number;
}

interface BlogReaderWorkspaceProps {
  post: PublicBlogPostSummary;
  htmlWithIds: string;
  tocItems: LessonTocEntry[];
  readingMinutes: number;
  tags: string[];
  references: BlogMetadataReference[];
  excerptParagraphs: string[];
  relatedPosts: BlogRelatedItem[];
  accentPalette: readonly string[];
}

const BLOG_WRAPPER_WIDTH_CLASS: Record<ReadingPreferences['contentWidth'], string> = {
  narrow: 'max-w-[1080px]',
  medium: 'max-w-[1260px]',
  wide: 'max-w-[1480px]',
};

const BLOG_TEXT_SIZE_CLASS: Record<ReadingPreferences['textSize'], string> = {
  sm: 'ue-text-size-sm',
  md: 'ue-text-size-md',
  lg: 'ue-text-size-lg',
};

const BLOG_LINE_SPACING_CLASS: Record<ReadingPreferences['lineSpacing'], string> = {
  tight: 'ue-line-spacing-tight',
  normal: 'ue-line-spacing-normal',
  relaxed: 'ue-line-spacing-relaxed',
};

const BLOG_CONTENT_WIDTH_CLASS: Record<ReadingPreferences['contentWidth'], string> = {
  narrow: 'ue-content-width-narrow',
  medium: 'ue-content-width-medium',
  wide: 'ue-content-width-wide',
};

const BLOG_ARTICLE_CONTENT_CLASS = [
  'hisgo-lesson-content tiptap-content-box ue-article-content blog-reader-prose',
  '!bg-transparent !min-h-0 !overflow-visible !p-0 space-y-5',
  '[&_p]:max-w-none [&_p]:mb-5',
  '[&_h1]:mt-10 [&_h1]:mb-4 [&_h1]:scroll-mt-24 [&_h1]:border-b-0 [&_h1]:pb-0 [&_h1]:font-[family-name:var(--font-heading)] [&_h1]:text-2xl [&_h1]:md:text-[1.85rem] [&_h1]:font-bold [&_h1]:leading-snug',
  '[&_h2]:mt-10 [&_h2]:mb-4 [&_h2]:scroll-mt-24 [&_h2]:font-[family-name:var(--font-heading)] [&_h2]:text-2xl [&_h2]:md:text-[1.65rem] [&_h2]:font-bold [&_h2]:leading-snug',
  '[&_h3]:mt-8 [&_h3]:mb-3 [&_h3]:scroll-mt-24 [&_h3]:font-[family-name:var(--font-heading)] [&_h3]:text-xl [&_h3]:md:text-[1.35rem] [&_h3]:font-bold [&_h3]:leading-snug',
  '[&_blockquote]:my-6 [&_blockquote]:rounded-r-xl [&_blockquote]:border-l-4 [&_blockquote]:border-[#B8893F] [&_blockquote]:bg-[#FAF5E9] [&_blockquote]:px-5 [&_blockquote]:py-3.5 [&_blockquote]:italic',
  '[&_img]:mx-auto [&_img]:my-4 [&_img]:max-w-full [&_img]:rounded-2xl [&_img]:shadow-[0_6px_22px_rgba(45,26,16,0.1)]',
  '[&_figure]:my-6 [&_figure]:overflow-hidden [&_figure]:rounded-2xl [&_figure]:border [&_figure]:border-[#E5D8BE] [&_figure]:bg-[#FAF6EC] [&_figure]:p-3 [&_figure]:text-center',
  '[&_figcaption]:mt-3 [&_figcaption]:text-center [&_figcaption]:text-sm [&_figcaption]:italic [&_figcaption]:text-[#6B5A4D]',
  // Quy tắc dự phòng cho nội dung HTML dán từ nguồn ngoài (vd. Bootstrap/Britannica)
  '[&_.mr-5]:mr-3 [&_.font-weight-bold]:font-bold [&_.d-flex]:flex [&_.d-flex]:flex-wrap [&_.d-flex]:items-baseline [&_.d-flex]:gap-1.5',
].join(' ');

function scrollToSection(id: string): void {
  const el = document.getElementById(id);
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function BlogEditorialSidebar({
  post,
  tocItems,
  tags,
  relatedPosts,
}: {
  post: PublicBlogPostSummary;
  tocItems: LessonTocEntry[];
  tags: string[];
  relatedPosts: BlogRelatedItem[];
}) {
  const authorUsername = post.author?.username;
  const authorDisplayName = post.author?.displayName?.trim() || authorUsername || 'Ban biên tập HISGO';
  const authorRoleLabel =
    (post.author?.role && AUTHOR_ROLE_LABELS[post.author.role]) ||
    AUTHOR_ROLE_LABELS[UserRole.USER];
  const initials = getInitials(authorDisplayName);

  return (
    <aside className="hidden xl:block">
      <div className="sticky top-24 space-y-4">
        {/* Author card */}
        <section className="blog-side-card rounded-2xl border border-[#E5D8BE] bg-[#FFFDF8] p-4 shadow-[0_6px_20px_rgba(91,56,22,0.05)]">
          <p className="blog-muted text-[10px] font-bold uppercase tracking-[0.18em] text-[#8A5A19]">
            Tác giả
          </p>
          <div className="mt-3 flex items-center gap-3">
            {post.author?.avatarUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={post.author.avatarUrl}
                alt={authorDisplayName}
                className="size-11 shrink-0 rounded-full border-2 border-[#D4AE67] object-cover"
              />
            ) : (
              <span className="grid size-11 shrink-0 place-items-center rounded-full border-2 border-[#D4AE67] bg-gradient-to-br from-[#7A1F24] to-[#561418] text-xs font-bold text-[#FFF6E3]">
                {initials}
              </span>
            )}
            <div className="min-w-0 flex-1">
              {authorUsername ? (
                <Link
                  href={`/cong-dong/thanh-vien/${encodeURIComponent(authorUsername)}`}
                  className="blog-heading block truncate text-sm font-bold text-[#2A1B14] transition hover:text-[#7A1F24] hover:underline"
                >
                  {authorDisplayName}
                </Link>
              ) : (
                <span className="blog-heading block text-sm font-bold text-[#2A1B14]">
                  {authorDisplayName}
                </span>
              )}
              <span className="blog-muted text-[11px] text-[#7D6E62]">
                {authorRoleLabel}
              </span>
            </div>
          </div>

          {post.author?.bio?.trim() && (
            <p className="blog-muted mt-2.5 line-clamp-3 text-xs leading-relaxed text-[#5C4C3F]">
              {post.author.bio.trim()}
            </p>
          )}

          <div className="mt-3.5 flex flex-wrap items-center gap-2">
            {post.author?.id && authorUsername && (
              <AuthorFollowButton
                authorId={post.author.id}
                authorUsername={authorUsername}
                variant={AuthorFollowVariant.PILL}
              />
            )}
            <Link
              href={`/cong-dong?shareBlog=${encodeURIComponent(post.slug)}`}
              className="blog-share-pill inline-flex items-center gap-1.5 rounded-full border border-[#D8C5A0] bg-[#FAF5E9] px-3 py-1.5 text-[11px] font-bold text-[#7A1F24] transition hover:border-[#7A1F24] hover:bg-[#F3E6CC]"
            >
              <Share2 size={12} />
              <span>Thảo luận</span>
            </Link>
          </div>
        </section>

        {/* Quick TOC card */}
        {tocItems.length > 0 && (
          <section className="blog-side-card rounded-2xl border border-[#E5D8BE] bg-[#FFFDF8] p-4 shadow-[0_6px_20px_rgba(91,56,22,0.05)]">
            <div className="blog-muted mb-2.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-[#8A5A19]">
              <List size={13} />
              <span>Mục lục bài viết ({tocItems.length})</span>
            </div>
            <nav aria-label="Mục lục bài viết">
              <ul className="space-y-1">
                {tocItems.map((item) => (
                  <li key={item.id}>
                    <a
                      href={`#${item.id}`}
                      onClick={(e) => {
                        e.preventDefault();
                        scrollToSection(item.id);
                      }}
                      className={`blog-side-link block rounded-lg py-1.5 pr-2 text-xs leading-snug text-[#4E4239] transition hover:bg-[#FAF4E6] hover:text-[#7A1F24] ${
                        item.level === 3 ? 'pl-5' : 'pl-2.5 font-semibold'
                      }`}
                    >
                      <span className="line-clamp-2">{item.text}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </section>
        )}

        {/* Tags card */}
        {tags.length > 0 && (
          <section className="blog-side-card rounded-2xl border border-[#E5D8BE] bg-[#FFFDF8] p-4 shadow-[0_6px_20px_rgba(91,56,22,0.05)]">
            <div className="blog-muted mb-2.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-[#8A5A19]">
              <Tag size={12} />
              <span>Chủ điểm</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {tags.map((tag) => (
                <Link
                  key={tag}
                  href={`/blog?tag=${encodeURIComponent(tag.replace(/^#/, ''))}`}
                  className="blog-chip rounded-full border border-[#E2D5B8] bg-[#FAF5E9] px-2.5 py-0.5 text-[11px] font-semibold text-[#7A1F24] transition hover:border-[#7A1F24]"
                >
                  #{tag.replace(/^#/, '')}
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Compact related posts */}
        {relatedPosts.length > 0 && (
          <section className="blog-side-card rounded-2xl border border-[#E5D8BE] bg-[#FFFDF8] p-4 shadow-[0_6px_20px_rgba(91,56,22,0.05)]">
            <p className="blog-muted mb-3 text-[10px] font-bold uppercase tracking-[0.18em] text-[#8A5A19]">
              Đọc tiếp trên Blog
            </p>
            <ul className="space-y-3">
              {relatedPosts.map(({ post: item }) => (
                <li
                  key={item.slug}
                  className="border-b border-[#EFE5D1] pb-2.5 last:border-b-0 last:pb-0"
                >
                  <Link
                    href={`/blog/${item.slug}`}
                    className="blog-side-link group block rounded-md text-xs font-bold leading-snug text-[#2A1B14] transition hover:text-[#7A1F24]"
                  >
                    <span className="line-clamp-2">{item.title}</span>
                    <span className="blog-muted mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-[#8A5A19] group-hover:underline">
                      Đọc bài <ArrowRight size={11} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </aside>
  );
}

function BlogDiscussionCallout({ slug }: { slug: string }) {
  return (
    <section className="blog-discussion mt-10 rounded-[22px] border border-[#DFD1B8] bg-[#FAF5E6] p-6 md:p-8">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0 max-w-xl space-y-2">
          <p className="blog-muted inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.2em] text-[#7A1F24]">
            <MessageSquare size={14} />
            <span>Không gian thảo luận tập trung</span>
          </p>
          <h2 className="blog-heading font-[family-name:var(--font-heading)] text-2xl font-bold leading-snug text-[#2A1B14]">
            Thảo luận &amp; phản biện bài viết trên Cộng đồng Sử học
          </h2>
          <p className="blog-muted text-sm leading-relaxed text-[#5C4E3C]">
            Để mọi góc nhìn, tư liệu bổ sung và ý kiến phản biện được kết nối tập trung,
            tính năng bình luận cho các bài chuyên khảo được tích hợp trực tiếp tại Diễn
            đàn Cộng đồng HISGO.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            href={`/cong-dong?shareBlog=${encodeURIComponent(slug)}`}
            className="inline-flex items-center gap-2 rounded-full bg-[#7A1F24] px-5 py-3 text-xs font-bold uppercase tracking-[0.14em] text-[#FAF5E6] transition-colors hover:bg-[#651A1E]"
          >
            <Share2 size={14} />
            <span>Chia sẻ &amp; Thảo luận</span>
          </Link>
          <Link
            href="/cong-dong"
            className="blog-secondary-btn inline-flex items-center gap-2 rounded-full border border-[#D8C8AA] bg-[#FDF9F0] px-5 py-3 text-xs font-bold uppercase tracking-[0.14em] text-[#2A1B14] transition-colors hover:border-[#8A5A19] hover:bg-[#F1E6D0]"
          >
            <Users size={14} />
            <span>Vào Cộng đồng</span>
          </Link>
        </div>
      </div>
    </section>
  );
}

function BlogRelatedGrid({
  relatedPosts,
  accentPalette,
}: {
  relatedPosts: BlogRelatedItem[];
  accentPalette: readonly string[];
}) {
  if (relatedPosts.length === 0) return null;

  return (
    <section className="mt-12 border-t border-[var(--border)] pt-8">
      <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="blog-muted text-[10px] font-bold uppercase tracking-[0.22em] text-[#8a4d2d]">
            Khám phá thêm
          </p>
          <h2 className="blog-heading mt-1 font-[family-name:var(--font-heading)] text-2xl font-bold tracking-tight text-[var(--ink)] md:text-3xl">
            Bài viết liên quan
          </h2>
        </div>
        <Link
          href="/blog"
          className="blog-muted text-xs font-semibold uppercase tracking-[0.14em] text-[#8a4d2d] transition hover:text-[var(--ink)]"
        >
          Xem tất cả blog →
        </Link>
      </div>

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {relatedPosts.map(({ post: item, tags: itemTags, index }) => (
          <article
            key={item.slug}
            className="blog-related-card group flex flex-col overflow-hidden rounded-[22px] border border-[#E5D8BE] bg-[#FFFDF8] shadow-[0_4px_16px_rgba(20,35,63,0.03)] transition-all duration-200 hover:-translate-y-1 hover:border-[#8a4d2d] hover:shadow-[0_12px_28px_rgba(20,35,63,0.08)]"
          >
            <Link
              href={`/blog/${item.slug}`}
              className="relative aspect-[16/10] overflow-hidden bg-[var(--bg-page)]"
            >
              {item.coverImageUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={item.coverImageUrl}
                  alt={item.title}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
              ) : (
                <div
                  className={`h-full w-full bg-gradient-to-br ${
                    accentPalette[index % accentPalette.length]
                  } opacity-80`}
                />
              )}
              {itemTags.length > 0 && (
                <span className="absolute bottom-3 left-3 rounded-full border border-white/30 bg-black/40 px-2.5 py-0.5 text-[9px] uppercase tracking-[0.16em] text-white backdrop-blur-sm">
                  #{itemTags[0].replace(/^#/, '')}
                </span>
              )}
            </Link>

            <div className="flex flex-1 flex-col p-4 md:p-5">
              <div className="blog-muted mb-2 flex items-center gap-3 text-[10px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
                <span className="inline-flex items-center gap-1.5">
                  <CalendarDays size={12} />
                  {item.publishedAt
                    ? new Date(item.publishedAt).toLocaleDateString('vi-VN')
                    : 'Mới cập nhật'}
                </span>
                <span>•</span>
                {item.author?.username ? (
                  <Link
                    href={`/blog?author=${encodeURIComponent(item.author.username)}`}
                    className="transition-colors hover:text-[#8a4d2d] hover:underline"
                  >
                    {item.author.username}
                  </Link>
                ) : (
                  <span>HISGO</span>
                )}
              </div>

              <h3 className="blog-heading mb-2 line-clamp-2 font-[family-name:var(--font-heading)] text-lg font-bold leading-snug text-[#2A1B14] transition-colors group-hover:text-[#7A1F24]">
                <Link href={`/blog/${item.slug}`}>{item.title}</Link>
              </h3>

              {item.excerpt && (
                <p className="blog-muted line-clamp-2 text-xs leading-relaxed text-[#5C4E3C]">
                  {item.excerpt}
                </p>
              )}

              <div className="mt-auto pt-3">
                <Link
                  href={`/blog/${item.slug}`}
                  className="blog-muted inline-flex items-center text-xs font-semibold text-[#7A1F24] transition group-hover:underline"
                >
                  Đọc tiếp →
                </Link>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

export function BlogReaderWorkspace({
  post,
  htmlWithIds,
  tocItems,
  readingMinutes,
  tags,
  references,
  excerptParagraphs,
  relatedPosts,
  accentPalette,
}: BlogReaderWorkspaceProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  const viewedPostIdRef = useRef<string | null>(null);
  const { prefs, focusMode, setFocusMode, readingControls } = useReadingControls();

  useEffect(() => {
    if (!post.id || viewedPostIdRef.current === post.id) return;
    viewedPostIdRef.current = post.id;
    void BlogApiService.incrementView(post.id).catch((err) => {
      console.warn('Không ghi nhận được lượt xem bài Blog:', err);
    });
  }, [post.id]);

  useLessonMedia(contentRef, htmlWithIds);
  const annotationTooltip = useLessonAnnotations(contentRef, htmlWithIds);

  const sanitizedMarkup = useMemo(
    () => ({ __html: sanitizeRichHtml(htmlWithIds) }),
    [htmlWithIds],
  );

  useEffect(() => {
    document.body.dataset.readingTheme = prefs.theme;
    return () => {
      delete document.body.dataset.readingTheme;
    };
  }, [prefs.theme]);

  const dateLabel = formatPublishedDate(post.publishedAt) ?? 'Mới cập nhật';
  const updatedDateLabel = hasMeaningfulUpdate(post.publishedAt, post.updatedAt)
    ? formatPublishedDate(post.updatedAt)
    : null;

  const wrapperWidthClass = BLOG_WRAPPER_WIDTH_CLASS[prefs.contentWidth];
  const textSizeClass = BLOG_TEXT_SIZE_CLASS[prefs.textSize];
  const lineSpacingClass = BLOG_LINE_SPACING_CLASS[prefs.lineSpacing];
  const contentWidthClass = BLOG_CONTENT_WIDTH_CLASS[prefs.contentWidth];

  return (
    <div
      className={`ue-reader-theme-wrap ue-theme-${prefs.theme} ${
        focusMode ? 'ue-focus-mode-active' : ''
      }`}
    >
      <div
        className={`mx-auto ${wrapperWidthClass} px-4 py-8 sm:px-6 md:py-10 xl:pl-[4.75rem] pb-24 transition-[max-width] duration-300`}
      >
        <div
          className={
            focusMode
              ? 'mx-auto w-full'
              : 'grid grid-cols-1 gap-8 xl:grid-cols-[minmax(0,1fr)_280px]'
          }
        >
          {/* Main editorial reading paper card */}
          <div className="min-w-0">
            {!focusMode && (
              <div className="mb-4">
                <SmartBackButton
                  fallbackHref="/blog"
                  label="Quay lại Blog"
                  className="blog-muted inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)] transition-colors hover:text-[var(--ink)] cursor-pointer"
                />
              </div>
            )}

            <article
              className={`blog-paper ue-article-col ${textSizeClass} ${lineSpacingClass} ${contentWidthClass} rounded-[24px] border border-[#E5D8BE] border-t-[3px] border-t-[#7A1F24] bg-[#FFFDF8] p-5 shadow-[0_12px_32px_rgba(91,56,22,0.06)] sm:p-8 md:p-10`}
            >
              {/* Integrated Editorial Hero */}
              <header className="mb-7 border-b border-[#ECE2CE] pb-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="blog-muted flex flex-wrap items-center gap-2 text-[11px] font-semibold text-[#6B5A4D]">
                    <span className="blog-eyebrow-pill inline-flex items-center rounded-full border border-[#DFC7BE] bg-[#FAF0EE] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-[0.1em] text-[#7A1F24]">
                      Blog Cộng đồng
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <CalendarDays size={13} />
                      {dateLabel}
                    </span>
                    {updatedDateLabel && (
                      <>
                        <span>·</span>
                        <span>Cập nhật {updatedDateLabel}</span>
                      </>
                    )}
                    <span>·</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock size={13} />~{readingMinutes} phút đọc
                    </span>
                  </div>

                  {focusMode && (
                    <button
                      type="button"
                      onClick={() => setFocusMode(false)}
                      className="blog-share-pill cursor-pointer rounded-full border border-[#D8C5A0] px-3 py-1 text-xs font-semibold text-[#6B5A4D] transition hover:border-[#7A1F24] hover:text-[#7A1F24]"
                    >
                      Thoát tập trung
                    </button>
                  )}
                </div>

                <h1 className="blog-heading mt-4 font-[family-name:var(--font-heading)] text-3xl font-bold leading-[1.16] tracking-[-0.02em] text-[#241811] md:text-[2.5rem]">
                  {post.title}
                </h1>

                {excerptParagraphs.length > 0 && (
                  <div className="blog-excerpt mt-5 rounded-r-xl border-l-[3px] border-l-[#7A1F24] bg-[#FAF6EC] px-4 py-3.5 md:px-5">
                    {excerptParagraphs.map((paragraph, index) => (
                      <p
                        key={`excerpt-${index}`}
                        className="text-[1.02rem] leading-[1.78]"
                        style={{ whiteSpace: 'pre-wrap' }}
                      >
                        {paragraph}
                      </p>
                    ))}
                  </div>
                )}

                <div className="blog-muted mt-5 flex flex-wrap items-center gap-x-4 gap-y-2.5 text-xs text-[#6B5A4D]">
                  <span className="inline-flex flex-wrap items-center gap-2">
                    <span>Viết bởi</span>
                    <AuthorHoverLink
                      author={post.author}
                      fallbackLabel="Ban biên tập HISGO"
                      linkClassName="blog-heading font-bold text-[#2A1B14] underline-offset-2 transition hover:text-[#7A1F24] hover:underline"
                      fallbackClassName="blog-heading font-bold text-[#2A1B14]"
                    />
                    {post.author?.username && (
                      <AuthorFollowButton
                        authorId={post.author.id}
                        authorUsername={post.author.username}
                        variant={AuthorFollowVariant.PILL}
                      />
                    )}
                  </span>

                  <Link
                    href={`/cong-dong?shareBlog=${encodeURIComponent(post.slug)}`}
                    className="blog-share-pill inline-flex items-center gap-1.5 rounded-full border border-[#DFD1B4] bg-[#FAF6EC] px-3.5 py-1.5 text-[11px] font-bold text-[#7A1F24] transition hover:border-[#7A1F24] hover:bg-[#F3E6CC] sm:ml-auto"
                  >
                    <Share2 size={12} />
                    <span>Chia sẻ lên Cộng đồng</span>
                  </Link>
                </div>
              </header>

              {post.coverImageUrl && (
                <div className="mb-6 overflow-hidden rounded-2xl border border-[#E5D8BE] bg-[#FAF6EC]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={post.coverImageUrl}
                    alt={post.title}
                    className="h-64 w-full object-cover md:h-80"
                  />
                </div>
              )}

              {tags.length > 0 && (
                <div className="mb-6 flex flex-wrap gap-2">
                  {tags.map((tag) => (
                    <Link
                      key={tag}
                      href={`/blog?tag=${encodeURIComponent(tag.replace(/^#/, ''))}`}
                      className="blog-chip rounded-full border border-[#E2D5B8] bg-[#FAF5E9] px-3 py-1 text-[11px] font-semibold tracking-[0.04em] text-[#7A1F24] transition hover:border-[#7A1F24]"
                    >
                      #{tag.replace(/^#/, '')}
                    </Link>
                  ))}
                </div>
              )}

              {/* Article body */}
              <div
                ref={contentRef}
                className={BLOG_ARTICLE_CONTENT_CLASS}
                dangerouslySetInnerHTML={sanitizedMarkup}
              />

              {/* References */}
              {references.length > 0 && (
                <div className="mt-10 space-y-3 border-t border-[#E5D8BE] pt-5">
                  <p className="blog-muted text-[11px] font-bold uppercase tracking-[0.18em] text-[#8A5A19]">
                    Tài liệu tham khảo
                  </p>
                  <ul className="list-disc space-y-2 pl-5 text-[0.95rem] leading-7">
                    {references.map((reference, index) => {
                      const safeHref = getSafeExternalHref(reference.url);
                      return (
                        <li
                          key={`${reference.title || reference.source || 'source'}-${index}`}
                        >
                          {safeHref ? (
                            <a
                              href={safeHref}
                              target="_blank"
                              rel="noreferrer"
                              className="blog-muted font-medium underline underline-offset-3 hover:opacity-80"
                            >
                              {reference.title || 'Nguồn tham khảo'}
                            </a>
                          ) : (
                            <span>{reference.title || 'Nguồn tham khảo'}</span>
                          )}
                          {reference.source && (
                            <span className="blog-muted text-[#7D6E62]">
                              {' '}
                              — {reference.source}
                            </span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              {!focusMode && <BlogDiscussionCallout slug={post.slug} />}
            </article>
          </div>

          {/* Right sticky editorial sidebar */}
          {!focusMode && (
            <BlogEditorialSidebar
              post={post}
              tocItems={tocItems}
              tags={tags}
              relatedPosts={relatedPosts}
            />
          )}
        </div>

        {!focusMode && (
          <BlogRelatedGrid relatedPosts={relatedPosts} accentPalette={accentPalette} />
        )}

        {annotationTooltip}
        <ReadingAidsPanel
          contentRef={contentRef}
          htmlTrigger={htmlWithIds}
          toc={tocItems}
          entities={[]}
          readingControls={readingControls}
        />
      </div>
    </div>
  );
}
