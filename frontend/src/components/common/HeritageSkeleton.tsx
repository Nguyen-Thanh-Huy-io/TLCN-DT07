import React from 'react';

const GRID_CARD_INDICES = [0, 1, 2, 3, 4, 5] as const;
const TIMELINE_ITEM_INDICES = [0, 1, 2, 3] as const;
const FEED_POST_INDICES = [0, 1, 2] as const;
const STAT_CARD_INDICES = [0, 1, 2, 3] as const;

export function SkeletonBlock({ className = '' }: { className?: string }) {
  return <div aria-hidden="true" className={`hisgo-skeleton rounded-xl ${className}`} />;
}

/** Khung trang chờ giữ nguyên header đỏ son + nền giấy cổ để chuyển trang không bị giật */
export function PageSkeletonShell({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="min-h-screen bg-[#F5EEDC] text-[#14233F]"
      role="status"
      aria-live="polite"
      aria-label="Đang tải nội dung trang"
    >
      <div className="sticky top-0 z-40 h-16 md:h-[76px] w-full border-b border-[#D4AE67]/30 bg-gradient-to-r from-[#4E1015] via-[#65171D] to-[#4E1015] shadow-[0_4px_20px_rgba(40,8,12,0.2)]">
        <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="hisgo-skeleton-dark h-9 w-9 rounded-full" />
            <div className="hisgo-skeleton-dark h-6 w-24 rounded-lg" />
          </div>
          <div className="hidden xl:flex items-center gap-5">
            <div className="hisgo-skeleton-dark h-4 w-20 rounded-md" />
            <div className="hisgo-skeleton-dark h-4 w-28 rounded-md" />
            <div className="hisgo-skeleton-dark h-4 w-20 rounded-md" />
            <div className="hisgo-skeleton-dark h-4 w-24 rounded-md" />
          </div>
          <div className="flex items-center gap-2.5">
            <div className="hisgo-skeleton-dark h-9 w-9 rounded-full" />
            <div className="hisgo-skeleton-dark hidden sm:block h-9 w-28 rounded-full" />
          </div>
        </div>
      </div>

      <main className="mx-auto w-full max-w-[1280px] px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        {children}
      </main>
    </div>
  );
}

/** Skeleton cho trang lưới 3 cột (/bai-viet, /blog) */
export function ArticleGridSkeleton() {
  return (
    <PageSkeletonShell>
      <div className="mb-8 space-y-3 border-b border-[#d7c7b2] pb-6">
        <SkeletonBlock className="h-3.5 w-24 rounded-full" />
        <SkeletonBlock className="h-10 w-72 max-w-full" />
        <SkeletonBlock className="h-4 w-full max-w-xl" />
      </div>

      <div className="mb-6 flex flex-wrap items-center gap-3">
        <SkeletonBlock className="h-11 flex-1 min-w-[220px] rounded-full" />
        <SkeletonBlock className="h-11 w-36 rounded-full" />
        <SkeletonBlock className="h-11 w-28 rounded-full" />
      </div>

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {GRID_CARD_INDICES.map((idx) => (
          <div
            key={idx}
            className="overflow-hidden rounded-2xl border border-[#d7c7b2]/80 bg-[#FAF6EA] p-4 shadow-xs"
          >
            <SkeletonBlock className="aspect-[16/10] w-full rounded-xl" />
            <SkeletonBlock className="mt-4 h-3 w-24 rounded-full" />
            <SkeletonBlock className="mt-2.5 h-6 w-5/6" />
            <SkeletonBlock className="mt-2 h-4 w-full" />
            <SkeletonBlock className="mt-1.5 h-4 w-4/5" />
            <div className="mt-4 flex items-center justify-between pt-3 border-t border-[#e5d8bf]">
              <SkeletonBlock className="h-3.5 w-24 rounded-full" />
              <SkeletonBlock className="h-3.5 w-14 rounded-full" />
            </div>
          </div>
        ))}
      </div>
    </PageSkeletonShell>
  );
}

