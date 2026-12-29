'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  Clock,
  ExternalLink,
  Link2,
  Search,
} from 'lucide-react';
import { formatCoordinatesLabel } from '@/features/lessons/utils/antique-map.strategy';
import {
  PUBLIC_ROUTES,
  type PublicHistoricalMapTerritory,
  type PublicTimelineNodeArticle,
} from '@/services/public/public-content.service';
import {
  mergePinAndNodeArticles,
  PinArticleListMode,
  type CampaignNodeStop,
  type ResolvedAtlasPin,
} from '../utils/historical-map.strategy';

const HTTP_URL_REGEX = /^https?:\/\//i;
const SAFE_IMAGE_URL_REGEX = /^(?:https?:\/\/|\/(?!\/))/i;

const VI_NUMBER_FORMATTER = new Intl.NumberFormat('vi-VN', {
  maximumFractionDigits: 1,
});

const DRAWER_SOURCE_NOTE =
  'Lưu ý: Ranh giới tỉnh nền trên bản đồ theo địa giới trước 2025; tọa độ chỉ mang tính định vị không gian lịch sử.';

const PIN_ARTICLE_SECTION_TITLES: Readonly<Record<PinArticleListMode, string>> = {
  [PinArticleListMode.PIN_LINKED]: 'Bài viết về địa điểm này',
  [PinArticleListMode.TOPIC_FALLBACK]: 'Bài viết cùng chiến dịch',
};

function getSafeImageUrl(url: string | null | undefined): string | null {
  const trimmed = url?.trim();
  if (!trimmed || !SAFE_IMAGE_URL_REGEX.test(trimmed)) return null;
  return trimmed;
}

function getSafeExternalUrl(url: string | null | undefined): string | null {
  const trimmed = url?.trim();
  if (!trimmed || !HTTP_URL_REGEX.test(trimmed)) return null;
  return trimmed;
}

function formatAreaKm2(areaKm2: number): string {
  return `${VI_NUMBER_FORMATTER.format(areaKm2)} km²`;
}

function buildAreaDeltaBadge(
  currentArea: number | null | undefined,
  previousArea: number | null | undefined,
): { label: string; className: string } | null {
  if (
    typeof currentArea !== 'number' ||
    typeof previousArea !== 'number' ||
    previousArea <= 0
  ) {
    return null;
  }
  const diff = currentArea - previousArea;
  const pct = Math.round((diff / previousArea) * 100);
  const sign = diff > 0 ? '+' : '';
  const label = `${sign}${VI_NUMBER_FORMATTER.format(diff)} km² (${sign}${pct}%)`;
  if (diff > 0) {
    return {
      label,
      className: 'border-emerald-300/80 bg-emerald-50 text-emerald-800',
    };
  }
  if (diff < 0) {
    return {
      label,
      className: 'border-amber-300/80 bg-amber-50 text-amber-800',
    };
  }
  return {
    label: '0 km² (0%)',
    className: 'border-slate-300/80 bg-slate-50 text-slate-700',
  };
}

