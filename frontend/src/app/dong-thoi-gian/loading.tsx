const SKELETON_ERA_ITEMS = [0, 1, 2] as const;
const SKELETON_PILL_ITEMS = [0, 1, 2] as const;

export default function DongThoiGianLoading() {
  return (
    <div
      className="min-h-screen bg-[#FAF5E6] text-[#3D2014]"
      aria-busy="true"
      aria-live="polite"
      aria-label="Đang tải dòng thời gian lịch sử"
    >
      <div className="h-16 border-b border-[#E2D5B8]/80 bg-[#FFFDF8]/90 px-4 sm:px-8">
        <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-4">
          <div className="h-7 w-28 animate-pulse rounded-md bg-[#E8DEC5]" />
          <div className="hidden items-center gap-5 md:flex">
            <div className="h-4 w-20 animate-pulse rounded bg-[#EFE7D3]" />
            <div className="h-4 w-24 animate-pulse rounded bg-[#EFE7D3]" />
            <div className="h-4 w-20 animate-pulse rounded bg-[#EFE7D3]" />
          </div>
          <div className="h-9 w-24 animate-pulse rounded-full bg-[#E8DEC5]" />
        </div>
      </div>

      <main className="mx-auto max-w-7xl px-4 pt-8 pb-28 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E2D5B8] pb-6">
          <div className="space-y-3">
            <div className="h-8 w-72 animate-pulse rounded-lg bg-[#E6DAC0] sm:w-96" />
            <div className="h-4 w-64 animate-pulse rounded bg-[#EFE7D3] sm:w-[28rem]" />
          </div>
          <div className="flex items-center gap-2">
            {SKELETON_PILL_ITEMS.map((item) => (
              <div
                key={item}
                className="h-9 w-24 animate-pulse rounded-full border border-[#E2D5B8] bg-[#FFFDF8]"
              />
            ))}
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3 rounded-2xl border border-[#E2D5B8] bg-[#FFFDF8]/90 p-3 shadow-xs">
          <div className="h-10 min-w-[200px] flex-1 animate-pulse rounded-xl bg-[#F3ECDA]" />
          <div className="h-10 w-28 animate-pulse rounded-xl bg-[#EFE7D3]" />
          <div className="h-10 w-28 animate-pulse rounded-xl bg-[#EFE7D3]" />
        </div>

        <div className="mt-8 space-y-6">
          {SKELETON_ERA_ITEMS.map((eraIndex) => (
            <section
              key={eraIndex}
              className="rounded-2xl border border-[#E2D5B8] bg-[#FFFDF8]/95 p-5 shadow-[0_8px_24px_rgba(61,32,20,0.05)] sm:p-6"
            >
              <div className="flex items-center justify-between gap-4">
                <div className="space-y-2">
                  <div className="h-3.5 w-28 animate-pulse rounded bg-[#E8DEC5]" />
                  <div className="h-6 w-56 animate-pulse rounded-md bg-[#E2D5B8] sm:w-72" />
                </div>
                <div className="h-8 w-8 animate-pulse rounded-full bg-[#EFE7D3]" />
              </div>

              <div className="mt-5 grid gap-4 md:grid-cols-2">
                <div className="space-y-3 rounded-xl border border-[#EAE0C8] bg-[#FAF5E6]/70 p-4">
                  <div className="h-3.5 w-24 animate-pulse rounded bg-[#E2D5B8]" />
                  <div className="h-5 w-4/5 animate-pulse rounded bg-[#E8DEC5]" />
                  <div className="h-3.5 w-full animate-pulse rounded bg-[#EFE7D3]" />
                  <div className="h-3.5 w-3/4 animate-pulse rounded bg-[#EFE7D3]" />
                </div>
                <div className="space-y-3 rounded-xl border border-[#EAE0C8] bg-[#FAF5E6]/70 p-4">
                  <div className="h-3.5 w-20 animate-pulse rounded bg-[#E2D5B8]" />
                  <div className="h-5 w-3/4 animate-pulse rounded bg-[#E8DEC5]" />
                  <div className="h-3.5 w-full animate-pulse rounded bg-[#EFE7D3]" />
                  <div className="h-3.5 w-2/3 animate-pulse rounded bg-[#EFE7D3]" />
                </div>
              </div>
            </section>
          ))}
        </div>
      </main>

      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-30 flex justify-center px-3">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-[#D8C5A0]/90 bg-[#FFFDF8]/90 p-1 shadow-[0_8px_24px_rgba(61,32,20,0.1)]">
          {SKELETON_PILL_ITEMS.map((pill) => (
            <div
              key={pill}
              className="h-8 w-28 animate-pulse rounded-full bg-[#EFE7D3]"
            />
          ))}
        </div>
      </div>
    </div>
  );
}
