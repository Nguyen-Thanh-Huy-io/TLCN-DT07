'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ChevronRight, Compass, Loader2, Plus } from 'lucide-react';
import api from '@/services/api';
import {
  buildArticleCatalogSearchParams,
  PublicArticleCatalogSort,
  type PublicArticleCatalogResponse,
  type PublicArticleSummary,
} from '@/services/public/public-content.service';
import type { Era, TimeNode, TimelineEvent } from './sk-adapter';
import { EditorialBranchCard, EditorialMilestoneCard } from './TimelineEditorialCard';
import {
  TimelineEditorialRibbon,
  type EditorialRibbonPoint,
} from './TimelineEditorialRibbon';
import { useHorizontalDragTrack } from './useHorizontalDragTrack';
import {
  buildTimelineTreeForest,
  EditorialStageKind,
  formatTreeYear,
  indexTimelineTreeNodes,
  resolveEditorialStage,
  TIMELINE_EDITORIAL_CONSTANTS,
  type EditorialMilestoneCardItem,
  type TimelineTreeNode,
} from './timeline-tree.strategy';

const CARD_STRIDE_PX = 340;
const PROGRAMMATIC_SCROLL_LOCK_MS = 600;
const EDGE_SCROLL_TOLERANCE_PX = 8;
const CATALOG_PAGE_SIZE = 24;
const CATALOG_SORT_YEAR_ASC = PublicArticleCatalogSort.YEAR_ASC;
const AXIS_SEGMENT_BASE_CLASS =
  'pointer-events-none absolute top-1/2 h-[1.5px] -translate-y-1/2 bg-[#7A1F24]/30';

function EditorialCardTopMarker({
  label,
  isFirst,
  isLast,
  isCurrent,
}: {
  label: string;
  isFirst: boolean;
  isLast: boolean;
  isCurrent: boolean;
}) {
  return (
    <div className="relative mb-3 flex flex-col items-center">
      <span
        className={`font-mono text-[11px] font-bold tracking-wider ${
          isCurrent ? 'text-[#7A1F24]' : 'text-[#6D5642]'
        }`}
      >
        {label}
      </span>
      <div className="relative mt-1.5 flex h-3 w-full items-center justify-center">
        {!isFirst && (
          <span aria-hidden="true" className={`${AXIS_SEGMENT_BASE_CLASS} right-1/2 left-[-10px]`} />
        )}
        {!isLast && (
          <span aria-hidden="true" className={`${AXIS_SEGMENT_BASE_CLASS} right-[-10px] left-1/2`} />
        )}
        <span
          className={`relative z-10 h-2.5 w-2.5 shrink-0 rounded-full border-2 border-[#7A1F24] transition ${
            isCurrent ? 'scale-125 bg-[#7A1F24]' : 'bg-[#FFFDF8]'
          }`}
        />
      </div>
      <span aria-hidden="true" className="h-3.5 w-px bg-[#7A1F24]/25" />
    </div>
  );
}

export interface TimelineTreeOverviewProps {
  readonly eras: readonly Era[];
  readonly hasActiveFilter?: boolean;
  readonly hasContentFilter?: boolean;
  readonly focusedTocId?: string | null;
  readonly ctaLabel?: string;
  readonly onSelectTocId?: (tocId: string | null) => void;
  readonly onDetail: (payload: { event: TimelineEvent; node: TimeNode }) => void;
  readonly onJumpToVertical: (tocId: string) => void;
}

interface CatalogStageState {
  readonly parentId: string;
  readonly items: readonly EditorialMilestoneCardItem[];
  readonly page: number;
  readonly total: number;
  readonly totalPages: number;
  readonly loading: boolean;
}

