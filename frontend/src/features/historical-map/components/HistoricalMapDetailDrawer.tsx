'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  ExternalLink,
  HelpCircle,
  Link2,
  MapPin,
  PanelRightClose,
  Search,
  X,
} from 'lucide-react';
import { formatCoordinatesLabel } from '@/features/lessons/utils/antique-map.strategy';
import {
  PUBLIC_ROUTES,
  type PublicHistoricalMapTerritory,
  type PublicMapQuickCheckQuestion,
  type PublicTimelineNodeArticle,
} from '@/services/public/public-content.service';
import {
  mergePinAndNodeArticles,
  PinArticleListMode,
  resolvePinRoleLabel,
  resolvePinTimeLabel,
  type CampaignNodeStop,
  type ResolvedAtlasPin,
} from '../utils/historical-map.strategy';
import { HistoricalMapArticleReader } from './HistoricalMapArticleReader';
import { HistoricalMapQuickCheck } from './HistoricalMapQuickCheck';

const HTTP_URL_REGEX = /^https?:\/\//i;
const SAFE_IMAGE_URL_REGEX = /^(?:https?:\/\/|\/(?!\/))/i;

function getSafeImageUrl(url: string | null | undefined): string | null {
  const trimmed = url?.trim();
  if (!trimmed || !SAFE_IMAGE_URL_REGEX.test(trimmed)) return null;
  return trimmed;
}

const VI_NUMBER_FORMATTER = new Intl.NumberFormat('vi-VN', {
  maximumFractionDigits: 1,
});

