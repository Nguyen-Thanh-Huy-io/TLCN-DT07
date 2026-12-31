'use client';

import { KeyboardKey } from '@/constants/enums';
import { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X, Bookmark, Compass, LayoutList, Search, SlidersHorizontal, ChevronDown, Layers, ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react';
import { TimelineFacetKey, type Era, type SubEra, type TimeNode, type TimelineEvent } from './sk-adapter';
import { AttachedArticlesList } from './AttachedArticlesList';
import { ArticlePreviewContent } from './ArticlePreviewContent';
import type { PublicRelatedArticleChipDto } from '@/services/entities/landing.dto';
import { RemoteImage } from '@/components/common/CommonUi';
import { FilterDialog, toggleValue } from '@/components/filters/ChipFilter';
import {
  getDeepestCategoryIds,
  selectSingleRootCategory,
  toggleSubCategoryNode,
} from '@/components/filters/CategoryHierarchyFilterSection';
import {
  activePublicFacetFilterCount,
  PublicContentFilterSections,
  type PublicContentFacetFilterState,
} from '@/components/filters/PublicContentFilterSections';
import {
  PUBLIC_ROUTES,
  type ArticleCatalogTagFacet,
  type PublicCategory,
} from '@/services/public/public-content.service';
import { EcosystemBridgeFacade } from '@/services/navigation/ecosystem-bridge.facade';
import Link from 'next/link';

// === SkUi.tsx ===
export function Button({ className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button className={`sk-button ${className}`} {...props} />;
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} />;
}

export function Badge({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <span className={`sk-badge ${className}`}>{children}</span>;
}

export function Heading({
  children,
  className = "",
  level = 2,
}: {
  children: ReactNode;
  className?: string;
  level?: 1 | 2 | 3;
}) {
  const Tag = `h${level}` as "h1" | "h2" | "h3";
  return <Tag className={className}>{children}</Tag>;
}



export function Modal({
  open,
  onClose,
  title,
  children,
  sheet = false,
  className = "",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children?: ReactNode;
  sheet?: boolean;
  className?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === KeyboardKey.ESCAPE) onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    const originalOverflow = document.body.style.overflow;
    const originalPaddingRight = document.body.style.paddingRight;
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.overflow = "hidden";
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`;
    }
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = originalOverflow;
      document.body.style.paddingRight = originalPaddingRight;
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            key="sk-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="sk-modal-overlay"
            onClick={onClose}
            aria-hidden="true"
          />
          <motion.div
            key="sk-content"
            role="dialog"
            aria-modal="true"
            className={`${sheet ? "sk-sheet" : "sk-dialog"} ${className}`}
            initial={sheet ? { x: "100%" } : { opacity: 0, scale: 0.97, x: "-50%", y: "-50%" }}
            animate={sheet ? { x: 0 } : { opacity: 1, scale: 1, x: "-50%", y: "-50%" }}
            exit={sheet ? { x: "100%" } : { opacity: 0, scale: 0.97, x: "-50%", y: "-50%" }}
            transition={sheet ? { type: "spring", damping: 28, stiffness: 260 } : { duration: 0.18 }}
          >
            <div className="sk-modal-heading">
              <h2>{title}</h2>
              <Button aria-label="Đóng" onClick={onClose}>
                <X size={20} />
              </Button>
            </div>
            {children}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

// === FilterBar.tsx ===
export interface TimelineFilters extends PublicContentFacetFilterState {
  eras: string[];
  subs: string[];
}

export const EMPTY_FILTERS: TimelineFilters = {
  eras: [],
  subs: [],
  rootCategoryId: null,
  subCategoryIds: [],
  tags: [],
};

/** Bỏ một giá trị thời kỳ/giai đoạn khỏi bộ lọc. */
export function withoutEraOrSubValue(
  filters: TimelineFilters,
  key: 'eras' | 'subs',
  value: string,
  eras: Era[],
): TimelineFilters {
  const next = { ...filters, [key]: filters[key].filter((v) => v !== value) };
  if (key === TimelineFacetKey.ERAS) {
    const dropped = new Set(eras.find((e) => e.id === value)?.subEras.map((s) => s.id));
    next.subs = next.subs.filter((s) => !dropped.has(s));
  }
  return next;
}

interface FilterChipEntry {
  id: string;
  label: string;
  onRemove: () => void;
}

function buildTimelineFilterChips(
  filters: TimelineFilters,
  eras: Era[],
  subs: Era['subEras'],
  categories: PublicCategory[],
  tagNamesById: ReadonlyMap<string, string>,
  onFilters: (f: TimelineFilters) => void,
  focusedTocLabel?: string | null,
  onClearTocFocus?: () => void,
): FilterChipEntry[] {
  const catById = new Map(categories.map((c) => [c.id, c]));
  const deepestSubs = getDeepestCategoryIds(filters.subCategoryIds, categories);
  const activeCatIds =
    deepestSubs.length > 0
      ? deepestSubs
      : filters.rootCategoryId
        ? [filters.rootCategoryId]
        : [];

  return [
    ...(focusedTocLabel && onClearTocFocus
      ? [
          {
            id: 'toc-focus',
            label: `Mục lục: ${focusedTocLabel}`,
            onRemove: onClearTocFocus,
          },
        ]
      : []),
    ...filters.eras.map((v) => ({
      id: `era-${v}`,
      label: eras.find((e) => e.id === v)?.title ?? 'Thời kỳ',
      onRemove: () => onFilters(withoutEraOrSubValue(filters, 'eras', v, eras)),
    })),
    ...filters.subs.map((v) => ({
      id: `sub-${v}`,
      label: subs.find((s) => s.id === v)?.title ?? 'Giai đoạn',
      onRemove: () => onFilters(withoutEraOrSubValue(filters, 'subs', v, eras)),
    })),
    ...activeCatIds.map((cid) => ({
      id: `cat-${cid}`,
      label: catById.get(cid)?.name ?? cid,
      onRemove: () => {
        if (filters.rootCategoryId === cid && filters.subCategoryIds.length === 0) {
          onFilters(selectSingleRootCategory(filters, cid));
        } else {
          onFilters(toggleSubCategoryNode(filters, cid, categories));
        }
      },
    })),
    ...filters.tags.map((tid) => ({
      id: `tag-${tid}`,
      label: tagNamesById.get(tid) ?? `#${tid}`,
      onRemove: () => onFilters({ ...filters, tags: toggleValue(filters.tags, tid) }),
    })),
  ];
}