function mapCatalogArticleToMilestone(
  article: PublicArticleSummary,
  parent: TimelineTreeNode,
  index: number,
): EditorialMilestoneCardItem {
  const year = article.startYear ?? 0;
  const dateLabel =
    article.dateLabel?.trim() ||
    article.dateText?.trim() ||
    (article.startYear !== null && article.startYear !== undefined
      ? formatTreeYear(article.startYear)
      : 'Chưa rõ niên đại');
  const event: TimelineEvent = {
    id: article.id,
    dateLabel,
    year,
    era: parent.breadcrumb[0]?.title ?? parent.title,
    subEra: parent.title,
    category: article.category?.name ?? 'Tư liệu lịch sử',
    categoryCode: article.category?.slug ?? 'su-kien',
    categoryId: article.category?.id ?? null,
    title: article.title,
    slug: article.slug,
    summary: article.summary || 'Bấm đọc chi tiết để xem toàn bộ nội dung bài viết.',
    content: article.summary || 'Bấm đọc chi tiết để xem toàn bộ nội dung bài viết.',
    imageUrl: article.coverImageUrl || undefined,
    tags: (article.tags ?? []).map((t) => t.name),
    tagItems: article.tags ?? [],
    endYear: article.endYear ?? undefined,
  };
  const timeNode: TimeNode = {
    id: `catalog-node-${article.id}`,
    subEraId: parent.rawId,
    dateLabel,
    sortYear: year,
    events: [event],
  };
  return {
    id: `catalog:${article.id}`,
    timeNode,
    event,
    chronologicalIndex: index + 1,
    ribbonLabel:
      article.startYear !== null && article.startYear !== undefined
        ? formatTreeYear(article.startYear)
        : String(index + 1).padStart(2, '0'),
  };
}

function unwrapCatalogPayload(
  raw: { data?: PublicArticleCatalogResponse } | PublicArticleCatalogResponse,
): PublicArticleCatalogResponse {
  return raw && typeof raw === 'object' && 'data' in raw && raw.data
    ? raw.data
    : (raw as PublicArticleCatalogResponse);
}

function useStageCatalogArticles(
  stageKind: EditorialStageKind,
  activeParent: TimelineTreeNode | null,
  fallbackMilestones: readonly EditorialMilestoneCardItem[],
  enableFullCatalog: boolean,
) {
  const [catalogState, setCatalogState] = useState<CatalogStageState | null>(null);

  useEffect(() => {
    if (
      !enableFullCatalog ||
      stageKind !== EditorialStageKind.MILESTONE_CARDS ||
      !activeParent ||
      activeParent.topicIds.length === 0
    ) {
      return;
    }

    let cancelled = false;
    const qs = buildArticleCatalogSearchParams({
      topicIds: [...activeParent.topicIds],
      sort: CATALOG_SORT_YEAR_ASC,
      page: 1,
      limit: CATALOG_PAGE_SIZE,
    }).toString();

    void Promise.resolve().then(() => {
      if (!cancelled) {
        setCatalogState({
          parentId: activeParent.id,
          items: [],
          page: 0,
          total: activeParent.totalArticleCount,
          totalPages: 1,
          loading: true,
        });
      }
    });

    api
      .get<{ data?: PublicArticleCatalogResponse } | PublicArticleCatalogResponse>(
        `/public/articles/catalog?${qs}`,
      )
      .then((res) => {
        if (cancelled) return;
        const payload = unwrapCatalogPayload(res.data);
        const mapped = (payload?.items ?? []).map((art, i) =>
          mapCatalogArticleToMilestone(art, activeParent, i),
        );
        setCatalogState({
          parentId: activeParent.id,
          items: mapped,
          page: payload?.page ?? 1,
          total: payload?.total ?? mapped.length,
          totalPages: payload?.totalPages ?? 1,
          loading: false,
        });
      })
      .catch(() => {
        if (!cancelled) setCatalogState(null);
      });

    return () => {
      cancelled = true;
    };
  }, [enableFullCatalog, stageKind, activeParent]);

  const activeCatalog =
    enableFullCatalog &&
    stageKind === EditorialStageKind.MILESTONE_CARDS &&
    activeParent &&
    catalogState?.parentId === activeParent.id
      ? catalogState
      : null;

  const displayedMilestones = useMemo(
    () => (activeCatalog && activeCatalog.items.length > 0 ? activeCatalog.items : fallbackMilestones),
    [activeCatalog, fallbackMilestones],
  );

  const hasMoreCatalog = Boolean(
    activeCatalog && !activeCatalog.loading && activeCatalog.page < activeCatalog.totalPages,
  );

  const handleLoadMoreCatalog = useCallback(() => {
    if (!activeParent || !activeCatalog || activeCatalog.loading || !hasMoreCatalog) return;
    const nextPage = activeCatalog.page + 1;
    const qs = buildArticleCatalogSearchParams({
      topicIds: [...activeParent.topicIds],
      sort: CATALOG_SORT_YEAR_ASC,
      page: nextPage,
      limit: CATALOG_PAGE_SIZE,
    }).toString();

    setCatalogState((prev) => (prev ? { ...prev, loading: true } : prev));
    api
      .get<{ data?: PublicArticleCatalogResponse } | PublicArticleCatalogResponse>(
        `/public/articles/catalog?${qs}`,
      )
      .then((res) => {
        const payload = unwrapCatalogPayload(res.data);
        setCatalogState((prev) => {
          if (!prev || prev.parentId !== activeParent.id) return prev;
          const existingIds = new Set(prev.items.map((i) => i.id));
          const appended = (payload?.items ?? [])
            .map((art, i) => mapCatalogArticleToMilestone(art, activeParent, prev.items.length + i))
            .filter((item) => !existingIds.has(item.id));
          return {
            parentId: activeParent.id,
            items: [...prev.items, ...appended],
            page: payload?.page ?? nextPage,
            total: payload?.total ?? prev.total,
            totalPages: payload?.totalPages ?? prev.totalPages,
            loading: false,
          };
        });
      })
      .catch(() => {
        setCatalogState((prev) => (prev ? { ...prev, loading: false } : prev));
      });
  }, [activeParent, activeCatalog, hasMoreCatalog]);

  return { activeCatalog, displayedMilestones, hasMoreCatalog, handleLoadMoreCatalog };
}

