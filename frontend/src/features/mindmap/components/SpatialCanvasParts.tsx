'use client';

import React, { useMemo, useState } from 'react';
import {
  FolderTree,
  Globe,
  Layers,
  Play,
  Search,
  Sparkles,
} from 'lucide-react';

export interface SpatialSeedSuggestion {
  id: string;
  label: string;
  subtitle?: string;
  articleSlug?: string;
}

export interface SpatialCategorySeedGroup {
  slug: string;
  name: string;
  items: readonly SpatialSeedSuggestion[];
}

enum SeedTab {
  TOPICS = 'TOPICS',
  CATEGORIES = 'CATEGORIES',
}

export function GoogleSearchToggle({
  enabled,
  onChange,
  compactOnMobile = false,
}: {
  enabled: boolean;
  onChange: (next: boolean) => void;
  compactOnMobile?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={enabled}
      data-testid="google-search-toggle"
      onClick={() => onChange(!enabled)}
      title={
        enabled
          ? 'Đang bật mở rộng kiến thức từ Google Search (kết hợp tư liệu HISGO)'
          : 'Đang tắt Google Search (chỉ bám sát kho sử liệu nội bộ HISGO & Vertex RAG)'
      }
      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border-2 border-[#1A120B] font-bold shadow-[2px_2px_0px_#1A120B] transition ${
        compactOnMobile ? 'px-2 py-1 text-[11px] sm:gap-2 sm:px-3 sm:py-1.5 sm:text-xs' : 'gap-2 px-3 py-1.5 text-xs'
      } ${
        enabled
          ? 'bg-[#FEF3C7] text-[#1A120B]'
          : 'bg-[#FFFDF8] text-[#5C4632] hover:bg-[#FAF3E0]'
      }`}
    >
      <Globe size={13} className={enabled ? 'text-[#1D4ED8]' : 'text-[#8a6828]'} />
      <span>{compactOnMobile ? 'Google' : 'Google Search'}</span>
      <span
        className={`rounded px-1.5 py-0.5 font-mono text-[10px] uppercase ${
          enabled ? 'bg-[#1A120B] text-[#FDE68A]' : 'bg-[#E6D8BE] text-[#4A3520]'
        }`}
      >
        {enabled ? 'ON' : 'OFF'}
      </span>
    </button>
  );
}

export function SpatialDiscoveryHero({
  topicSeeds,
  categoryGroups,
  useGoogleSearch,
  onToggleGoogleSearch,
  onStartExplore,
}: {
  topicSeeds: readonly SpatialSeedSuggestion[];
  categoryGroups: readonly SpatialCategorySeedGroup[];
  useGoogleSearch: boolean;
  onToggleGoogleSearch: (next: boolean) => void;
  onStartExplore: (prompt: string, articleSlug?: string) => void;
}) {
  const [draft, setDraft] = useState('');
  const [activeTab, setActiveTab] = useState<SeedTab>(() =>
    topicSeeds.length > 0 ? SeedTab.TOPICS : SeedTab.CATEGORIES,
  );
  const [selectedCategorySlug, setSelectedCategorySlug] = useState<string>(
    () => categoryGroups[0]?.slug ?? '',
  );

  const activeCategory =
    categoryGroups.find((g) => g.slug === selectedCategorySlug) ??
    categoryGroups[0];
  const visibleSeeds =
    activeTab === SeedTab.TOPICS ? topicSeeds : (activeCategory?.items ?? []);

  const allPool = useMemo(
    () => [...topicSeeds, ...categoryGroups.flatMap((g) => g.items)],
    [categoryGroups, topicSeeds],
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (trimmed.length >= 2) {
      onStartExplore(trimmed);
    }
  };

  const handleRandomPick = () => {
    if (allPool.length === 0) return;
    const picked = allPool[Math.floor(Math.random() * allPool.length)];
    onStartExplore(picked.label, picked.articleSlug);
  };

  return (
    <div className="relative z-20 mx-auto flex max-w-3xl flex-col items-center px-4 pt-16 pb-12 text-center">
      <h1 className="font-serif text-3xl font-bold tracking-tight text-[#1A120B] md:text-5xl">
        Khám phá Không gian Lịch sử
      </h1>

      <form
        onSubmit={handleSubmit}
        className="mt-7 flex w-full max-w-2xl flex-col gap-2 rounded-2xl border border-[#D4AE67]/40 bg-[#FFFDF8]/95 p-2 shadow-lg backdrop-blur-xs sm:flex-row sm:items-center"
      >
        <div className="flex min-w-0 flex-1 items-center gap-2 px-1">
          <Search size={19} className="ml-1.5 shrink-0 text-[#7A6B57]" />
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Nhập chủ đề, thời kỳ, sự kiện hoặc nhân vật..."
            aria-label="Nhập khái niệm lịch sử cần khám phá"
            className="min-w-0 flex-1 bg-transparent px-1.5 py-2 text-sm font-medium text-[#1A120B] placeholder-[#8C775E] focus:outline-hidden sm:py-2.5 sm:text-base"
          />
        </div>
        <div className="flex items-center gap-2">
          <button
            type="submit"
            aria-label="Khám phá"
            disabled={draft.trim().length < 2}
            className="inline-flex h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#7A1F24] to-[#5E161A] px-5 text-xs font-bold text-[#FAF5E6] shadow-xs transition hover:brightness-110 disabled:opacity-40 sm:h-11 sm:flex-initial"
          >
            <Play size={14} fill="currentColor" /> Khám phá
          </button>
          {allPool.length > 0 && (
            <button
              type="button"
              onClick={handleRandomPick}
              title="Khám phá ngẫu nhiên"
              aria-label="Khám phá ngẫu nhiên"
              className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[#D4AE67]/50 bg-[#FEF3C7] text-[#92400E] shadow-2xs transition hover:bg-[#FDE68A] sm:h-11 sm:w-11"
            >
              <Sparkles size={17} />
            </button>
          )}
        </div>
      </form>

      <div className="mt-5 flex w-full max-w-2xl flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-xl border border-[#E2D5B8] bg-white/90 p-0.5 shadow-2xs">
          <button
            type="button"
            onClick={() => setActiveTab(SeedTab.TOPICS)}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-all ${
              activeTab === SeedTab.TOPICS
                ? 'bg-[#7A1F24] text-[#FAF5E6] shadow-xs'
                : 'text-[#4A3520] hover:bg-[#FAF3E0]'
            }`}
          >
            <Layers size={13} /> Chủ đề
          </button>
          <button
            type="button"
            onClick={() => setActiveTab(SeedTab.CATEGORIES)}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-all ${
              activeTab === SeedTab.CATEGORIES
                ? 'bg-[#7A1F24] text-[#FAF5E6] shadow-xs'
                : 'text-[#4A3520] hover:bg-[#FAF3E0]'
            }`}
          >
            <FolderTree size={13} /> Chuyên mục
          </button>
        </div>

        <GoogleSearchToggle
          enabled={useGoogleSearch}
          onChange={onToggleGoogleSearch}
        />
      </div>

      {activeTab === SeedTab.CATEGORIES && categoryGroups.length > 0 && (
        <div className="mt-3 flex w-full max-w-2xl flex-wrap items-center gap-1.5">
          {categoryGroups.map((group) => {
            const isSelected = group.slug === activeCategory?.slug;
            return (
              <button
                key={group.slug}
                type="button"
                onClick={() => setSelectedCategorySlug(group.slug)}
                className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-bold transition-all ${
                  isSelected
                    ? 'border-[#7A1F24] bg-[#7A1F24] text-[#FAF5E6] shadow-xs'
                    : 'border-[#E2D5B8] bg-white/90 text-[#1A120B] hover:bg-[#F5EEDC]'
                }`}
              >
                {group.name}
              </button>
            );
          })}
        </div>
      )}

      {visibleSeeds.length > 0 && (
        <div className="mt-4 grid w-full max-w-2xl grid-cols-1 gap-3 text-left sm:grid-cols-2">
          {visibleSeeds.map((item) => (
            <button
              key={item.id}
              type="button"
              data-testid={`spatial-seed-${item.id}`}
              onClick={() => onStartExplore(item.label, item.articleSlug)}
              className="group flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#E2D5B8] bg-white/90 p-3.5 shadow-xs transition-all hover:-translate-y-0.5 hover:border-[#D4AE67] hover:bg-[#FFFDF8] hover:shadow-md"
            >
              {activeTab === SeedTab.TOPICS ? (
                <Layers size={15} className="mt-0.5 shrink-0 text-[#7A1F24]" />
              ) : (
                <FolderTree size={15} className="mt-0.5 shrink-0 text-[#8a6828]" />
              )}
              <div className="min-w-0">
                <div className="truncate text-sm font-bold text-[#1A120B] group-hover:text-[#7A1F24] transition-colors">
                  {item.label}
                </div>
                {item.subtitle && (
                  <div className="mt-0.5 truncate text-xs text-[#5C4632]">
                    {item.subtitle}
                  </div>
                )}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export {
  SpatialCanvasToolbar,
  type SpatialCanvasToolbarProps,
} from './SpatialCanvasToolbar';