export function FilterBar({
  query,
  onQuery,
  filters,
  onFilters,
  onOpenSheet,
  eras,
  subs,
  categories,
  tagNamesById,
  compact,
  onCompact,
  bookmarksOnly,
  onBookmarksOnly,
  savedCount,
  focusedTocLabel,
  onClearTocFocus,
}: {
  query: string;
  onQuery: (v: string) => void;
  filters: TimelineFilters;
  onFilters: (f: TimelineFilters) => void;
  onOpenSheet: () => void;
  eras: Era[];
  subs: Era['subEras'];
  categories: PublicCategory[];
  tagNamesById: ReadonlyMap<string, string>;
  compact: boolean;
  onCompact: () => void;
  bookmarksOnly: boolean;
  onBookmarksOnly: () => void;
  savedCount: number;
  focusedTocLabel?: string | null;
  onClearTocFocus?: () => void;
}) {
  const facetCount = activePublicFacetFilterCount(filters, categories);
  const chips = buildTimelineFilterChips(
    filters,
    eras,
    subs,
    categories,
    tagNamesById,
    onFilters,
    focusedTocLabel,
    onClearTocFocus,
  );

  return (
    <div className="sk-filter-bar" data-tour="timeline-filter-bar">
      <div className="sk-search-field">
        <Search size={18} />
        <Input
          aria-label="Tìm kiếm lịch sử"
          placeholder="Tìm sự kiện, nhân vật, địa danh..."
          value={query}
          onChange={(e) => onQuery(e.target.value)}
        />
        {query && (
          <Button aria-label="Xóa tìm kiếm" onClick={() => onQuery('')}>
            <X size={14} />
          </Button>
        )}
      </div>
      <Button className={`sk-filter-open ${facetCount ? 'sk-is-on' : ''}`} onClick={onOpenSheet} aria-haspopup="dialog">
        <SlidersHorizontal size={16} />
        <span>Bộ lọc</span>
        {facetCount > 0 && <span className="sk-badge">{facetCount}</span>}
      </Button>
      <span className="sk-filter-divider" />
      <Button className={`sk-saved-button ${bookmarksOnly ? 'sk-is-on' : ''}`} onClick={onBookmarksOnly}>
        <Bookmark size={15} fill={bookmarksOnly ? 'currentColor' : 'none'} />
        <span>Đã lưu</span>
        {savedCount > 0 && <span className="sk-badge">{savedCount}</span>}
      </Button>
      <Button
        className={`sk-compact-button ${compact ? 'sk-is-on' : ''}`}
        aria-label={compact ? 'Mở rộng chi tiết mốc sự kiện' : 'Thu gọn danh sách mốc sự kiện'}
        aria-pressed={compact}
        onClick={onCompact}
      >
        <LayoutList size={17} />
        <span>Thu gọn</span>
        <span className={`sk-switch ${compact ? 'sk-on' : ''}`} />
      </Button>
      {chips.length > 0 && (
        <div className="sk-active-filters">
          {chips.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={c.onRemove}
              aria-label={`Bỏ lọc ${c.label}`}
            >
              {c.label}
              <X size={13} />
            </button>
          ))}
          {chips.length > 1 && (
            <button
              type="button"
              className="sk-active-clear"
              onClick={() => {
                onFilters(EMPTY_FILTERS);
                onClearTocFocus?.();
              }}
            >
              Xóa tất cả
            </button>
          )}
        </div>
      )}
    </div>
  );
}

  // === FilterSheet.tsx ===