export function TimelineTreeOverview({
  eras,
  hasContentFilter = false,
  focusedTocId = null,
  ctaLabel,
  onSelectTocId,
  onDetail,
  onJumpToVertical,
}: TimelineTreeOverviewProps) {
  const [rootScopeId, setRootScopeId] = useState<string>(
    TIMELINE_EDITORIAL_CONSTANTS.ROOT_SCOPE_ALL,
  );
  const [focusedNodeId, setFocusedNodeId] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const programmaticScrollUntilRef = useRef(0);

  const { trackRef, handleMouseDown, handleMouseMove, stopDragging } = useHorizontalDragTrack({
    dragMultiplier: 1.15,
  });

  const effectiveRootScopeId = useMemo(() => {
    if (rootScopeId === TIMELINE_EDITORIAL_CONSTANTS.ROOT_SCOPE_ALL) return rootScopeId;
    const exists = eras.some(
      (e) => `${TIMELINE_EDITORIAL_CONSTANTS.ERA_ID_PREFIX}${e.id}` === rootScopeId,
    );
    return exists ? rootScopeId : TIMELINE_EDITORIAL_CONSTANTS.ROOT_SCOPE_ALL;
  }, [eras, rootScopeId]);

  const forest = useMemo(
    () => buildTimelineTreeForest(eras, effectiveRootScopeId),
    [eras, effectiveRootScopeId],
  );
  const nodeIndex = useMemo(() => indexTimelineTreeNodes(forest), [forest]);

  const effectiveFocusedId =
    focusedNodeId && nodeIndex.has(focusedNodeId) ? focusedNodeId : null;

  const stage = useMemo(
    () => resolveEditorialStage(forest, nodeIndex, effectiveFocusedId),
    [forest, nodeIndex, effectiveFocusedId],
  );

  const { activeCatalog, displayedMilestones, hasMoreCatalog, handleLoadMoreCatalog } =
    useStageCatalogArticles(
      stage.kind,
      stage.activeParent,
      stage.milestoneCards,
      !hasContentFilter,
    );

  const ribbonPoints = useMemo<EditorialRibbonPoint[]>(() => {
    if (stage.kind === EditorialStageKind.MILESTONE_CARDS) {
      return displayedMilestones.map((item) => ({
        id: item.id,
        tickLabel: item.ribbonLabel,
        title: item.event.title,
        periodLabel: item.event.dateLabel,
      }));
    }
    return stage.branchCards.map((node) => ({
      id: node.id,
      tickLabel: String(node.chronologicalIndex).padStart(2, '0'),
      title: node.title,
      periodLabel: node.periodLabel,
    }));
  }, [stage, displayedMilestones]);

  const totalCards = ribbonPoints.length;
  const safeActiveIndex = Math.min(Math.max(0, activeIndex), Math.max(0, totalCards - 1));

  const scrollToCardIndex = useCallback(
    (idx: number) => {
      const clamped = Math.min(Math.max(0, idx), Math.max(0, totalCards - 1));
      setActiveIndex(clamped);
      const track = trackRef.current;
      if (!track) return;
      programmaticScrollUntilRef.current = Date.now() + PROGRAMMATIC_SCROLL_LOCK_MS;
      const cardEl = track.querySelector<HTMLElement>(`[data-editorial-index="${clamped}"]`);
      if (cardEl) {
        const targetLeft =
          cardEl.offsetLeft - Math.max(0, (track.clientWidth - cardEl.offsetWidth) / 2);
        track.scrollTo({ left: Math.max(0, targetLeft), behavior: 'smooth' });
      } else {
        track.scrollTo({ left: clamped * CARD_STRIDE_PX, behavior: 'smooth' });
      }
    },
    [totalCards, trackRef],
  );

  const handleTrackScroll = useCallback(() => {
    const track = trackRef.current;
    if (!track || totalCards <= 1) return;
    if (Date.now() < programmaticScrollUntilRef.current) return;

    if (track.scrollLeft <= EDGE_SCROLL_TOLERANCE_PX) {
      setActiveIndex((prev) => (prev === 0 ? prev : 0));
      return;
    }
    if (track.scrollLeft + track.clientWidth >= track.scrollWidth - EDGE_SCROLL_TOLERANCE_PX) {
      const lastIdx = totalCards - 1;
      setActiveIndex((prev) => (prev === lastIdx ? prev : lastIdx));
      return;
    }

    const viewportCenter = track.scrollLeft + track.clientWidth / 2;
    const cards = track.querySelectorAll<HTMLElement>('[data-editorial-index]');
    let closestIdx = 0;
    let minDistance = Number.POSITIVE_INFINITY;
    cards.forEach((el) => {
      const cardCenter = el.offsetLeft + el.offsetWidth / 2;
      const distance = Math.abs(cardCenter - viewportCenter);
      if (distance < minDistance) {
        minDistance = distance;
        closestIdx = Number(el.dataset.editorialIndex ?? 0);
      }
    });

    const clamped = Math.min(Math.max(0, closestIdx), totalCards - 1);
    setActiveIndex((prev) => (prev === clamped ? prev : clamped));
  }, [totalCards, trackRef]);

  const resetScrollAndFocus = useCallback(
    (nextFocusedId: string | null) => {
      setFocusedNodeId(nextFocusedId);
      setActiveIndex(0);
      programmaticScrollUntilRef.current = Date.now() + PROGRAMMATIC_SCROLL_LOCK_MS;
      trackRef.current?.scrollTo({ left: 0, behavior: 'smooth' });
    },
    [trackRef],
  );

  const handleOpenBranch = useCallback(
    (node: TimelineTreeNode) => {
      resetScrollAndFocus(node.id);
    },
    [resetScrollAndFocus],
  );

  const handleOpenMilestone = useCallback(
    (item: EditorialMilestoneCardItem) => {
      onDetail({ event: item.event, node: item.timeNode });
    },
    [onDetail],
  );

  const canGoUp = Boolean(effectiveFocusedId || focusedTocId);

  const handleNavigateCrumb = useCallback(
    (targetId: string | null) => {
      if (focusedTocId && onSelectTocId) {
        onSelectTocId(targetId);
        resetScrollAndFocus(null);
        return;
      }
      resetScrollAndFocus(targetId);
    },
    [focusedTocId, onSelectTocId, resetScrollAndFocus],
  );

  const handleGoUp = useCallback(() => {
    if (!canGoUp) return;
    const crumbs = stage.breadcrumb;
    if (crumbs.length <= 1) {
      handleNavigateCrumb(null);
      return;
    }
    const parentCrumb = crumbs[crumbs.length - 2];
    if (
      !focusedTocId &&
      effectiveRootScopeId !== TIMELINE_EDITORIAL_CONSTANTS.ROOT_SCOPE_ALL &&
      parentCrumb.id === effectiveRootScopeId
    ) {
      resetScrollAndFocus(null);
      return;
    }
    handleNavigateCrumb(parentCrumb.id);
  }, [canGoUp, focusedTocId, effectiveRootScopeId, stage.breadcrumb, handleNavigateCrumb, resetScrollAndFocus]);

  const activeJumpTargetId = useMemo(() => {
    if (stage.activeParent) return stage.activeParent.id;
    const currentCard = stage.branchCards[safeActiveIndex];
    return currentCard?.id ?? null;
  }, [stage.activeParent, stage.branchCards, safeActiveIndex]);

  const totalStageArticles = useMemo(() => {
    if (stage.kind === EditorialStageKind.MILESTONE_CARDS) {
      return activeCatalog?.total ?? stage.activeParent?.totalArticleCount ?? displayedMilestones.length;
    }
    return stage.branchCards.reduce((sum, item) => sum + item.totalArticleCount, 0);
  }, [stage, activeCatalog, displayedMilestones.length]);

  const contextLabel =
    stage.kind === EditorialStageKind.MILESTONE_CARDS && stage.activeParent
      ? `${stage.activeParent.title} · Đang hiển thị ${displayedMilestones.length}/${totalStageArticles.toLocaleString('vi-VN')} tư liệu`
      : stage.activeParent
        ? `${stage.activeParent.title} · ${stage.branchCards.length} giai đoạn · ${totalStageArticles.toLocaleString('vi-VN')} tư liệu`
        : `${stage.branchCards.length} giai đoạn · ${totalStageArticles.toLocaleString('vi-VN')} tư liệu lịch sử`;

  return (
    <section
      data-testid="timeline-tree-overview"
      className="relative overflow-hidden rounded-xl border border-[#DFD3BC] bg-[#F7EFE0] text-[#1E140D] shadow-[0_12px_36px_rgba(78,48,22,0.09)]"
    >
      {/* Thanh tiêu đề tạp chí & Chọn nhánh Topic gốc động */}
      <div
        role="region"
        aria-label="Điều hướng toàn cảnh biên niên sử"
        className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-b border-[#E1D4BB] bg-[#FAF4E8]/95 px-4 py-3 sm:px-6"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[#7A1F24]/25 bg-[#7A1F24] text-[#FFFDF8]">
            <Compass size={16} />
          </span>
          <div className="min-w-0">
            <p className="font-mono text-[10px] font-bold tracking-[0.18em] text-[#7A1F24] uppercase">
              Toàn cảnh biên niên sử
            </p>
            <nav
              aria-label="Đường dẫn khoan sâu thời kỳ"
              className="mt-0.5 flex flex-wrap items-center gap-1 text-xs font-semibold text-[#6E5A45]"
            >
              <button
                type="button"
                onClick={() => {
                  setRootScopeId(TIMELINE_EDITORIAL_CONSTANTS.ROOT_SCOPE_ALL);
                  handleNavigateCrumb(null);
                }}
                className={`cursor-pointer transition hover:text-[#7A1F24] ${
                  stage.breadcrumb.length === 0 ? 'font-bold text-[#1E140D]' : ''
                }`}
              >
                Tất cả giai đoạn
              </button>
              {stage.breadcrumb.map((crumb, idx) => {
                const isLast = idx === stage.breadcrumb.length - 1;
                return (
                  <React.Fragment key={crumb.id}>
                    <ChevronRight size={12} className="shrink-0 opacity-50" />
                    {isLast ? (
                      <span className="truncate font-bold text-[#7A1F24]">{crumb.title}</span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleNavigateCrumb(crumb.id)}
                        className="cursor-pointer truncate underline-offset-2 hover:text-[#1E140D] hover:underline"
                      >
                        {crumb.title}
                      </button>
                    )}
                  </React.Fragment>
                );
              })}
            </nav>
          </div>
        </div>

        {/* Hàng chọn Topic gốc kiểu menu tạp chí */}
        <div className="flex flex-wrap items-center gap-1.5">
          {canGoUp && (
            <button
              type="button"
              onClick={handleGoUp}
              className="mr-1 inline-flex cursor-pointer items-center gap-1 rounded-md border border-[#7A1F24]/30 bg-white px-2.5 py-1 text-xs font-bold text-[#7A1F24] transition hover:bg-[#FDF1F2]"
            >
              <ArrowLeft size={13} />
              <span>Quay lại</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setRootScopeId(TIMELINE_EDITORIAL_CONSTANTS.ROOT_SCOPE_ALL);
              handleNavigateCrumb(null);
            }}
            className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-bold transition ${
              !focusedTocId && effectiveRootScopeId === TIMELINE_EDITORIAL_CONSTANTS.ROOT_SCOPE_ALL
                ? 'bg-[#7A1F24] text-[#FFFDF8]'
                : 'text-[#5A4735] hover:bg-[#EFE5D1] hover:text-[#1E140D]'
            }`}
          >
            Tất cả
          </button>
          {eras.map((era) => {
            const key = `${TIMELINE_EDITORIAL_CONSTANTS.ERA_ID_PREFIX}${era.id}`;
            const isSelected =
              effectiveRootScopeId === key ||
              (Boolean(focusedTocId) && stage.breadcrumb[0]?.id === key);
            return (
              <button
                key={era.id}
                type="button"
                onClick={() => {
                  if (focusedTocId && onSelectTocId) {
                    onSelectTocId(key);
                    setRootScopeId(TIMELINE_EDITORIAL_CONSTANTS.ROOT_SCOPE_ALL);
                    resetScrollAndFocus(null);
                    return;
                  }
                  setRootScopeId(key);
                  resetScrollAndFocus(null);
                }}
                className={`max-w-[200px] cursor-pointer truncate rounded-md px-2.5 py-1 text-xs font-bold transition ${
                  isSelected
                    ? 'bg-[#7A1F24] text-[#FFFDF8]'
                    : 'text-[#5A4735] hover:bg-[#EFE5D1] hover:text-[#1E140D]'
                }`}
              >
                {era.title}
              </button>
            );
          })}
        </div>
      </div>

      {/* Sân khấu giấy ngà — trục nâu đỏ đồng bộ 1-1 trên đỉnh từng thẻ */}
      <div
        className="relative"
        style={{
          backgroundImage:
            'radial-gradient(ellipse at 50% 42%, rgba(255, 252, 245, 0.72) 0%, rgba(244, 234, 214, 0.92) 78%)',
        }}
      >
        <div
          ref={trackRef}
          onScroll={handleTrackScroll}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={stopDragging}
          onMouseLeave={stopDragging}
          className="relative z-10 flex cursor-grab snap-x snap-mandatory gap-5 overflow-x-auto px-5 pt-4 pb-5 select-none active:cursor-grabbing sm:px-10 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {stage.kind === EditorialStageKind.BRANCH_CARDS
            ? stage.branchCards.map((node, idx) => {
                const isCurrent = idx === safeActiveIndex;
                return (
                  <div
                    key={node.id}
                    data-editorial-index={idx}
                    className="relative shrink-0"
                  >
                    <EditorialCardTopMarker
                      label={`Giai đoạn ${String(node.chronologicalIndex).padStart(2, '0')}`}
                      isFirst={idx === 0}
                      isLast={idx === stage.branchCards.length - 1}
                      isCurrent={isCurrent}
                    />
                    <EditorialBranchCard
                      node={node}
                      isActive={isCurrent}
                      onOpenBranch={handleOpenBranch}
                      onFocusCard={() => setActiveIndex(idx)}
                    />
                  </div>
                );
              })
            : displayedMilestones.map((item, idx) => {
                const isCurrent = idx === safeActiveIndex;
                return (
                  <div
                    key={item.id}
                    data-editorial-index={idx}
                    className="relative shrink-0"
                  >
                    <EditorialCardTopMarker
                      label={item.event.dateLabel}
                      isFirst={idx === 0}
                      isLast={idx === displayedMilestones.length - 1 && !hasMoreCatalog}
                      isCurrent={isCurrent}
                    />
                    <EditorialMilestoneCard
                      item={item}
                      isActive={isCurrent}
                      onOpenDetail={handleOpenMilestone}
                      onFocusCard={() => setActiveIndex(idx)}
                    />
                  </div>
                );
              })}

          {/* Thẻ tải thêm toàn bộ tư liệu của giai đoạn (phân trang server) */}
          {stage.kind === EditorialStageKind.MILESTONE_CARDS &&
            (hasMoreCatalog || activeCatalog?.loading) && (
              <div className="relative flex shrink-0 flex-col justify-end pt-[50px]">
                <button
                  type="button"
                  disabled={Boolean(activeCatalog?.loading)}
                  onClick={handleLoadMoreCatalog}
                  className="flex h-[440px] w-[240px] cursor-pointer flex-col items-center justify-center gap-3 rounded-[10px] border-2 border-dashed border-[#C7B390] bg-[#FFFEFA]/80 p-6 text-center transition hover:border-[#7A1F24] hover:bg-[#FFFEFA] disabled:cursor-wait"
                >
                  {activeCatalog?.loading ? (
                    <>
                      <Loader2 size={28} className="animate-spin text-[#7A1F24]" />
                      <span className="font-[family-name:var(--font-heading)] text-sm font-bold text-[#4A3828]">
                        Đang nạp thêm tư liệu…
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-[#7A1F24]/30 bg-[#FDF1F2] text-[#7A1F24]">
                        <Plus size={22} />
                      </span>
                      <span className="font-[family-name:var(--font-heading)] text-base font-extrabold text-[#1E140D]">
                        Tải thêm tư liệu
                      </span>
                      <span className="text-xs leading-relaxed text-[#6B5844]">
                        Đang xem{' '}
                        <strong className="text-[#7A1F24]">
                          {displayedMilestones.length.toLocaleString('vi-VN')}
                        </strong>{' '}
                        / {totalStageArticles.toLocaleString('vi-VN')} bài trong giai đoạn này
                      </span>
                    </>
                  )}
                </button>
              </div>
            )}
        </div>

        {/* Dải trục thời gian màu nâu đỏ ở đáy */}
        <TimelineEditorialRibbon
          points={ribbonPoints}
          activeIndex={safeActiveIndex}
          contextLabel={contextLabel}
          canGoUp={canGoUp}
          ctaLabel={ctaLabel}
          onSelectIndex={scrollToCardIndex}
          onStep={(delta) => scrollToCardIndex(safeActiveIndex + delta)}
          onGoUp={handleGoUp}
          onJumpToVertical={
            activeJumpTargetId ? () => onJumpToVertical(activeJumpTargetId) : undefined
          }
        />
      </div>
    </section>
  );
}
