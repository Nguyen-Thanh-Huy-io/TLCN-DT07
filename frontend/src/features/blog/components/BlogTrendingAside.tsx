'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Eye, TrendingUp } from 'lucide-react';
import type { BlogCardItem } from './BlogLandingParts';

const VISIBLE_SLOT_COUNT = 5;
const TICKER_INTERVAL_MS = 4500;

interface BlogTrendingAsideProps {
  readonly posts: BlogCardItem[];
}

/**
 * Cột "Đọc nhiều · Xu hướng tuần" kéo dài kín chiều cao khối bên cạnh Slider,
 * tự động cuộn mượt lên bài mới theo chu kỳ (tạm dừng khi di chuột vào).
 */
export function BlogTrendingAside({ posts }: BlogTrendingAsideProps) {
  const [offset, setOffset] = useState(0);
  const [paused, setPaused] = useState(false);

  const total = posts.length;
  const visibleCount = Math.min(VISIBLE_SLOT_COUNT, total);
  const canRotate = total > visibleCount;

  useEffect(() => {
    if (!canRotate || paused) return undefined;
    const timer = setInterval(() => {
      setOffset((prev) => (prev + 1) % total);
    }, TICKER_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [canRotate, paused, total]);

  if (total === 0) return null;

  const visibleItems = Array.from({ length: visibleCount }, (_, slotIdx) => {
    const postIdx = (offset + slotIdx) % total;
    return {
      post: posts[postIdx],
      rank: postIdx + 1,
    };
  });

  return (
    <aside
      className="h-full"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="flex h-full flex-col rounded-[28px] border border-[#d7c7b2] bg-[#fffdf9] p-6 shadow-[0_24px_50px_rgba(31,42,43,0.06)]">
        <div className="mb-4 flex shrink-0 items-center justify-between border-b border-[#efe3d8] pb-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#8a4d2d]/10 text-[#8a4d2d]">
              <TrendingUp size={16} />
            </span>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#8a4d2d]">
                Đọc nhiều
              </p>
              <h3 className="font-[family-name:var(--font-heading)] text-xl leading-tight text-[#1f2a2b]">
                Xu hướng tuần
              </h3>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#7d5d3d]">
            {canRotate && (
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  paused ? 'bg-[#b5a490]' : 'bg-[#8a4d2d] animate-pulse'
                }`}
              />
            )}
            <span>Top nổi bật</span>
          </span>
        </div>

        <div className="relative flex-1 overflow-hidden">
          <ul className="flex h-full flex-col justify-between divide-y divide-[#efe3d8]">
            <AnimatePresence initial={false} mode="popLayout">
              {visibleItems.map(({ post, rank }) => (
                <motion.li
                  key={post.slug}
                  layout
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                  className="flex flex-1 items-center py-3 first:pt-1 last:pb-1"
                >
                  <Link
                    href={`/blog/${post.slug}`}
                    className="group flex w-full items-start gap-3.5"
                  >
                    <span className="font-[family-name:var(--font-heading)] text-2xl font-bold leading-none tabular-nums text-[#d7c7b2] transition group-hover:text-[#8a4d2d]">
                      {String(rank).padStart(2, '0')}
                    </span>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#7d5d3d]">
                        <span>{post.category}</span>
                        <span>•</span>
                        <span>{post.date}</span>
                        {typeof post.viewCount === 'number' && post.viewCount > 0 ? (
                          <>
                            <span>•</span>
                            <span className="inline-flex items-center gap-0.5 tabular-nums">
                              <Eye size={10} />
                              {post.viewCount}
                            </span>
                          </>
                        ) : null}
                      </div>
                      <h4 className="line-clamp-2 text-sm font-semibold leading-snug text-[#1f2a2b] transition group-hover:text-[#8a4d2d]">
                        {post.title}
                      </h4>
                    </div>
                  </Link>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </div>

        <div className="mt-4 shrink-0 rounded-2xl border border-[#efe3d8] bg-[#fbf7f0] px-4 py-3 text-center">
          <p className="text-xs text-[#536560]">
            Góp phần gìn giữ và lan tỏa tri thức cùng cộng đồng HISGO
          </p>
          <Link
            href="/blog/create"
            className="mt-1.5 inline-flex items-center justify-center text-xs font-bold text-[#8a4d2d] hover:underline"
          >
            Viết bài chia sẻ →
          </Link>
        </div>
      </div>
    </aside>
  );
}
