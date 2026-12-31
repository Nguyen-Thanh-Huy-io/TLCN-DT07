import { Header } from "@/components/hisgo/Header";
import { Footer } from "@/components/hisgo/Footer";
import { TimelineExplorer } from "@/components/timeline/TimelineExplorer";
import { buildEraDataset } from "@/components/timeline/sk-adapter";
import { buildCompareScopeOptionsFromPeriods } from "@/components/timeline/timeline-compare.util";
import { fetchTimelineRealmBundle } from "@/services/entities/landing.service";
import { extractEventCategories } from "@/services/public/public-content.service";
import "@/components/timeline/sk-timeline.css";

export const dynamic = 'force-dynamic';

const INITIAL_SSR_NODE_LIMIT = 5;

interface DongThoiGianPageProps {
  readonly searchParams?: Promise<{
    scope?: string | string[];
    focus?: string | string[];
  }>;
}

function pickFirstQueryParam(value?: string | string[]): string | null {
  const raw = Array.isArray(value) ? value[0] : value;
  const trimmed = raw?.trim();
  return trimmed ? trimmed : null;
}

export default async function DongThoiGianPage({ searchParams }: DongThoiGianPageProps) {
  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  const scopeParam = pickFirstQueryParam(resolvedSearchParams?.scope);
  const focusParam = pickFirstQueryParam(resolvedSearchParams?.focus);

  const { periods, summaryPeriods, events, availableRealms, categories, resolvedRealmId } =
    await fetchTimelineRealmBundle(scopeParam ?? undefined, {
      nodeLimit: INITIAL_SSR_NODE_LIMIT,
      fallbackToDefault: true,
    });

  const compareScopeOptions = buildCompareScopeOptionsFromPeriods(
    summaryPeriods,
    availableRealms,
  );
  const eras = buildEraDataset(periods, events, extractEventCategories(categories));
  const initialEra = resolvedRealmId
    ? eras.find((era) => era.id === resolvedRealmId) ?? eras[0]
    : eras[0];
  const initialEras = initialEra ? [initialEra] : [];

  return (
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--text-body)]">
      <Header activeSectionId="timeline" />
      <TimelineExplorer
        eras={initialEras}
        availableRealms={availableRealms}
        compareScopeOptions={compareScopeOptions}
        categories={categories}
        initialScopeSlug={scopeParam}
        initialFocusTocId={focusParam}
        initialRealmPartial
      />
      <Footer />
    </div>
  );
}