enum DrawerTab {
  DETAIL = 'DETAIL',
  LIST = 'LIST',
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

const DRAWER_SOURCE_NOTE =
  'Lưu ý: Ranh giới tỉnh nền trên bản đồ theo địa giới trước 2025; tọa độ chỉ mang tính định vị không gian lịch sử.';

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

function TerritoryBoundaryCard({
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

const PIN_ARTICLE_SECTION_TITLES: Readonly<Record<PinArticleListMode, string>> = {
  [PinArticleListMode.PIN_LINKED]: 'Bài viết về địa điểm này',
  [PinArticleListMode.TOPIC_FALLBACK]: 'Bài viết cùng chiến dịch',
};

function ArticleCoverThumbnail({
  src,
}: {
  src: string | null | undefined;
}) {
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

function ArticleRowContent({
  article,
}: {
  article: PublicTimelineNodeArticle;
}) {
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

function PinDetailBody({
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

function NodeOnlyDetailBody({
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

function DrawerHeaderTitle({
  activePin,
  activeNodeStop,
  primaryTerritory,
}: {
  activePin: ResolvedAtlasPin | null;
  activeNodeStop: CampaignNodeStop | null;
  primaryTerritory: PublicHistoricalMapTerritory | null;
}) {
  if (activePin) {
    const roleLabel = resolvePinRoleLabel(activePin);
    const timeLabel = resolvePinTimeLabel(activePin, activeNodeStop);
    return (
      <div className="mt-2.5 space-y-1.5">
        <h2 className="m-0 font-serif text-lg font-bold leading-snug text-[#5C191C]">
          {activePin.title}
        </h2>
        <div className="flex flex-wrap items-center gap-1.5">
          {roleLabel && (
            <span className="rounded-full bg-[#FBECEB] px-2 py-0.5 text-[10.5px] font-bold text-[#9B1B20]">
              {roleLabel}
            </span>
          )}
          {timeLabel && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#B8893F]/15 px-2 py-0.5 text-[10.5px] font-semibold text-[#6B4C1F]">
              <Clock size={10} aria-hidden="true" /> {timeLabel}
            </span>
          )}
        </div>
      </div>
    );
  }

  if (primaryTerritory) {
    return (
      <div className="mt-2.5 space-y-0.5">
        <h2 className="m-0 font-serif text-lg font-bold leading-snug text-[#5C191C]">
          {primaryTerritory.name}
        </h2>
        {primaryTerritory.subtitle && (
          <p className="m-0 text-[11px] font-medium text-[#7A5B36]">
            {primaryTerritory.subtitle}
          </p>
        )}
      </div>
    );
  }

  return null;
}

function DrawerHeader({
  tab,
  pinCount,
  quickCheckCount,
  activePin,
  activeNodeStop,
  primaryTerritory,
  onChangeTab,
  onOpenQuickCheck,
  onClose,
}: {
  tab: DrawerTab;
  pinCount: number;
  quickCheckCount: number;
  activePin: ResolvedAtlasPin | null;
  activeNodeStop: CampaignNodeStop | null;
  primaryTerritory: PublicHistoricalMapTerritory | null;
  onChangeTab: (next: DrawerTab) => void;
  onOpenQuickCheck?: () => void;
  onClose: () => void;
}) {
  return (
    <div className="shrink-0 border-b border-[#B8893F]/25 bg-[#FAF4E6]/95 px-2.5 py-2">
      <div className="flex flex-nowrap items-center justify-between gap-1.5">
        <div className="flex min-w-0 shrink items-center gap-0.5 rounded-full border border-[#B8893F]/30 bg-white p-0.5 text-[11px] font-bold">
          <button
            type="button"
            onClick={() => onChangeTab(DrawerTab.DETAIL)}
            className={`min-h-[38px] cursor-pointer whitespace-nowrap rounded-full px-2.5 py-1 transition sm:min-h-[28px] sm:py-0.5 ${
              tab === DrawerTab.DETAIL
                ? 'bg-[#7A1F24] text-white'
                : 'text-[#5C4432] hover:text-[#7A1F24]'
            }`}
          >
            Hồ sơ
          </button>
          <button
            type="button"
            onClick={() => onChangeTab(DrawerTab.LIST)}
            className={`min-h-[38px] cursor-pointer whitespace-nowrap rounded-full px-2.5 py-1 transition sm:min-h-[28px] sm:py-0.5 ${
              tab === DrawerTab.LIST
                ? 'bg-[#7A1F24] text-white'
                : 'text-[#5C4432] hover:text-[#7A1F24]'
            }`}
          >
            Danh sách ({pinCount})
          </button>
        </div>

        <div className="flex shrink-0 flex-nowrap items-center gap-1">
          {quickCheckCount > 0 && onOpenQuickCheck && (
            <button
              type="button"
              onClick={onOpenQuickCheck}
              title="Ôn nhanh"
              aria-label="Ôn nhanh"
              className="inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-full border border-[#7A1F24]/35 bg-[#FBECEB]/80 px-2.5 py-1 text-[11px] font-bold text-[#7A1F24] transition hover:bg-[#7A1F24] hover:text-[#FFF6E3] sm:min-h-[28px] sm:py-0.5"
            >
              <HelpCircle size={12} aria-hidden="true" />
              <span>Ôn nhanh</span>
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            title="Thu gọn bảng thông tin"
            aria-label="Thu gọn bảng thông tin"
            className="flex min-h-[38px] min-w-[36px] shrink-0 cursor-pointer items-center justify-center rounded-full p-1 text-[#6E5846] hover:bg-[#F3E7CC] hover:text-[#5C191C] sm:min-h-[28px] sm:min-w-[28px]"
          >
            <PanelRightClose size={15} aria-hidden="true" />
          </button>
        </div>
      </div>

      {tab === DrawerTab.DETAIL && (
        <DrawerHeaderTitle
          activePin={activePin}
          activeNodeStop={activeNodeStop}
          primaryTerritory={primaryTerritory}
        />
      )}
    </div>
  );
}

function DrawerDetailBody({
  activePin,
  activeNodeStop,
  activeTerritories,
  contextTerritories,
  previousTerritory,
  copied,
  onCopyShareLink,
  onOpenArticle,
}: {
  activePin: ResolvedAtlasPin | null;
  activeNodeStop: CampaignNodeStop | null;
  activeTerritories: readonly PublicHistoricalMapTerritory[];
  contextTerritories: readonly PublicHistoricalMapTerritory[];
  previousTerritory: PublicHistoricalMapTerritory | null;
  copied: boolean;
  onCopyShareLink: () => Promise<void>;
  onOpenArticle?: (slug: string) => void;
}) {
  const hasTerritories = activeTerritories.length > 0;

  if (activePin) {
    return (
      <PinDetailBody
        pin={activePin}
        nodeArticles={activeNodeStop?.articles}
        activeTerritories={activeTerritories}
        contextTerritories={contextTerritories}
        previousTerritory={previousTerritory}
        copied={copied}
        onCopyShareLink={onCopyShareLink}
        onOpenArticle={onOpenArticle}
      />
    );
  }

  if (!hasTerritories) {
    if (activeNodeStop) {
      return (
        <NodeOnlyDetailBody
          activeNodeStop={activeNodeStop}
          onOpenArticle={onOpenArticle}
        />
      );
    }
    return (
      <div className="py-6 text-center text-xs text-[#6E5846]">
        Không có địa danh nào khớp bộ lọc hiện tại.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {activeTerritories.map((territory) => (
        <TerritoryBoundaryCard
          key={territory.id}
          territory={territory}
          previousTerritory={previousTerritory}
        />
      ))}
    </div>
  );
}

function MobileSheetHandle({
  expanded,
  onToggleExpand,
}: {
  expanded: boolean;
  onToggleExpand: () => void;
}) {
  const label = expanded ? 'Thu gọn bảng xuống' : 'Mở rộng bảng lên';
  return (
    <button
      type="button"
      onClick={onToggleExpand}
      aria-expanded={expanded}
      aria-label={label}
      title={label}
      className="flex w-full shrink-0 cursor-pointer items-center justify-center gap-1.5 bg-[#FAF4E6]/95 pt-1.5 pb-0.5 text-[#8A6D4F] transition hover:text-[#5C191C] lg:hidden"
    >
      <span
        aria-hidden="true"
        className="h-1 w-10 rounded-full bg-[#B8893F]/45"
      />
      {expanded ? (
        <ChevronDown size={12} aria-hidden="true" />
      ) : (
        <ChevronUp size={12} aria-hidden="true" />
      )}
    </button>
  );
}

function DrawerListSearchBox({
  query,
  onChangeQuery,
}: {
  query: string;
  onChangeQuery: (value: string) => void;
}) {
  const hasQuery = query.length > 0;
  return (
    <div className="sticky -top-3 z-10 -mx-4 -mt-3 bg-[#FFFBF2] px-4 pt-3 pb-2.5">
      <div className="relative flex items-center">
        <Search
          size={13}
          aria-hidden="true"
          className="pointer-events-none absolute left-2.5 text-[#8A6D4F]"
        />
        <input
          type="text"
          value={query}
          onChange={(e) => onChangeQuery(e.target.value)}
          placeholder="Tìm địa điểm..."
          aria-label="Tìm địa điểm"
          className="w-full rounded-lg border border-[#B8893F]/35 bg-white py-1.5 pl-8 pr-7 text-xs text-[#3D2B1F] placeholder:text-[#9A7D5C] focus:border-[#7A1F24] focus:outline-none focus:ring-1 focus:ring-[#7A1F24]/25"
        />
        {hasQuery && (
          <button
            type="button"
            onClick={() => onChangeQuery('')}
            aria-label="Xóa từ khóa tìm kiếm"
            title="Xóa từ khóa"
            className="absolute right-1.5 cursor-pointer rounded-full p-0.5 text-[#8A6D4F] hover:bg-[#F3E7CC] hover:text-[#5C191C]"
          >
            <X size={12} aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}

function DrawerListBody({
  pins,
  activePinId,
  query,
  onChangeQuery,
  onSelectFromList,
}: {
  pins: readonly ResolvedAtlasPin[];
  activePinId: string | null;
  query: string;
  onChangeQuery?: (value: string) => void;
  onSelectFromList: (pinId: string) => void;
}) {
  return (
    <div>
      {onChangeQuery && (
        <DrawerListSearchBox query={query} onChangeQuery={onChangeQuery} />
      )}
      {pins.length === 0 ? (
        <p className="m-0 py-6 text-center text-xs text-[#6E5846]">
          Không có địa danh nào khớp bộ lọc hiện tại.
        </p>
      ) : (
        <ul className="m-0 list-none space-y-1 p-0">
          {pins.map((pin, idx) => {
            const isActive = pin.id === activePinId;
            return (
              <li key={pin.id}>
                <button
                  type="button"
                  onClick={() => onSelectFromList(pin.id)}
                  className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition ${
                    isActive
                      ? 'bg-[#7A1F24] font-bold text-[#FFF6E3]'
                      : 'text-[#3D2B1F] hover:bg-[#F3E7CC]'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-1.5">
                    <MapPin size={12} className="shrink-0 opacity-75" />
                    <span className="truncate">
                      {idx + 1}. {pin.title}
                    </span>
                  </span>
                  <span
                    className={`shrink-0 text-[10.5px] ${
                      isActive ? 'text-[#FFE7B3]' : 'text-[#8A6D4F]'
                    }`}
                  >
                    {pin.dateText || pin.regionLabel}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function DrawerFooter({
  pins,
  activePin,
  stepPinCount,
  stepPinIndex,
  canStepAcrossCampaign,
  activeStopIndex,
  totalStops,
  revealCount,
  onStep,
  onRevealAll,
}: {
  pins: readonly ResolvedAtlasPin[];
  activePin: ResolvedAtlasPin | null;
  stepPinCount?: number;
  stepPinIndex?: number | null;
  canStepAcrossCampaign: boolean;
  activeStopIndex: number | null;
  totalStops: number;
  revealCount: number | null;
  onStep: (delta: -1 | 1) => void;
  onRevealAll?: () => void;
}) {
  const totalCount =
    typeof stepPinCount === 'number' && stepPinCount > 0
      ? stepPinCount
      : pins.length;
  if (totalCount <= 1 && !canStepAcrossCampaign) return null;

  const foundIdx = activePin ? pins.findIndex((p) => p.id === activePin.id) : -1;
  const currentIndex =
    typeof stepPinIndex === 'number' && stepPinIndex >= 0
      ? stepPinIndex
      : foundIdx >= 0
        ? foundIdx
        : 0;
  const hasStopCounter = activeStopIndex !== null && totalStops > 0;

  return (
    <div className="shrink-0 border-t border-[#B8893F]/25 bg-[#FAF4E6]/95 px-3 py-2">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onStep(-1)}
          className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-0.5 rounded-lg border border-[#B8893F]/45 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#5C191C] transition hover:bg-[#F3E7CC] sm:min-h-[34px] sm:py-1 sm:text-[11px]"
        >
          <ChevronLeft size={14} aria-hidden="true" /> Điểm trước
        </button>

        <div className="flex min-w-0 flex-col items-center justify-center text-center leading-tight">
          <span className="font-mono text-[11px] font-bold text-[#6B4C1F]">
            Điểm {currentIndex + 1}/{totalCount}
          </span>
          {hasStopCounter && (
            <span className="text-[10px] font-semibold text-[#8A6D4F]">
              Mốc {activeStopIndex + 1}/{totalStops}
            </span>
          )}
          {revealCount !== null && onRevealAll && (
            <button
              type="button"
              onClick={onRevealAll}
              className="mt-0.5 cursor-pointer rounded-full border border-[#B8893F]/45 bg-white px-2 py-0.5 text-[10px] font-semibold text-[#5C191C] hover:bg-[#F3E7CC]"
            >
              Hiện hết
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => onStep(1)}
          className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-0.5 rounded-lg border border-[#B8893F]/45 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#5C191C] transition hover:bg-[#F3E7CC] sm:min-h-[34px] sm:py-1 sm:text-[11px]"
        >
          Điểm sau <ChevronRight size={14} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

export function HistoricalMapDetailDrawer({
  open,
  activePin,
  activeNodeStop = null,
  activeTerritories = [],
  contextTerritories = [],
  previousTerritory = null,
  pins,
  stepPinCount,
  stepPinIndex = null,
  canStepAcrossCampaign = false,
  activeStopIndex = null,
  totalStops = 0,
  copied,
  revealCount = null,
  query,
  readingArticleSlug = null,
  quickCheckCount = 0,
  quickCheckOpen = false,
  quickCheckQuestions = [],
  onChangeQuery,
  onSelectPin,
  onStepSequence,
  onRevealAll,
  onCopyShareLink,
  onMobileExpandedChange,
  onOpenArticle,
  onCloseArticle,
  onOpenQuickCheck,
  onCloseQuickCheck,
  onClose,
}: {
  open: boolean;
  activePin: ResolvedAtlasPin | null;
  activeNodeStop?: CampaignNodeStop | null;
  activeTerritories?: readonly PublicHistoricalMapTerritory[];
  contextTerritories?: readonly PublicHistoricalMapTerritory[];
  previousTerritory?: PublicHistoricalMapTerritory | null;
  pins: readonly ResolvedAtlasPin[];
  stepPinCount?: number;
  stepPinIndex?: number | null;
  canStepAcrossCampaign?: boolean;
  activeStopIndex?: number | null;
  totalStops?: number;
  copied: boolean;
  revealCount?: number | null;
  query?: string;
  readingArticleSlug?: string | null;
  quickCheckCount?: number;
  quickCheckOpen?: boolean;
  quickCheckQuestions?: readonly PublicMapQuickCheckQuestion[];
  onChangeQuery?: (value: string) => void;
  onSelectPin: (pinId: string) => void;
  onSelectStepIndex?: (idx: number) => void;
  onStepSequence?: (delta: -1 | 1) => void;
  onRevealAll?: () => void;
  onCopyShareLink: () => Promise<void>;
  onMobileExpandedChange?: (expanded: boolean) => void;
  onOpenArticle?: (slug: string) => void;
  onCloseArticle?: () => void;
  onOpenQuickCheck?: () => void;
  onCloseQuickCheck?: () => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<DrawerTab>(DrawerTab.DETAIL);
  const [mobileExpanded, setMobileExpanded] = useState(false);

  if (!open) return null;

  const isReadingArticle = Boolean(readingArticleSlug);

  const handleStep = (delta: -1 | 1) => {
    if (onStepSequence) {
      onStepSequence(delta);
      return;
    }
    if (pins.length === 0) return;
    const foundIdx = activePin ? pins.findIndex((p) => p.id === activePin.id) : -1;
    const currentIndex = foundIdx >= 0 ? foundIdx : 0;
    const nextPin = pins[(currentIndex + delta + pins.length) % pins.length];
    if (nextPin) onSelectPin(nextPin.id);
  };

  const handleSelectFromList = (pinId: string) => {
    onSelectPin(pinId);
    setTab(DrawerTab.DETAIL);
  };

  const mobileHeightClass = mobileExpanded ? 'h-[72vh]' : 'h-[42vh]';
  const desktopWidthClass = isReadingArticle ? 'lg:w-[640px]' : 'lg:w-[400px]';

  const renderDrawerBody = () => {
    if (readingArticleSlug) {
      return (
        <HistoricalMapArticleReader
          slug={readingArticleSlug}
          onBack={() => onCloseArticle?.()}
          onClosePanel={onClose}
        />
      );
    }
    if (quickCheckOpen) {
      return (
        <HistoricalMapQuickCheck
          questions={quickCheckQuestions}
          onBack={() => onCloseQuickCheck?.()}
          onClosePanel={onClose}
        />
      );
    }
    return (
      <>
        <DrawerHeader
          tab={tab}
          pinCount={pins.length}
          quickCheckCount={quickCheckCount}
          activePin={activePin}
          activeNodeStop={activeNodeStop}
          primaryTerritory={activeTerritories[0] ?? null}
          onChangeTab={setTab}
          onOpenQuickCheck={onOpenQuickCheck}
          onClose={onClose}
        />

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3 pb-6">
          {tab === DrawerTab.DETAIL ? (
            <DrawerDetailBody
              activePin={activePin}
              activeNodeStop={activeNodeStop}
              activeTerritories={activeTerritories}
              contextTerritories={contextTerritories}
              previousTerritory={previousTerritory}
              copied={copied}
              onCopyShareLink={onCopyShareLink}
              onOpenArticle={onOpenArticle}
            />
          ) : (
            <DrawerListBody
              pins={pins}
              activePinId={activePin?.id ?? null}
              query={query ?? ''}
              onChangeQuery={onChangeQuery}
              onSelectFromList={handleSelectFromList}
            />
          )}
        </div>

        <DrawerFooter
          pins={pins}
          activePin={activePin}
          stepPinCount={stepPinCount}
          stepPinIndex={stepPinIndex}
          canStepAcrossCampaign={canStepAcrossCampaign}
          activeStopIndex={activeStopIndex}
          totalStops={totalStops}
          revealCount={revealCount}
          onStep={handleStep}
          onRevealAll={onRevealAll}
        />
      </>
    );
  };

  return (
    <aside
      data-tour="map-detail-drawer"
      className={`fixed inset-x-0 bottom-0 z-[520] flex flex-col overflow-hidden rounded-t-2xl border-t border-[#B8893F]/35 bg-[#FFFBF2] shadow-2xl transition-[height] duration-200 ${mobileHeightClass} lg:relative lg:inset-auto lg:z-auto lg:h-full ${desktopWidthClass} lg:shrink-0 lg:rounded-none lg:border-0 lg:border-l lg:border-[#B8893F]/30 lg:bg-[#FFFBF2] lg:shadow-none lg:transition-[width] lg:duration-200`}
    >
      <MobileSheetHandle
        expanded={mobileExpanded}
        onToggleExpand={() =>
          setMobileExpanded((prev) => {
            const next = !prev;
            onMobileExpandedChange?.(next);
            return next;
          })
        }
      />
      {renderDrawerBody()}
    </aside>
  );
}