export function FilterSheet({
  open,
  value,
  onApply,
  onClose,
  countFor,
  categories,
  branchCategoryCounts,
  tagOptions,
}: {
  open: boolean;
  value: TimelineFilters;
  onApply: (filters: TimelineFilters) => void;
  onClose: () => void;
  countFor: (filters: TimelineFilters) => number;
  categories: PublicCategory[];
  branchCategoryCounts: Map<string, number>;
  tagOptions: ArticleCatalogTagFacet[];
}) {
  const emptyFacetsOnly: TimelineFilters = {
    ...value,
    rootCategoryId: null,
    subCategoryIds: [],
    tags: [],
  };

  return (
    <FilterDialog
      open={open}
      value={value}
      empty={emptyFacetsOnly}
      countFor={countFor}
      onApply={onApply}
      onClose={onClose}
    >
      {(draft, setDraft) => (
        <PublicContentFilterSections
          draft={draft}
          setDraft={setDraft}
          categories={categories}
          branchCategoryCounts={branchCategoryCounts}
          tagOptions={tagOptions}
          rootUnitLabel="dấu mốc"
          subUnitLabel="mốc"
          tagUnitLabel="dấu mốc"
        />
      )}
    </FilterDialog>
  );
}

// === Minimap.tsx ===
/** "Giai đoạn Trưng Nữ Vương (40 - 43)" → "Giai đoạn Trưng Nữ Vương": năm đã có ở chip riêng. */
export function shortTitle(title: string): string {
  return title.replace(/\s*\([^()]*\d[^()]*\)\s*$/, "").trim() || title;
}

/** Tên giai đoạn trong cột hẹp: bỏ tiền tố lặp lại ("Thời kỳ", "Giai đoạn"...) — tên đầy đủ ở tooltip. */
export function sidebarName(title: string): string {
  const short = shortTitle(title).replace(/^(Thời kỳ|Thời đại|Giai đoạn)\s+/i, "");
  return short.charAt(0).toUpperCase() + short.slice(1);
}

/** "2879 TCN – 208 TCN" → "2879–208 TCN" khi hai đầu cùng hậu tố, để chip năm gọn. */
export function compactPeriod(label: string): string {
  const cleaned = label.replace(/[()]/g, "").trim();
  const match = cleaned.match(/^(\d+)\s*(TCN|CN)?\s*[–-]\s*(\d+|Nay)\s*(TCN|CN)?$/);
  if (!match) return cleaned;
  const [, from, fromEra, to, toEra] = match;
  if (fromEra && fromEra === toEra) return `${from}–${to} ${toEra}`;
  return `${from}${fromEra ? ` ${fromEra}` : ""}–${to}${toEra ? ` ${toEra}` : ""}`;
}

