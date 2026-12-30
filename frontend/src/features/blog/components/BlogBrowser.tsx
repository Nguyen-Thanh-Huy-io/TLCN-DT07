'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, RotateCcw, Search, X } from 'lucide-react';
import { KeyboardKey } from '@/constants/enums';
import { useInfiniteScrollObserver } from '@/features/community/hooks/useCommunityFeedHooks';
import { GuidedTourButton } from '@/features/guided-tour/components/GuidedTourTrigger';
import { TourId } from '@/features/guided-tour/utils/tour.registry';
import { UserAvatar } from '@/components/common/UserAvatar';
import {
  BlogComposerBar,
  BlogPostRow,
  BlogRowSkeletonList,
  type BlogCardItem,
} from './BlogLandingParts';

export type BlogPostCardItem = BlogCardItem;

interface BlogBrowserProps {
  posts: BlogPostCardItem[];
  featuredSection?: ReactNode;
}

const BLOG_LIST_PAGE_SIZE = 6;
const LAZY_REVEAL_DELAY_MS = 180;
const SEARCH_DROPDOWN_LIMIT = 6;

function normalizeSearch(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

function filterBlogPosts(posts: BlogPostCardItem[], query: string): BlogPostCardItem[] {
  const normalizedQuery = normalizeSearch(query.trim());
  if (!normalizedQuery) return posts;
  return posts.filter((post) => {
    const postSearchContent = `${post.title} ${post.excerpt} ${post.author} ${post.tags.join(' ')}`;
    return normalizeSearch(postSearchContent).includes(normalizedQuery);
  });
}

function BlogSearchDropdownInput({
  posts,
  query,
  onQueryChange,
}: {
  readonly posts: BlogPostCardItem[];
  readonly query: string;
  readonly onQueryChange: (value: string) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const matchedPosts = useMemo(
    () => filterBlogPosts(posts, query).slice(0, SEARCH_DROPDOWN_LIMIT),
    [posts, query],
  );
  const trimmed = query.trim();

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  return (
    <div
      ref={containerRef}
      className="relative w-full min-w-0 flex-1 lg:w-[300px] lg:flex-none xl:w-[340px]"
    >
      <div className="relative">
        <Search
          size={17}
          className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#7d5d3d]"
        />
        <input
          type="text"
          role="combobox"
          value={query}
          onFocus={() => setIsOpen(true)}
          onChange={(e) => {
            onQueryChange(e.target.value);
            setIsOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === KeyboardKey.ESCAPE) setIsOpen(false);
          }}
          placeholder="Tìm bài viết, tác giả..."
          aria-label="Tìm kiếm bài viết Blog"
          aria-expanded={isOpen}
          aria-controls="blog-search-dropdown"
          className="min-h-[56px] w-full rounded-2xl border border-[#d8d0c5] bg-[#fffdf9] py-2.5 pl-11 pr-10 text-sm text-[#1f2a2b] placeholder-[#7d6e60] shadow-[0_6px_18px_rgba(32,29,20,0.04)] outline-none transition focus:border-[#8a4d2d] focus:ring-1 focus:ring-[#8a4d2d]"
        />
        {query ? (
          <button
            type="button"
            onClick={() => {
              onQueryChange('');
              setIsOpen(true);
            }}
            className="absolute right-3.5 top-1/2 -translate-y-1/2 cursor-pointer text-[#7d6e60] transition hover:text-[#1f2a2b]"
            aria-label="Xóa từ khóa tìm kiếm"
          >
            <X size={16} />
          </button>
        ) : null}
      </div>

      {isOpen ? (
        <div
          id="blog-search-dropdown"
          role="listbox"
          aria-label="Kết quả tìm kiếm bài viết Blog"
          className="absolute inset-x-0 top-full z-40 mt-2 overflow-hidden rounded-2xl border border-[#d7c7b2] bg-[#fffdf9] shadow-[0_20px_48px_rgba(31,42,43,0.16)]"
        >
          <div className="flex items-center justify-between border-b border-[#efe3d8] bg-[#faf5ec] px-4 py-2 text-[11px] font-bold uppercase tracking-[0.12em] text-[#7d5d3d]">
            <span>{trimmed ? `Kết quả cho "${trimmed}"` : 'Gợi ý bài viết nổi bật'}</span>
            <span className="tabular-nums">{matchedPosts.length} bài</span>
          </div>

          {matchedPosts.length === 0 ? (
            <div className="px-4 py-6 text-center text-xs text-[#6d5c4c]">
              Không tìm thấy bài blog nào khớp với &ldquo;{trimmed}&rdquo;.
            </div>
          ) : (
            <ul className="max-h-[380px] divide-y divide-[#efe3d8] overflow-y-auto">
              {matchedPosts.map((post) => (
                <li key={post.slug}>
                  <Link
                    href={`/blog/${post.slug}`}
                    onClick={() => setIsOpen(false)}
                    className="group flex items-center gap-3 px-3.5 py-2.5 transition hover:bg-[#faf5ec]"
                  >
                    <div className="h-12 w-16 shrink-0 overflow-hidden rounded-lg border border-[#e6d9c7] bg-[#efe5d2]">
                      {post.image ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={post.image}
                          alt={post.title}
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className={`h-full w-full bg-gradient-to-br ${post.accent}`} />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-[13px] font-semibold leading-snug text-[#1f2a2b] transition group-hover:text-[#8a4d2d]">
                        {post.title}
                      </p>
                      <p className="mt-0.5 flex items-center gap-1.5 truncate text-[11px] text-[#7d5d3d]">
                        <UserAvatar
                          src={post.authorAvatarUrl}
                          name={post.author}
                          alt=""
                          className="h-4 w-4 border border-[#dfd2be] text-[8px] font-bold"
                          fallbackClassName="bg-[#efe3d8] text-[#7A1F24]"
                        />
                        <span className="truncate">
                          {post.author} · {post.date}
                        </span>
                      </p>
                    </div>
                    <ArrowRight
                      size={14}
                      className="shrink-0 text-[#b5a490] transition group-hover:translate-x-0.5 group-hover:text-[#8a4d2d]"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}

export function BlogBrowser({ posts, featuredSection }: BlogBrowserProps) {
  const [query, setQuery] = useState('');

  const filterKey = `${query.trim().toLowerCase()}::${posts.length}`;
  const [prevFilterKey, setPrevFilterKey] = useState(filterKey);
  const [visibleCount, setVisibleCount] = useState(BLOG_LIST_PAGE_SIZE);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const loadTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  if (filterKey !== prevFilterKey) {
    setPrevFilterKey(filterKey);
    setVisibleCount(BLOG_LIST_PAGE_SIZE);
    setIsLoadingMore(false);
  }

  useEffect(() => {
    return () => {
      if (loadTimerRef.current) {
        clearTimeout(loadTimerRef.current);
        loadTimerRef.current = null;
      }
    };
  }, [filterKey]);

  const filteredPosts = useMemo(() => filterBlogPosts(posts, query), [posts, query]);

  const isFiltering = query.trim().length > 0;
  const hasMore = visibleCount < filteredPosts.length;
  const remainingCount = Math.max(0, filteredPosts.length - visibleCount);

  const handleLoadMore = useCallback(() => {
    if (isLoadingMore || visibleCount >= filteredPosts.length) return;
    setIsLoadingMore(true);
    loadTimerRef.current = setTimeout(() => {
      setVisibleCount((prev) =>
        Math.min(prev + BLOG_LIST_PAGE_SIZE, filteredPosts.length),
      );
      setIsLoadingMore(false);
      loadTimerRef.current = null;
    }, LAZY_REVEAL_DELAY_MS);
  }, [filteredPosts.length, isLoadingMore, visibleCount]);

  const sentinelRef = useInfiniteScrollObserver({
    enabled: hasMore,
    isLoading: isLoadingMore,
    triggerKey: visibleCount,
    rootMargin: '400px 0px',
    onLoadMore: handleLoadMore,
  });

  const handleResetFilters = () => {
    setQuery('');
  };

  const visiblePosts = filteredPosts.slice(0, visibleCount);

  return (
    <div className="space-y-8">
      {/* Hàng ngang: Ô viết bài + Ô tìm kiếm + Hướng dẫn (gọn trên 1 hàng từ lg, không tràn mép phải) */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <BlogComposerBar className="min-w-0 flex-1" />
        <div className="flex min-w-0 flex-wrap items-center gap-2.5 sm:flex-nowrap lg:shrink-0">
          <BlogSearchDropdownInput
            posts={posts}
            query={query}
            onQueryChange={setQuery}
          />
          <GuidedTourButton
            tourId={TourId.BLOG}
            className="shrink-0 whitespace-nowrap"
          />
        </div>
      </div>

      {/* Khối bài nổi bật + Xu hướng tuần */}
      {featuredSection ? <div>{featuredSection}</div> : null}

      <section className="space-y-4">
        {isFiltering ? (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#536560]">
            <p>
              Tìm thấy{' '}
              <strong className="font-semibold text-[#1f2a2b]">
                {filteredPosts.length}
              </strong>{' '}
              bài viết cho từ khóa &ldquo;
              <span className="font-semibold text-[#1f2a2b]">{query.trim()}</span>
              &rdquo;
            </p>
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex cursor-pointer items-center gap-1 font-semibold text-[#8a4d2d] hover:underline"
            >
              <RotateCcw size={12} />
              <span>Xóa tìm kiếm</span>
            </button>
          </div>
        ) : null}

        {filteredPosts.length === 0 ? (
          <div className="rounded-[24px] border border-dashed border-[#d7c7b2] bg-[#fffdf9]/80 p-12 text-center shadow-sm">
            <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-[#8a4d2d]">
              Không tìm thấy
            </p>
            <h3 className="mb-3 font-[family-name:var(--font-heading)] text-2xl text-[#1f2a2b]">
              Không có bài viết nào phù hợp
            </h3>
            <p className="mx-auto mb-6 max-w-md text-sm leading-relaxed text-[#536560]">
              Không tìm thấy bài viết nào khớp với từ khóa hiện tại. Bạn vui lòng thử lại với từ khóa khác.
            </p>
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#7A1F24] px-5 py-2.5 text-xs font-bold uppercase tracking-[0.14em] text-white shadow-sm transition hover:bg-[#5E161A]"
            >
              <RotateCcw size={14} />
              <span>Xem tất cả bài viết</span>
            </button>
          </div>
        ) : (
          <div>
            <div className="divide-y divide-[#dfd2be] border-t border-[#dfd2be]">
              {visiblePosts.map((post, index) => (
                <BlogPostRow
                  key={post.slug}
                  post={post}
                  priorityImage={index === 0}
                />
              ))}
            </div>

            {hasMore || isLoadingMore ? (
              <div ref={sentinelRef}>
                {isLoadingMore ? (
                  <BlogRowSkeletonList count={Math.min(2, remainingCount || 2)} />
                ) : (
                  <div className="border-t border-[#dfd2be] py-5 text-center">
                    <button
                      type="button"
                      onClick={handleLoadMore}
                      className="inline-flex h-10 cursor-pointer items-center rounded-full border border-[#d7c7b2] bg-[#fffdf9] px-6 text-xs font-bold uppercase tracking-[0.14em] text-[#1f2a2b] transition hover:border-[#8a4d2d] hover:text-[#8a4d2d]"
                    >
                      Tải thêm bài viết ({remainingCount} bài còn lại)
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <p className="border-t border-[#dfd2be] py-4 text-center text-xs text-[#7d5d3d]">
                Đã hiển thị tất cả {filteredPosts.length} bài viết.
              </p>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
