import { Header } from "@/components/hisgo/Header";
import { Footer } from "@/components/hisgo/Footer";
import { TimelineExplorer } from "@/components/timeline/TimelineExplorer";
import { buildEraDataset } from "@/components/timeline/sk-adapter";
import { fetchEvents, fetchPeriods } from "@/services/entities/landing.service";
import { fetchCategories, extractEventCategories } from "@/services/public/public-content.service";
import "@/components/timeline/sk-timeline.css";

export const dynamic = "force-dynamic";

interface DongThoiGianPageProps {
  readonly searchParams?: Promise<{
    focus?: string | string[];
    scope?: string | string[];
  }>;
}

export default async function DongThoiGianPage({ searchParams }: DongThoiGianPageProps) {
  const [resolvedParams, events, periods, categories] = await Promise.all([
    searchParams ?? Promise.resolve<{ focus?: string | string[]; scope?: string | string[] }>({}),
    fetchEvents(),
    fetchPeriods(),
    fetchCategories(),
  ]);

  const rawFocus = Array.isArray(resolvedParams.focus)
    ? resolvedParams.focus[0]
    : resolvedParams.focus;
  const initialFocusTocId = rawFocus?.trim() || null;

  const rawScope = Array.isArray(resolvedParams.scope)
    ? resolvedParams.scope[0]
    : resolvedParams.scope;
  const initialScopeSlug = rawScope?.trim() || null;

  const eras = buildEraDataset(periods, events, extractEventCategories(categories));

  return (
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--text-body)]">
      <Header activeSectionId="timeline" />
      <TimelineExplorer
        eras={eras}
        categories={categories}
        initialFocusTocId={initialFocusTocId}
        initialScopeSlug={initialScopeSlug}
      />
      <Footer />
    </div>
  );
}