const MINIMAP_MAX_INDENT_DEPTH = 4;
const MINIMAP_INDENT_STEP_PX = 12;

function isMinimapBranchActive(
  sub: SubEra,
  activeId: string,
  childrenMap: ReadonlyMap<string, SubEra[]>,
  visited: Set<string>,
): boolean {
  if (sub.id === activeId || sub.alternateTimelines?.some((alt) => alt.id === activeId)) {
    return true;
  }
  if (visited.has(sub.id)) return false;
  visited.add(sub.id);
  const children = childrenMap.get(sub.id) ?? [];
  return children.some((child) => isMinimapBranchActive(child, activeId, childrenMap, visited));
}

function buildMinimapTreeData(era: Era): {
  roots: SubEra[];
  childrenMap: Map<string, SubEra[]>;
  activeNodeCountById: Map<string, number>;
} {
  const sourceSubs = era.tocSubEras && era.tocSubEras.length > 0 ? era.tocSubEras : era.subEras;
  const byId = new Set(sourceSubs.map((s) => s.id));
  const childrenMap = new Map<string, SubEra[]>();
  const roots: SubEra[] = [];
  const activeNodeCountById = new Map<string, number>();

  for (const s of sourceSubs) {
    activeNodeCountById.set(s.id, s.timeNodes.length);
    const parentId = s.parentId ?? null;
    if (!parentId || parentId === era.id || !byId.has(parentId) || parentId === s.id) {
      roots.push(s);
      continue;
    }
    const list = childrenMap.get(parentId) ?? [];
    list.push(s);
    childrenMap.set(parentId, list);
  }
  return { roots, childrenMap, activeNodeCountById };
}

function renderMinimapSubBranch(
  nodes: readonly SubEra[],
  depth: number,
  active: string,
  childrenMap: ReadonlyMap<string, SubEra[]>,
  activeNodeCountById: ReadonlyMap<string, number>,
  visited: Set<string>,
  onJumpSubEra: (subEraId: string) => void,
): ReactNode {
  return nodes.map((s) => {
    if (visited.has(s.id)) return null;
    visited.add(s.id);
    const children = childrenMap.get(s.id) ?? [];
    const representsTopic =
      Boolean(s.isVirtualTopic) || Boolean(s.alternateTimelines && s.alternateTimelines.length > 1);
    const label = representsTopic ? s.topicName?.trim() || s.title : s.title;
    const isActive = isMinimapBranchActive(s, active, childrenMap, new Set());
    const directCount = activeNodeCountById.get(s.id) ?? s.timeNodes.length;
    const indentPx = Math.min(depth, MINIMAP_MAX_INDENT_DEPTH) * MINIMAP_INDENT_STEP_PX;

    return (
      <div key={s.id}>
        <Button
          className={isActive ? "sk-active" : ""}
          style={indentPx > 0 ? { paddingLeft: indentPx } : undefined}
          onClick={() => onJumpSubEra(s.id)}
          title={`${label} — ${directCount} mốc`}
        >
          <span className="sk-tree-dot" />
          <span className="sk-tree-name">
            {sidebarName(label)}
            <small>
              {s.periodLabel ? `${compactPeriod(s.periodLabel)} · ` : ''}
              {directCount} mốc
            </small>
          </span>
        </Button>
        {children.length > 0 &&
          renderMinimapSubBranch(
            children,
            depth + 1,
            active,
            childrenMap,
            activeNodeCountById,
            visited,
            onJumpSubEra,
          )}
      </div>
    );
  });
}