/** Skeleton cho trang chi tiết đọc bài (/bai-viet/[slug], /blog/[slug], /bai-hoc/[slug]) */
export function ArticleDetailSkeleton() {
  return (
    <PageSkeletonShell>
      <SkeletonBlock className="mb-5 h-8 w-28 rounded-full" />
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-5 rounded-3xl border border-[#d7c7b2]/80 bg-[#FAF6EA] p-6 sm:p-8">
          <SkeletonBlock className="h-4 w-32 rounded-full" />
          <SkeletonBlock className="h-10 w-11/12" />
          <SkeletonBlock className="h-10 w-3/4" />
          <div className="flex items-center gap-3 pt-1">
            <SkeletonBlock className="h-9 w-9 rounded-full" />
            <SkeletonBlock className="h-4 w-36" />
            <SkeletonBlock className="h-4 w-24" />
          </div>
          <SkeletonBlock className="aspect-[16/9] w-full rounded-2xl" />
          <div className="space-y-3 pt-2">
            <SkeletonBlock className="h-4 w-full" />
            <SkeletonBlock className="h-4 w-full" />
            <SkeletonBlock className="h-4 w-11/12" />
            <SkeletonBlock className="h-4 w-5/6" />
            <SkeletonBlock className="mt-4 h-6 w-2/5" />
            <SkeletonBlock className="h-4 w-full" />
            <SkeletonBlock className="h-4 w-10/12" />
          </div>
        </div>

        <aside className="hidden lg:block space-y-4">
          <div className="rounded-2xl border border-[#d7c7b2]/80 bg-[#FAF6EA] p-5 space-y-3">
            <SkeletonBlock className="h-5 w-32" />
            <SkeletonBlock className="h-4 w-full" />
            <SkeletonBlock className="h-4 w-5/6" />
            <SkeletonBlock className="h-4 w-4/5" />
          </div>
          <div className="rounded-2xl border border-[#d7c7b2]/80 bg-[#FAF6EA] p-5 space-y-3">
            <SkeletonBlock className="h-5 w-36" />
            <SkeletonBlock className="h-24 w-full rounded-xl" />
          </div>
        </aside>
      </div>
    </PageSkeletonShell>
  );
}

/** Skeleton cho Dòng thời gian & Giai đoạn (/dong-thoi-gian, /giai-doan/[slug]) */
export function TimelineSkeleton() {
  return (
    <PageSkeletonShell>
      <div className="mb-8 rounded-3xl border border-[#d7c7b2]/80 bg-[#FAF6EA] p-6 sm:p-8 space-y-3">
        <SkeletonBlock className="h-3.5 w-32 rounded-full" />
        <SkeletonBlock className="h-10 w-80 max-w-full" />
        <SkeletonBlock className="h-4 w-full max-w-2xl" />
      </div>

      <div className="space-y-5">
        {TIMELINE_ITEM_INDICES.map((idx) => (
          <div
            key={idx}
            className="grid gap-4 rounded-2xl border border-[#d7c7b2]/80 bg-[#FAF6EA] p-5 md:grid-cols-[180px_minmax(0,1fr)]"
          >
            <SkeletonBlock className="h-28 w-full rounded-xl" />
            <div className="space-y-2.5">
              <SkeletonBlock className="h-4 w-28 rounded-full" />
              <SkeletonBlock className="h-6 w-2/3" />
              <SkeletonBlock className="h-4 w-full" />
              <SkeletonBlock className="h-4 w-4/5" />
            </div>
          </div>
        ))}
      </div>
    </PageSkeletonShell>
  );
}

/** Skeleton cho Lộ trình học & Luyện tập (/chuong-trinh-hoc, /luyen-tap) */
export function CurriculumSkeleton() {
  return (
    <PageSkeletonShell>
      <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {STAT_CARD_INDICES.map((idx) => (
          <div
            key={idx}
            className="rounded-2xl border border-[#d7c7b2]/80 bg-[#FAF6EA] p-5 space-y-2.5"
          >
            <SkeletonBlock className="h-3.5 w-24 rounded-full" />
            <SkeletonBlock className="h-8 w-20" />
            <SkeletonBlock className="h-3 w-32" />
          </div>
        ))}
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {TIMELINE_ITEM_INDICES.map((idx) => (
          <div
            key={idx}
            className="rounded-2xl border border-[#d7c7b2]/80 bg-[#FAF6EA] p-6 space-y-3"
          >
            <div className="flex items-center justify-between">
              <SkeletonBlock className="h-5 w-28 rounded-full" />
              <SkeletonBlock className="h-5 w-16 rounded-full" />
            </div>
            <SkeletonBlock className="h-7 w-3/4" />
            <SkeletonBlock className="h-4 w-full" />
            <SkeletonBlock className="h-2.5 w-full rounded-full" />
            <div className="pt-2 flex justify-end">
              <SkeletonBlock className="h-10 w-32 rounded-full" />
            </div>
          </div>
        ))}
      </div>
    </PageSkeletonShell>
  );
}

/** Skeleton cho Cộng đồng (/cong-dong, /cong-dong/thanh-vien) */
export function CommunityFeedSkeleton() {
  return (
    <PageSkeletonShell>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-5">
          <div className="rounded-2xl border border-[#d7c7b2]/80 bg-[#FAF6EA] p-5 flex items-center gap-3">
            <SkeletonBlock className="h-10 w-10 rounded-full shrink-0" />
            <SkeletonBlock className="h-11 flex-1 rounded-full" />
            <SkeletonBlock className="h-10 w-24 rounded-full" />
          </div>

          {FEED_POST_INDICES.map((idx) => (
            <div
              key={idx}
              className="rounded-2xl border border-[#d7c7b2]/80 bg-[#FAF6EA] p-5 space-y-3.5"
            >
              <div className="flex items-center gap-3">
                <SkeletonBlock className="h-10 w-10 rounded-full shrink-0" />
                <div className="space-y-1.5 flex-1">
                  <SkeletonBlock className="h-4 w-40" />
                  <SkeletonBlock className="h-3 w-24" />
                </div>
              </div>
              <SkeletonBlock className="h-6 w-3/4" />
              <SkeletonBlock className="h-4 w-full" />
              <SkeletonBlock className="h-4 w-5/6" />
              <div className="flex gap-3 pt-2">
                <SkeletonBlock className="h-8 w-20 rounded-full" />
                <SkeletonBlock className="h-8 w-24 rounded-full" />
                <SkeletonBlock className="h-8 w-20 rounded-full" />
              </div>
            </div>
          ))}
        </div>

        <aside className="hidden lg:block space-y-4">
          <div className="rounded-2xl border border-[#d7c7b2]/80 bg-[#FAF6EA] p-5 space-y-3">
            <SkeletonBlock className="h-5 w-36" />
            <SkeletonBlock className="h-12 w-full rounded-xl" />
            <SkeletonBlock className="h-12 w-full rounded-xl" />
            <SkeletonBlock className="h-12 w-full rounded-xl" />
          </div>
        </aside>
      </div>
    </PageSkeletonShell>
  );
}

/** Skeleton cho Tài khoản & Công cụ học tập (/tai-khoan, /the-ghi-nho, /so-do-tu-duy) */
export function WorkspaceSkeleton() {
  return (
    <PageSkeletonShell>
      <div className="mb-6 rounded-3xl border border-[#d7c7b2]/80 bg-[#FAF6EA] p-6 flex flex-wrap items-center gap-4">
        <SkeletonBlock className="h-16 w-16 rounded-full shrink-0" />
        <div className="space-y-2 flex-1 min-w-[200px]">
          <SkeletonBlock className="h-7 w-56" />
          <SkeletonBlock className="h-4 w-72 max-w-full" />
        </div>
        <SkeletonBlock className="h-10 w-36 rounded-full" />
      </div>

      <div className="mb-6 flex flex-wrap gap-2">
        {STAT_CARD_INDICES.map((idx) => (
          <SkeletonBlock key={idx} className="h-10 w-28 rounded-full" />
        ))}
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {GRID_CARD_INDICES.map((idx) => (
          <div
            key={idx}
            className="rounded-2xl border border-[#d7c7b2]/80 bg-[#FAF6EA] p-5 space-y-3"
          >
            <SkeletonBlock className="h-5 w-2/3" />
            <SkeletonBlock className="h-4 w-full" />
            <SkeletonBlock className="h-4 w-4/5" />
          </div>
        ))}
      </div>
    </PageSkeletonShell>
  );
}
