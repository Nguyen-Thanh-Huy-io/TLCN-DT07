'use client';

import React from 'react';
import Link from 'next/link';
import {
  BookOpen,
  CheckCircle2,
  Database,
  ExternalLink,
  FileText,
  Globe,
  HelpCircle,
  Lock,
  Search,
  StickyNote,
} from 'lucide-react';
import {
  AI_SOURCE_KIND_META,
  AiSourceKind,
} from '@/features/ai-sources/constants/ai-source.constants';
import type {
  AiProvenanceSummary,
  AiSourceCitation,
  AiWebSource,
} from '@/features/ai-sources/services/ai-source.service';
import { getSafeExternalHref } from '@/utils/common';

export type { AiWebSource };

export interface AiProvenanceTraceBarProps {
  usedGoogleSearch?: boolean;
  usedRag?: boolean;
  pipelineSteps?: readonly string[];
  provenance?: AiProvenanceSummary | null;
  webSources?: readonly AiWebSource[];
  webSearchQueries?: readonly string[];
  compact?: boolean;
  className?: string;
}

const CITATION_ICONS: Record<AiSourceKind, React.ReactNode> = {
  [AiSourceKind.ARTICLE]: <FileText size={11} />,
  [AiSourceKind.LESSON]: <BookOpen size={11} />,
  [AiSourceKind.NOTE]: <StickyNote size={11} />,
  [AiSourceKind.WRONG_QUIZ]: <HelpCircle size={11} />,
};

function resolveInternalSourceHref(src: AiSourceCitation): string | null {
  const slug = src.slug?.trim();
  if (!slug) return null;
  if (src.kind === AiSourceKind.ARTICLE) {
    return `/bai-viet/${encodeURIComponent(slug)}`;
  }
  if (src.kind === AiSourceKind.LESSON) {
    return `/bai-hoc/${encodeURIComponent(slug)}`;
  }
  return null;
}

function ProvenanceEngineBadges({
  effectiveGoogle,
  effectiveRag,
  strictSourceMode,
}: {
  effectiveGoogle: boolean;
  effectiveRag: boolean;
  strictSourceMode: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="font-bold text-stone-700">Nguồn & quy trình AI:</span>

      {strictSourceMode && (
        <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-bold text-emerald-800">
          <Lock size={10} />
          Chỉ bám sát tài liệu đã chọn
        </span>
      )}

      {effectiveRag && (
        <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 font-bold text-amber-900">
          <Database size={10} />
          HISGO RAG
        </span>
      )}

      {effectiveGoogle && (
        <span className="inline-flex items-center gap-1 rounded-md border border-sky-200 bg-sky-50 px-2 py-0.5 font-bold text-sky-800">
          <Globe size={10} />
          Google Search
        </span>
      )}
    </div>
  );
}

function ProvenancePipelineSteps({
  steps,
}: {
  steps: readonly string[];
}) {
  if (steps.length === 0) return null;
  return (
    <ul className="mt-2 space-y-1 border-t border-[var(--border,#E2D5B8)]/70 pt-2">
      {steps.map((step, idx) => (
        <li
          key={`${idx}-${step}`}
          className="flex items-start gap-1.5 text-[11px] leading-snug text-stone-700"
        >
          <CheckCircle2
            size={12}
            className="mt-0.5 shrink-0 text-emerald-600"
            aria-hidden="true"
          />
          <span>{step}</span>
        </li>
      ))}
    </ul>
  );
}

function ProvenanceInternalSources({
  sources,
  maxItems,
}: {
  sources: readonly AiSourceCitation[];
  maxItems: number;
}) {
  if (sources.length === 0) return null;
  const visible = sources.slice(0, maxItems);
  const remaining = sources.length - visible.length;

  return (
    <div className="mt-2 flex flex-wrap items-center gap-1.5">
      <span className="text-[10px] font-bold uppercase tracking-wide text-stone-500">
        Nguồn HISGO:
      </span>
      {visible.map((src) => {
        const href = resolveInternalSourceHref(src);
        const label = `${AI_SOURCE_KIND_META[src.kind].label}: ${src.title}`;
        const chipClass =
          'inline-flex max-w-[230px] items-center gap-1 rounded-md border border-[var(--border,#E2D5B8)] bg-white px-2 py-0.5 font-medium text-stone-700';

        if (href) {
          return (
            <Link
              key={`${src.kind}:${src.id}`}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              title={label}
              className={`${chipClass} transition hover:border-[#7A1F24] hover:text-[#7A1F24]`}
            >
              <span className="shrink-0 text-[#7A1F24]">
                {CITATION_ICONS[src.kind]}
              </span>
              <span className="truncate">{src.title}</span>
              <ExternalLink size={9} className="shrink-0 text-stone-400" />
            </Link>
          );
        }

        return (
          <span
            key={`${src.kind}:${src.id}`}
            title={label}
            className={chipClass}
          >
            <span className="shrink-0 text-[#7A1F24]">
              {CITATION_ICONS[src.kind]}
            </span>
            <span className="truncate">{src.title}</span>
          </span>
        );
      })}
      {remaining > 0 && (
        <span className="inline-flex items-center rounded-md bg-white/70 px-2 py-0.5 font-semibold text-stone-500">
          +{remaining} nguồn khác
        </span>
      )}
    </div>
  );
}