export function Minimap({
  eras,
  active,
  totalEvents,
  onJumpEra,
  onJumpSubEra,
}: {
  eras: Era[];
  active: string;
  totalEvents: number;
  onJumpEra: (era: Era) => void;
  onJumpSubEra: (subEraId: string) => void;
}) {
  // Chỉ mở thời kỳ đang xem; người dùng có thể mở/thu thêm bằng tay.
  const activeEraId = useMemo(() => eras.find((e) => e.subEras.some((s) => s.id === active))?.id, [eras, active]);
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  const isOpen = (eraId: string) => toggled[eraId] ?? (eraId === (activeEraId ?? eras[0]?.id));

  return (
    <aside className="sk-minimap">
      <div className="sk-minimap-title">
        <Layers size={16} /> Các thời kỳ
      </div>
      {eras.length === 0 && <p className="sk-minimap-empty">Không có thời kỳ nào khớp bộ lọc.</p>}
      {eras.map((e, i) => {
        const open = isOpen(e.id);
        const nodeCount = e.subEras.reduce((n, s) => n + s.timeNodes.length, 0);
        const treeData = open ? buildMinimapTreeData(e) : null;
        return (
          <div className={`sk-tree-era ${open ? "sk-open" : ""}`} key={e.id}>
            <div className="sk-tree-parent-row">
              <Button className="sk-tree-parent" onClick={() => onJumpEra(e)} title={e.title}>
                <span className="sk-era-number">{String(i + 1).padStart(2, "0")}</span>
                <span className="sk-tree-text">
                  <strong>{shortTitle(e.title)}</strong>
                  <small>
                    {e.periodLabel ? `${compactPeriod(e.periodLabel)} · ` : ''}
                    {e.subEras.length} giai đoạn · {nodeCount} mốc
                  </small>
                </span>
              </Button>
              <Button
                className="sk-tree-toggle"
                aria-label={open ? "Thu gọn thời kỳ" : "Mở thời kỳ"}
                aria-expanded={open}
                onClick={() => setToggled((t) => ({ ...t, [e.id]: !open }))}
              >
                <ChevronDown size={14} />
              </Button>
            </div>
            {open && treeData && (
              <div className="sk-tree-children">
                {renderMinimapSubBranch(
                  treeData.roots,
                  0,
                  active,
                  treeData.childrenMap,
                  treeData.activeNodeCountById,
                  new Set([e.id]),
                  onJumpSubEra,
                )}
              </div>
            )}
          </div>
        );
      })}
      <div className="sk-sidebar-bottom">
        <span className="sk-status-dot" /> Đang khám phá {totalEvents} dấu mốc
      </div>
    </aside>
  );
}

interface EventDetailPayloadLike {
  event: TimelineEvent;
  node: TimeNode;
  selectedArticle?: PublicRelatedArticleChipDto | null;
}

