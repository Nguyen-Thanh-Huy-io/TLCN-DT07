import { Header } from "@/components/hisgo/Header";
import { Footer } from "@/components/hisgo/Footer";
import { TimelineExplorer } from "@/components/timeline/TimelineExplorer";
import { buildEraDataset } from "@/components/timeline/sk-adapter";
import { fetchTimelineRealmBundle } from "@/services/entities/landing.service";
import { extractEventCategories } from "@/services/public/public-content.service";
import "@/components/timeline/sk-timeline.css";

export const dynamic = 'force-dynamic';

const INITIAL_SSR_NODE_LIMIT = 5;

export default async function DongThoiGianPage() {
  const { periods, events, availableRealms, categories, resolvedRealmId } =
    await fetchTimelineRealmBundle(undefined, { nodeLimit: INITIAL_SSR_NODE_LIMIT });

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
        categories={categories}
        initialRealmPartial
      />
      <Footer />
    </div>
  );
}
