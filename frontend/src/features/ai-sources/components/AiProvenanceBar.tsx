'use client';

import React from 'react';
import {
  BookOpen,
  Database,
  FileText,
  Globe,
  HelpCircle,
  Lock,
  StickyNote,
} from 'lucide-react';
import {
  AI_SOURCE_KIND_META,
  AiSourceKind,
} from '../constants/ai-source.constants';
import type { AiProvenanceSummary } from '../services/ai-source.service';

const CITATION_ICONS: Record<AiSourceKind, React.ReactNode> = {
  [AiSourceKind.ARTICLE]: <FileText size={11} />,
  [AiSourceKind.LESSON]: <BookOpen size={11} />,
  [AiSourceKind.NOTE]: <StickyNote size={11} />,
  [AiSourceKind.WRONG_QUIZ]: <HelpCircle size={11} />,
};

/** Thanh hiển thị minh bạch các tài liệu nguồn & chế độ tri thức AI đã tham chiếu. */
export function AiProvenanceBar({
  provenance,
  compact = false,
}: {
  provenance?: AiProvenanceSummary | null;
  compact?: boolean;
}) {
  if (!provenance) return null;
  const hasSources = provenance.sources.length > 0;
  if (!hasSources && !provenance.usedRag && !provenance.usedGoogleSearch) {
    return null;
  }

  return (
    <div
      className={`rounded-xl border border-[var(--border,#E2D5B8)] bg-[var(--bg-page,#F5EEDC)]/60 text-[11px] ${
        compact ? 'p-2' : 'p-3'
      }`}
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="font-bold text-stone-700">Nguồn AI đã dùng:</span>

        {provenance.strictSourceMode && (
          <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-bold text-emerald-800">
            <Lock size={10} />
            Chỉ bám sát tài liệu đã chọn
          </span>
        )}

        {provenance.usedRag && (
          <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 font-bold text-amber-900">
            <Database size={10} />
            Kho tri thức HISGO RAG
          </span>
        )}

        {provenance.usedGoogleSearch && (
          <span className="inline-flex items-center gap-1 rounded-md border border-sky-200 bg-sky-50 px-2 py-0.5 font-bold text-sky-800">
            <Globe size={10} />
            Google Search
          </span>
        )}
      </div>

      {hasSources && (
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {provenance.sources.slice(0, 6).map((src) => (
            <span
              key={`${src.kind}:${src.id}`}
              title={`${AI_SOURCE_KIND_META[src.kind].label}: ${src.title}`}
              className="inline-flex max-w-[230px] items-center gap-1 rounded-md border border-[var(--border,#E2D5B8)] bg-white px-2 py-0.5 font-medium text-stone-700"
            >
              <span className="shrink-0 text-[#7A1F24]">
                {CITATION_ICONS[src.kind]}
              </span>
              <span className="truncate">{src.title}</span>
            </span>
          ))}
          {provenance.sources.length > 6 && (
            <span className="inline-flex items-center rounded-md bg-white/70 px-2 py-0.5 font-semibold text-stone-500">
              +{provenance.sources.length - 6} nguồn khác
            </span>
          )}
        </div>
      )}
    </div>
  );
}