function PinSourceAndCoordsDetails({ pin }: { pin: ResolvedAtlasPin }) {
  const [expanded, setExpanded] = useState(false);
  const sourceText = pin.metadata?.sourceText?.trim();
  const safeUrl = getSafeExternalUrl(pin.metadata?.sourceUrl);

  return (
    <div className="rounded-xl border border-[#B8893F]/30 bg-[#FAF4E6]/75 px-3 py-2 text-[11px] text-[#4F3B2C]">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        className="flex w-full cursor-pointer items-center justify-between gap-2 text-left text-[10.5px] font-bold uppercase tracking-wider text-[#7A1F24]"
      >
        <span>Nguồn và tọa độ</span>
        <ChevronDown
          size={13}
          aria-hidden="true"
          className={`shrink-0 transition-transform ${expanded ? 'rotate-180' : ''}`}
        />
      </button>
      {expanded && (
        <div className="mt-2 space-y-2 border-t border-[#B8893F]/20 pt-2">
          {sourceText && (
            <p className="m-0 leading-relaxed text-[#4F3B2C]">
              {sourceText}
              {safeUrl && (
                <>
                  {' '}
                  <a
                    href={safeUrl}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex items-center gap-0.5 font-semibold text-[#7A1F24] underline decoration-[#7A1F24]/40 underline-offset-2 hover:text-[#5C191C]"
                  >
                    <span>Xem nguồn</span>
                    <ExternalLink size={10} aria-hidden="true" />
                  </a>
                </>
              )}
            </p>
          )}
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="font-semibold text-[#6B4C1F]">Tọa độ:</span>
            <span className="font-mono text-[#4F3B2C]">
              {formatCoordinatesLabel(pin.lat, pin.lng)}
            </span>
          </div>
          <p className="m-0 text-[10.5px] italic leading-snug text-[#8A6D4F]">
            {DRAWER_SOURCE_NOTE}
          </p>
        </div>
      )}
    </div>
  );
}

export function TerritoryBoundaryCard({
  territory,
  previousTerritory,
  hideDuplicateSource = false,
}: {
  territory: PublicHistoricalMapTerritory;
  previousTerritory: PublicHistoricalMapTerritory | null;
  hideDuplicateSource?: boolean;
}) {
  const prevForDelta =
    previousTerritory && previousTerritory.id !== territory.id
      ? previousTerritory
      : null;
  const areaDelta = buildAreaDeltaBadge(
    territory.areaKm2,
    prevForDelta?.areaKm2,
  );
  const adminCenter = territory.adminCenter?.trim();
  const changeNote = territory.changeNote?.trim();
  const sourceText = hideDuplicateSource ? '' : territory.sourceText?.trim();

  return (
    <div className="space-y-2 rounded-xl border border-[#B8893F]/35 bg-[#FAF4E6]/85 p-3 text-xs text-[#4F3B2C]">
      <div className="flex items-start gap-2">
        <span
          aria-hidden="true"
          className="mt-0.5 h-3.5 w-3.5 shrink-0 rounded-sm border-2"
          style={{
            backgroundColor: territory.fillColor,
            borderColor: territory.strokeColor,
          }}
        />
        <div className="min-w-0 flex-1">
          <h3 className="m-0 font-serif text-sm font-bold leading-snug text-[#5C191C]">
            {territory.name}
          </h3>
          {territory.subtitle && (
            <p className="m-0 mt-0.5 text-[11px] font-medium text-[#7A5B36]">
              {territory.subtitle}
            </p>
          )}
        </div>
      </div>

      {typeof territory.areaKm2 === 'number' && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-semibold text-[#6B4C1F]">Diện tích:</span>
          <span className="font-mono font-bold text-[#5C191C]">
            {formatAreaKm2(territory.areaKm2)}
          </span>
          {areaDelta && (
            <span
              className={`inline-flex items-center rounded-full border px-2 py-0.5 font-mono text-[10.5px] font-bold ${areaDelta.className}`}
            >
              {areaDelta.label}
            </span>
          )}
        </div>
      )}

      {adminCenter && (
        <p className="m-0 leading-relaxed">
          <span className="font-semibold text-[#6B4C1F]">
            Trung tâm hành chính:
          </span>{' '}
          {adminCenter}
        </p>
      )}

      {changeNote && (
        <p className="m-0 leading-relaxed">
          <span className="font-semibold text-[#6B4C1F]">
            Biến động địa giới:
          </span>{' '}
          {changeNote}
        </p>
      )}

      {sourceText && (
        <p className="m-0 text-[11px] leading-relaxed text-[#6E5846]">
          <span className="font-semibold text-[#7A1F24]">Nguồn:</span>{' '}
          {sourceText}
        </p>
      )}
    </div>
  );
}

function TerritoryBoundarySection({
  territories,
  contextTerritories = [],
  previousTerritory,
  pinSourceText,
}: {
  territories: readonly PublicHistoricalMapTerritory[];
  contextTerritories?: readonly PublicHistoricalMapTerritory[];
  previousTerritory: PublicHistoricalMapTerritory | null;
  pinSourceText?: string | null;
}) {
  const [expanded, setExpanded] = useState(false);
  const allCount = territories.length + contextTerritories.length;
  if (allCount === 0) return null;
  const normalizedPinSource = pinSourceText?.trim().toLowerCase() ?? '';
  const hasActiveMatch = territories.length > 0;
  const headingLabel = hasActiveMatch
    ? `Bối cảnh lãnh thổ (${allCount})`
    : `Bối cảnh chiến dịch (${contextTerritories.length})`;

  const renderList = (list: readonly PublicHistoricalMapTerritory[]) =>
    list.map((territory) => {
      const territorySource = territory.sourceText?.trim().toLowerCase() ?? '';
      const hideDuplicateSource =
        Boolean(normalizedPinSource) && territorySource === normalizedPinSource;
      return (
        <TerritoryBoundaryCard
          key={territory.id}
          territory={territory}
          previousTerritory={previousTerritory}
          hideDuplicateSource={hideDuplicateSource}
        />
      );
    });

  return (
    <div className="rounded-xl border border-[#B8893F]/30 bg-[#FAF4E6]/75 px-3 py-2 text-[11px] text-[#4F3B2C]">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        className="flex w-full cursor-pointer items-center justify-between gap-2 text-left text-[10.5px] font-bold uppercase tracking-wider text-[#7A1F24]"
      >
        <span>{headingLabel}</span>
        <ChevronDown
          size={13}
          aria-hidden="true"
          className={`shrink-0 transition-transform ${expanded ? 'rotate-180' : ''}`}
        />
      </button>
      {expanded && (
        <div className="mt-2.5 space-y-2.5 border-t border-[#B8893F]/20 pt-2.5">
          {renderList(territories)}
          {contextTerritories.length > 0 && (
            <div className="space-y-2">
              {hasActiveMatch && (
                <p className="m-0 text-[10.5px] font-bold uppercase tracking-wider text-[#8A6D4F]">
                  Các giai đoạn khác trong chiến dịch
                </p>
              )}
              {renderList(contextTerritories)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function PinActionRow({
  pin,
  copied,
  onCopyShareLink,
}: {
  pin: ResolvedAtlasPin;
  copied: boolean;
  onCopyShareLink: () => Promise<void>;
}) {
  return (
    <div className="pt-1">
      <div className="flex flex-nowrap items-center gap-1.5">
        {pin.timelineHref && (
          <Link
            href={pin.timelineHref}
            className="inline-flex flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-full border border-[#B8893F]/40 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#7A1F24] transition hover:bg-[#FBECEB]"
          >
            <Clock size={11} aria-hidden="true" /> Dòng thời gian
          </Link>
        )}
        <Link
          href={pin.searchHref}
          className="inline-flex flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-full border border-[#B8893F]/40 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#5C191C] transition hover:bg-[#F3E7CC]"
        >
          <Search size={11} aria-hidden="true" /> Tư liệu
        </Link>
        <button
          type="button"
          onClick={() => void onCopyShareLink()}
          className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded-full border border-[#B8893F]/40 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#6B4C1F] transition hover:bg-[#F3E7CC]"
        >
          {copied ? (
            <Check size={11} className="text-emerald-700" aria-hidden="true" />
          ) : (
            <Link2 size={11} aria-hidden="true" />
          )}
          {copied ? 'Đã chép' : 'Chia sẻ'}
        </button>
      </div>
    </div>
  );
}

function ArticleCoverThumbnail({ src }: { src: string | null | undefined }) {
  const safeSrc = getSafeImageUrl(src);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showImage = Boolean(safeSrc) && failedSrc !== safeSrc;

  return (
    <span
      aria-hidden="true"
      className="flex h-9 w-11 shrink-0 items-center justify-center overflow-hidden rounded-md border border-[#E2D5B8] bg-[#FAF5E6] text-[#9A7A4B]"
    >
      {showImage && safeSrc ? (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={safeSrc}
          alt=""
          loading="lazy"
          onError={() => setFailedSrc(safeSrc)}
          className="h-full w-full object-cover"
        />
      ) : (
        <BookOpen size={14} aria-hidden="true" />
      )}
    </span>
  );
}

function ArticleRowContent({ article }: { article: PublicTimelineNodeArticle }) {
  return (
    <>
      <span className="flex min-w-0 flex-1 items-center gap-2.5">
        <ArticleCoverThumbnail src={article.coverImageUrl} />
        <span className="line-clamp-2 min-w-0 flex-1 leading-snug">
          {article.title}
        </span>
      </span>
      <ArrowRight
        size={13}
        aria-hidden="true"
        className="shrink-0 text-[#7A1F24] transition-transform group-hover:translate-x-0.5"
      />
    </>
  );
}

function ArticleCardList({
  headingLabel,
  items,
  onOpenArticle,
}: {
  headingLabel: string;
  items: readonly PublicTimelineNodeArticle[];
  onOpenArticle?: (slug: string) => void;
}) {
  if (items.length === 0) return null;

  return (
    <div className="space-y-2 border-t border-[#B8893F]/25 pt-3.5">
      <h3 className="m-0 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#7A1F24]">
        <BookOpen size={12} aria-hidden="true" /> {headingLabel}
      </h3>
      <ul className="m-0 list-none space-y-1.5 p-0">
        {items.map((art) => (
          <li key={art.slug}>
            {onOpenArticle ? (
              <button
                type="button"
                onClick={() => onOpenArticle(art.slug)}
                className="group flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-[#B8893F]/25 bg-white px-2.5 py-2 text-left text-xs font-medium text-[#3D2B1F] transition hover:bg-[#F3E7CC]"
              >
                <ArticleRowContent article={art} />
              </button>
            ) : (
              <Link
                href={PUBLIC_ROUTES.ARTICLE(art.slug)}
                className="group flex items-center justify-between gap-2 rounded-lg border border-[#B8893F]/25 bg-white px-2.5 py-2 text-xs font-medium text-[#3D2B1F] transition hover:bg-[#F3E7CC]"
              >
                <ArticleRowContent article={art} />
              </Link>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function PinPreviewArticles({
  pin,
  nodeArticles,
  onOpenArticle,
}: {
  pin: ResolvedAtlasPin;
  nodeArticles?: readonly PublicTimelineNodeArticle[];
  onOpenArticle?: (slug: string) => void;
}) {
  const { mode, items, pinDirectItems, nodeOnlyItems } = mergePinAndNodeArticles(
    pin,
    nodeArticles,
  );
  if (items.length === 0) return null;

  if (mode === PinArticleListMode.TOPIC_FALLBACK) {
    return (
      <ArticleCardList
        headingLabel={PIN_ARTICLE_SECTION_TITLES[PinArticleListMode.TOPIC_FALLBACK]}
        items={items}
        onOpenArticle={onOpenArticle}
      />
    );
  }

  return (
    <div className="space-y-3">
      {pinDirectItems.length > 0 && (
        <ArticleCardList
          headingLabel={PIN_ARTICLE_SECTION_TITLES[PinArticleListMode.PIN_LINKED]}
          items={pinDirectItems}
          onOpenArticle={onOpenArticle}
        />
      )}
      {nodeOnlyItems.length > 0 && (
        <ArticleCardList
          headingLabel="Bài viết cùng mốc thời gian"
          items={nodeOnlyItems}
          onOpenArticle={onOpenArticle}
        />
      )}
    </div>
  );
}

export function PinDetailBody({
  pin,
  nodeArticles,
  activeTerritories,
  contextTerritories,
  previousTerritory,
  copied,
  onCopyShareLink,
  onOpenArticle,
}: {
  pin: ResolvedAtlasPin;
  nodeArticles?: readonly PublicTimelineNodeArticle[];
  activeTerritories: readonly PublicHistoricalMapTerritory[];
  contextTerritories: readonly PublicHistoricalMapTerritory[];
  previousTerritory: PublicHistoricalMapTerritory | null;
  copied: boolean;
  onCopyShareLink: () => Promise<void>;
  onOpenArticle?: (slug: string) => void;
}) {
  return (
    <div className="space-y-4">
      {pin.summary && (
        <p className="m-0 text-[14px] leading-[1.7] text-[#3D2B1F]">
          {pin.summary}
        </p>
      )}
      <PinPreviewArticles
        pin={pin}
        nodeArticles={nodeArticles}
        onOpenArticle={onOpenArticle}
      />
      <PinActionRow
        pin={pin}
        copied={copied}
        onCopyShareLink={onCopyShareLink}
      />
      <TerritoryBoundarySection
        territories={activeTerritories}
        contextTerritories={contextTerritories}
        previousTerritory={previousTerritory}
        pinSourceText={pin.metadata?.sourceText ?? null}
      />
      <PinSourceAndCoordsDetails key={pin.id} pin={pin} />
    </div>
  );
}

export function NodeOnlyDetailBody({
  activeNodeStop,
  onOpenArticle,
}: {
  activeNodeStop: CampaignNodeStop;
  onOpenArticle?: (slug: string) => void;
}) {
  return (
    <div className="space-y-3 text-sm text-[#4F3B2C]">
      {activeNodeStop.dateLabel && (
        <span className="inline-flex items-center gap-1 rounded-full bg-[#B8893F]/15 px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#6B4C1F]">
          <Clock size={11} aria-hidden="true" /> {activeNodeStop.dateLabel}
        </span>
      )}
      <h2 className="m-0 font-serif text-lg font-bold text-[#5C191C]">
        {activeNodeStop.title}
      </h2>
      {activeNodeStop.summary && (
        <p className="m-0 text-xs leading-relaxed text-[#4F3B2C]">
          {activeNodeStop.summary}
        </p>
      )}
      <ArticleCardList
        headingLabel="Bài viết gắn với mốc thời gian"
        items={activeNodeStop.articles}
        onOpenArticle={onOpenArticle}
      />
      <p className="m-0 rounded-lg border border-dashed border-[#B8893F]/45 bg-[#FAF4E6] px-3 py-2 text-xs text-[#6E5846]">
        Mốc này tập trung vào bối cảnh lịch sử chung và hiện chưa gắn tọa độ cụ
        thể trên bản đồ.
      </p>
    </div>
  );
}