function ProvenanceWebSources({
  webSources,
  maxItems,
}: {
  webSources: readonly AiWebSource[];
  maxItems: number;
}) {
  const safeSources = webSources
    .map((src) => ({ src, safeHref: getSafeExternalHref(src.uri) }))
    .filter(
      (entry): entry is { src: AiWebSource; safeHref: string } =>
        Boolean(entry.safeHref),
    );

  if (safeSources.length === 0) return null;
  const visible = safeSources.slice(0, maxItems);
  const remaining = safeSources.length - visible.length;

  return (
    <div className="mt-2 flex flex-wrap items-center gap-1.5">
      <span className="text-[10px] font-bold uppercase tracking-wide text-sky-700">
        Nguồn web:
      </span>
      {visible.map(({ src, safeHref }, idx) => {
        const displayTitle = src.title?.trim() || src.domain?.trim() || 'Nguồn web';
        const tooltip = src.domain ? `${displayTitle} (${src.domain})` : displayTitle;
        return (
          <a
            key={`${safeHref}-${idx}`}
            href={safeHref}
            target="_blank"
            rel="noopener noreferrer"
            title={tooltip}
            className="inline-flex max-w-[240px] items-center gap-1 rounded-md border border-sky-200 bg-sky-50/70 px-2 py-0.5 font-medium text-sky-900 transition hover:border-sky-400 hover:bg-sky-100"
          >
            <Globe size={10} className="shrink-0 text-sky-600" />
            <span className="truncate">{displayTitle}</span>
            {src.domain && src.title && src.title !== src.domain && (
              <span className="hidden shrink-0 text-[10px] text-sky-700/80 sm:inline">
                · {src.domain}
              </span>
            )}
            <ExternalLink size={9} className="shrink-0 text-sky-500" />
          </a>
        );
      })}
      {remaining > 0 && (
        <span className="inline-flex items-center rounded-md bg-sky-50 px-2 py-0.5 font-semibold text-sky-700">
          +{remaining} nguồn web khác
        </span>
      )}
    </div>
  );
}

/** Thanh minh bạch nguồn tham chiếu (HISGO RAG / Google Search) và checklist các bước AI đã thực thi. */
export function AiProvenanceTraceBar({
  usedGoogleSearch,
  usedRag,
  pipelineSteps,
  provenance,
  webSources,
  webSearchQueries,
  compact = false,
  className = '',
}: AiProvenanceTraceBarProps) {
  const effectiveGoogle = Boolean(
    usedGoogleSearch ?? provenance?.usedGoogleSearch,
  );
  const effectiveRag = Boolean(usedRag ?? provenance?.usedRag);
  const strictSourceMode = Boolean(provenance?.strictSourceMode);
  const cleanSteps = (pipelineSteps ?? []).filter((s) => s.trim().length > 0);
  const internalSources = provenance?.sources ?? [];
  const safeWebList = webSources ?? [];
  const cleanQueries = (webSearchQueries ?? []).filter(
    (q) => q.trim().length > 0,
  );

  const hasContent =
    effectiveGoogle ||
    effectiveRag ||
    strictSourceMode ||
    cleanSteps.length > 0 ||
    internalSources.length > 0 ||
    safeWebList.length > 0 ||
    cleanQueries.length > 0;

  if (!hasContent) return null;

  const maxItems = compact ? 6 : 10;

  return (
    <div
      className={`rounded-xl border border-[var(--border,#E2D5B8)] bg-[var(--bg-page,#F5EEDC)]/60 text-[11px] ${
        compact ? 'p-2.5' : 'p-3'
      } ${className}`}
    >
      <ProvenanceEngineBadges
        effectiveGoogle={effectiveGoogle}
        effectiveRag={effectiveRag}
        strictSourceMode={strictSourceMode}
      />

      <ProvenancePipelineSteps steps={cleanSteps} />

      <ProvenanceInternalSources
        sources={internalSources}
        maxItems={maxItems}
      />

      <ProvenanceWebSources webSources={safeWebList} maxItems={maxItems} />

      {cleanQueries.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px] text-stone-500">
          <Search size={10} className="shrink-0 text-sky-600" />
          <span className="font-semibold">Truy vấn Google:</span>
          {cleanQueries.slice(0, 4).map((q) => (
            <span
              key={q}
              className="rounded bg-white/80 px-1.5 py-0.5 text-stone-600 border border-[var(--border,#E2D5B8)]/70"
            >
              {q}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