function EventMilestoneDetailBody({
  detail,
  siblings,
  scrollBodyRef,
  saved,
  onClose,
  onSelect,
  onStep,
  onSave,
}: {
  detail: EventDetailPayloadLike;
  siblings: TimelineEvent[];
  scrollBodyRef: React.RefObject<HTMLDivElement | null>;
  saved: boolean;
  onClose: () => void;
  onSelect: (d: EventDetailPayloadLike) => void;
  onStep: (direction: 1 | -1) => void;
  onSave?: (id: string) => void;
}) {
  const { event, node } = detail;
  const relatedArticles = event.relatedArticles ?? [];

  return (
    <div className="sk-detail-shell">
      <div className="sk-detail-scroll" ref={scrollBodyRef}>
        {event.imageUrl && (
          <div className="sk-detail-hero">
            <RemoteImage className="sk-detail-image" src={event.imageUrl} alt={event.title} />
          </div>
        )}
        <div className="sk-detail-body">
          <div className="sk-detail-top-meta">
            <Badge>{event.category}</Badge>
            <span className="sk-detail-date">{event.spanLabel ?? event.dateLabel}</span>
          </div>
          <Heading level={2} className="sk-detail-heading">
            {event.title}
          </Heading>
          {event.dateNote && event.dateNote !== event.dateLabel && (
            <p className="sk-detail-note">{event.dateNote}</p>
          )}
          <div className="sk-detail-text">{event.content || event.summary}</div>

          {event.tags.length > 0 && (
            <div className="sk-detail-tags">
              {event.tags.slice(0, 6).map((t) => (
                <span key={t}>#{t}</span>
              ))}
            </div>
          )}

          {relatedArticles.length > 0 && (
            <div className="sk-detail-siblings sk-detail-attached">
              <Heading level={3}>Bài viết đính kèm ({relatedArticles.length})</Heading>
              <AttachedArticlesList
                articles={relatedArticles}
                initialLimit={relatedArticles.length}
                hideHeader
                onPreviewArticle={(art) =>
                  onSelect({ event, node, selectedArticle: art })
                }
              />
            </div>
          )}

          {siblings.length > 0 && (
            <div className="sk-detail-siblings">
              <Heading level={3}>Cùng thời điểm ({siblings.length})</Heading>
              {siblings.map((ev) => (
                <Button
                  className="sk-related-event"
                  key={ev.id}
                  onClick={() => onSelect({ event: ev, node })}
                >
                  <span>{ev.title}</span>
                  <ArrowUpRight size={15} />
                </Button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="sk-detail-sticky-footer">
        <div className="sk-detail-cta-row">
          {event.slug && (
            <Link
              className="sk-detail-cta-primary"
              href={`/bai-viet/${event.slug}`}
              onClick={onClose}
            >
              Đọc bài đầy đủ <ArrowUpRight size={15} />
            </Link>
          )}
          <Link
            className="sk-detail-cta-secondary"
            href={PUBLIC_ROUTES.CONCEPT_CANVAS_EXPLORE(event.title)}
            onClick={onClose}
          >
            <Compass size={14} /> Canvas AI
          </Link>
          <Button
            type="button"
            className="sk-detail-cta-secondary"
            onClick={() => {
              const titleText = event.title;
              const dateText = event.spanLabel ?? event.dateLabel;
              onClose();
              EcosystemBridgeFacade.openAiAssistant(
                `Hãy giải thích bối cảnh, diễn biến chính và ý nghĩa lịch sử của dấu mốc "${titleText}" (${dateText}).`,
              );
            }}
          >
            <span>Sử Gia AI</span>
          </Button>
          {onSave && (
            <Button
              type="button"
              className={`sk-detail-cta-icon ${saved ? "sk-saved" : ""}`}
              aria-label={saved ? "Bỏ lưu dấu mốc" : "Lưu dấu mốc"}
              title={saved ? "Bỏ lưu dấu mốc" : "Lưu dấu mốc"}
              onClick={() => onSave(event.id)}
            >
              <Bookmark size={15} fill={saved ? "currentColor" : "none"} />
            </Button>
          )}
        </div>
        <div className="sk-drawer-navigation">
          <Button onClick={() => onStep(-1)}>
            <ArrowLeft size={14} /> Dấu mốc trước
          </Button>
          <Button onClick={() => onStep(1)}>
            Dấu mốc tiếp theo <ArrowRight size={14} />
          </Button>
        </div>
      </div>
    </div>
  );
}

// === EventDetailModal.tsx ===
export function EventDetailModal({
  detail,
  onClose,
  onSelect,
  onStep,
  saved = false,
  onSave,
}: {
  detail: EventDetailPayloadLike | null;
  onClose: () => void;
  onSelect: (d: EventDetailPayloadLike) => void;
  onStep: (direction: 1 | -1) => void;
  saved?: boolean;
  onSave?: (id: string) => void;
}) {
  const scrollBodyRef = useRef<HTMLDivElement>(null);
  const siblings = detail
    ? detail.node.events.filter((ev) => ev.id !== detail.event.id)
    : [];
  const activeArticle = detail?.selectedArticle ?? null;

  useEffect(() => {
    if (scrollBodyRef.current) {
      scrollBodyRef.current.scrollTop = 0;
    }
  }, [detail?.event.id, activeArticle?.id]);

  return (
    <Modal
      open={!!detail}
      onClose={onClose}
      title={activeArticle ? 'Tóm tắt bài viết' : 'Hồ sơ dấu mốc'}
      sheet
      className="sk-sheet-compact"
    >
      {detail && activeArticle ? (
        <ArticlePreviewContent
          article={activeArticle}
          milestoneTitle={detail.event.title}
          milestoneDate={detail.event.spanLabel ?? detail.event.dateLabel}
          siblingArticles={detail.event.relatedArticles ?? []}
          onBackToMilestone={() =>
            onSelect({ event: detail.event, node: detail.node, selectedArticle: null })
          }
          onSelectArticle={(art) =>
            onSelect({ event: detail.event, node: detail.node, selectedArticle: art })
          }
          onClose={onClose}
        />
      ) : detail ? (
        <EventMilestoneDetailBody
          detail={detail}
          siblings={siblings}
          scrollBodyRef={scrollBodyRef}
          saved={saved}
          onClose={onClose}
          onSelect={onSelect}
          onStep={onStep}
          onSave={onSave}
        />
      ) : null}
    </Modal>
  );
}
