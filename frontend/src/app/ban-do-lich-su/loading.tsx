export default function HistoricalMapLoading() {
  return (
    <div
      className="flex h-dvh w-full flex-col overflow-hidden bg-[#F5F1E8]"
      role="status"
      aria-label="Đang tải Bản đồ Lịch sử"
    >
      <div className="h-14 shrink-0 border-b border-[#B8893F]/25 bg-[#FFFBF2] px-4">
        <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-4">
          <div className="h-6 w-28 animate-pulse rounded-md bg-[#E6DAC0]" />
          <div className="hidden h-5 w-80 animate-pulse rounded-md bg-[#EFE6D2] md:block" />
          <div className="h-8 w-24 animate-pulse rounded-full bg-[#E6DAC0]" />
        </div>
      </div>

      <main className="flex min-h-0 flex-1 flex-col overflow-hidden bg-[#EFE6D2]">
        <div className="flex min-h-0 flex-1 w-full overflow-hidden">
          <div className="relative min-w-0 flex-1 h-full bg-[#E9DEC5]/70">
            <div className="absolute left-3 top-3 flex flex-col gap-1">
              <div className="h-8 w-8 animate-pulse rounded-md border border-[#B8893F]/30 bg-[#FFFBF2]/90" />
              <div className="h-8 w-8 animate-pulse rounded-md border border-[#B8893F]/30 bg-[#FFFBF2]/90" />
            </div>

            <div className="absolute left-14 top-3 w-64 max-w-[calc(100vw-130px)] rounded-xl border border-[#B8893F]/35 bg-[#FFFBF2]/95 px-3 py-2 shadow-sm">
              <div className="h-4 w-44 animate-pulse rounded bg-[#E6DAC0]" />
              <div className="mt-1.5 h-3 w-32 animate-pulse rounded bg-[#EFE6D2]" />
            </div>

            <div className="absolute right-3 top-3 h-9 w-9 animate-pulse rounded-xl border border-[#B8893F]/35 bg-[#FFFBF2]/95" />

            <div className="flex h-full w-full items-center justify-center">
              <div className="flex items-center gap-2 rounded-full border border-[#B8893F]/35 bg-[#FFFBF2]/90 px-4 py-2 text-xs font-semibold text-[#6B4C1F] shadow-sm">
                <span className="h-2 w-2 animate-ping rounded-full bg-[#7A1F24]" />
                <span>Đang tải Bản đồ Lịch sử…</span>
              </div>
            </div>
          </div>

          <aside className="hidden h-full w-[400px] shrink-0 flex-col border-l border-[#B8893F]/30 bg-[#FFFBF2] lg:flex">
            <div className="border-b border-[#B8893F]/25 bg-[#FAF4E6]/95 px-3 py-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="h-7 w-36 animate-pulse rounded-full bg-[#E6DAC0]" />
                <div className="h-6 w-24 animate-pulse rounded-full bg-[#EFE6D2]" />
              </div>
              <div className="mt-3 h-5 w-3/4 animate-pulse rounded bg-[#E6DAC0]" />
              <div className="mt-2 h-4 w-1/2 animate-pulse rounded-full bg-[#EFE6D2]" />
            </div>
            <div className="flex-1 space-y-3 p-4">
              <div className="h-20 w-full animate-pulse rounded-xl bg-[#EFE6D2]" />
              <div className="h-4 w-full animate-pulse rounded bg-[#EFE6D2]" />
              <div className="h-4 w-5/6 animate-pulse rounded bg-[#EFE6D2]" />
              <div className="h-4 w-2/3 animate-pulse rounded bg-[#EFE6D2]" />
              <div className="mt-4 h-10 w-full animate-pulse rounded-lg bg-[#E6DAC0]/70" />
            </div>
          </aside>
        </div>

        <div className="h-[68px] shrink-0 border-t border-[#B8893F]/35 bg-[#FFFBF2] px-4 py-2">
          <div className="flex items-center justify-between gap-3 pr-16">
            <div className="flex items-center gap-1.5">
              <div className="h-6 w-6 animate-pulse rounded bg-[#EFE6D2]" />
              <div className="h-6 w-14 animate-pulse rounded bg-[#E6DAC0]" />
              <div className="h-6 w-6 animate-pulse rounded bg-[#EFE6D2]" />
            </div>
            <div className="h-4 w-48 animate-pulse rounded bg-[#EFE6D2]" />
            <div className="flex items-center gap-1.5">
              <div className="h-6 w-24 animate-pulse rounded bg-[#EFE6D2]" />
              <div className="h-7 w-7 animate-pulse rounded-full bg-[#E6DAC0]" />
            </div>
          </div>
          <div className="mt-2.5 h-1.5 w-full animate-pulse rounded-full bg-[#E6DAC0]" />
        </div>
      </main>
    </div>
  );
}
