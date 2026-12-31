'use client';

import { AnimatePresence, motion, useInView } from 'framer-motion';
import { ArrowUpRight, ChevronDown, HelpCircle, Landmark, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { EcosystemBridgeFacade } from '@/services/navigation/ecosystem-bridge.facade';
import { PERIOD_ARCHIVE_HASH } from '@/features/period-detail/utils/period-detail-format.util';
import { HorizontalTimelineRuler } from './HorizontalTimelineRuler';
import {
  collapseBreadcrumbSegments,
  type BreadcrumbSegment,
} from './timeline-breadcrumb.util';
import { Badge, Heading } from './TimelineChrome';
import { TimelineNodeItem, type TimelineDetailPayload } from './TimelineNodes';
import { type SubEra } from './sk-adapter';

// === EraSection.tsx ===
export function EraSection({
  title,
  slug,
  period,
  index,
  overview,
  defaultOpen = true,
  children,
}: {
  title: string;
  /** Có slug thì hiện liên kết sang trang chi tiết thời kỳ. */
  slug?: string;
  period: string;
  index: number;
  overview: string;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="sk-era-section" id={`era-${slug || index}`}>
      <div className="sk-era-banner">
        <button type="button" className="sk-era-banner-main" onClick={() => setOpen(!open)} aria-expanded={open}>
          <span className="sk-era-banner-icon"><Landmark size={22} /></span>
          <span className="sk-era-banner-text">
            <small>Thời kỳ {String(index + 1).padStart(2, "0")}{period ? <> <i /> {period}</> : null}</small>
            <Heading>{title}</Heading>
            {overview && <p>{overview}</p>}
          </span>
        </button>
        <div className="sk-era-banner-actions">
          {slug && (
            <Link href={`/giai-doan/${slug}`} className="sk-era-banner-link" title="Khám phá chi tiết thời kỳ">
              <span>Xem thời kỳ</span><ArrowUpRight size={14} />
            </Link>
          )}
          <button type="button" className="sk-era-toggle-btn" onClick={() => setOpen(!open)} aria-label={open ? "Thu gọn thời kỳ" : "Mở rộng thời kỳ"}>
            <ChevronDown className={open ? "" : "sk-rotate"} size={20} />
          </button>
        </div>
      </div>
      <AnimatePresence>
        {open && <motion.div className="sk-era-inner" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>{children}</motion.div>}
      </AnimatePresence>
    </section>
  );
}

// === SubEraSection.tsx ===
const INITIAL_NODES_PER_SUB_ERA = 5;
const STEP_NODES_PER_SUB_ERA = 5;
const LAZY_MOUNT_MARGIN = '600px 0px 600px 0px';
const LAZY_PLACEHOLDER_HEIGHT_PX = 160;

const INITIAL_SUB_ERAS_PER_ERA = 3;
const STEP_SUB_ERAS_PER_ERA = 4;

export function LazySubEraList({
  subEras,
  resetKey,
  renderSubEra,
}: {
  subEras: SubEra[];
  resetKey: string;
  renderSubEra: (subEra: SubEra) => ReactNode;
}) {
  const [limitState, setLimitState] = useState({
    key: resetKey,
    limit: INITIAL_SUB_ERAS_PER_ERA,
  });
  const limit = limitState.key === resetKey ? limitState.limit : INITIAL_SUB_ERAS_PER_ERA;
  const total = subEras.length;
  const visibleSubs = subEras.slice(0, limit);
  const hasMore = total > limit;

  return (
    <>
      {visibleSubs.map((s) => renderSubEra(s))}
      {total > INITIAL_SUB_ERAS_PER_ERA && (
        <div className="sk-load-more pt-5 pb-3 flex flex-wrap items-center justify-center gap-2">
          {hasMore ? (
            <>
              <button
                type="button"
                className="sk-button !rounded-full !px-5 !py-2.5 text-xs font-bold text-[#7A1F24] border border-[#D4AE67] bg-[#FAF5E6] hover:bg-[#F5EEDC] cursor-pointer"
                onClick={() =>
                  setLimitState({
                    key: resetKey,
                    limit: Math.min(limit + STEP_SUB_ERAS_PER_ERA, total),
                  })
                }
              >
                + Xem thêm {Math.min(STEP_SUB_ERAS_PER_ERA, total - limit)} giai đoạn tiếp theo (còn {total - limit})
              </button>
              {total - limit > STEP_SUB_ERAS_PER_ERA && (
                <button
                  type="button"
                  className="sk-button !rounded-full !px-4 !py-2.5 text-xs font-bold text-stone-700 border border-stone-300 bg-white hover:bg-stone-50 cursor-pointer"
                  onClick={() => setLimitState({ key: resetKey, limit: total })}
                >
                  Xem tất cả {total} giai đoạn
                </button>
              )}
            </>
          ) : (
            <button
              type="button"
              className="sk-button !rounded-full !px-4 !py-2 text-xs font-bold text-stone-600 border border-stone-300 bg-white hover:bg-stone-50 cursor-pointer"
              onClick={() => setLimitState({ key: resetKey, limit: INITIAL_SUB_ERAS_PER_ERA })}
            >
              Thu gọn còn {INITIAL_SUB_ERAS_PER_ERA} giai đoạn đầu
            </button>
          )}
        </div>
      )}
    </>
  );
}

function TopicTimelineTabBar({
  panelId,
  timelines,
  activeId,
  onSelect,
  activeSub,
}: {
  panelId: string;
  timelines: SubEra[];
  activeId: string;
  onSelect: (id: string) => void;
  activeSub: SubEra;
}) {
  const hasSummary = Boolean(activeSub.summary);
  return (
    <div className="sk-topic-tabbar relative z-[5] mt-3.5 mb-3 px-1">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div
          role="tablist"
          aria-label="Các dòng thời gian cùng chủ đề"
          className="flex flex-wrap items-center gap-1.5"
        >
          {timelines.map((item) => {
            const isSelected = item.id === activeId;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                id={`timeline-tab-${item.id}`}
                aria-selected={isSelected}
                aria-controls={panelId}
                onClick={() => onSelect(item.id)}
                className={`sk-topic-tab inline-flex cursor-pointer items-center rounded-full border px-3.5 py-1.5 text-xs font-bold sm:text-[13px] ${
                  isSelected ? 'sk-is-active' : ''
                }`}
              >
                <span>{item.title}</span>
              </button>
            );
          })}
        </div>

        {activeSub.slug && (
          <Link
            href={`/giai-doan/${activeSub.slug}`}
            className="sk-topic-tab-link inline-flex shrink-0 items-center gap-1 text-xs font-semibold hover:underline"
          >
            <span>Xem chi tiết</span>
            <ArrowUpRight size={13} />
          </Link>
        )}
      </div>

      {hasSummary && (
        <p className="sk-topic-tab-summary m-0 mt-1.5 line-clamp-1 text-xs">
          {activeSub.summary}
        </p>
      )}
    </div>
  );
}

function SubEraBreadcrumbNav({
  ancestors,
  onFocusToc,
}: {
  ancestors: readonly BreadcrumbSegment[];
  onFocusToc?: (tocId: string) => void;
}) {
  const collapsedAncestors = useMemo(
    () => collapseBreadcrumbSegments(ancestors),
    [ancestors],
  );
  const first = collapsedAncestors.visible[0];
  return (
    <nav
      aria-label="Phân cấp giai đoạn"
      className="mb-1 flex flex-wrap items-center gap-1 text-[11px] font-medium text-[#7A5B44]"
    >
      {first && (
        <button
          type="button"
          onClick={() => onFocusToc?.(first.tocId)}
          className="cursor-pointer hover:text-[#7A1F24] hover:underline"
        >
          {first.title}
        </button>
      )}
      {collapsedAncestors.collapsed.length > 0 && (
        <>
          <span aria-hidden="true" className="text-[#B89F7A]">›</span>
          <span
            title={collapsedAncestors.fullPathLabel}
            aria-label={collapsedAncestors.fullPathLabel}
            className="rounded px-0.5 text-[#8C7056]"
          >
            …
          </span>
        </>
      )}
      {collapsedAncestors.visible.slice(1).map((seg) => (
        <span key={seg.id} className="inline-flex items-center gap-1">
          <span aria-hidden="true" className="text-[#B89F7A]">›</span>
          <button
            type="button"
            onClick={() => onFocusToc?.(seg.tocId)}
            className="cursor-pointer hover:text-[#7A1F24] hover:underline"
          >
            {seg.title}
          </button>
        </span>
      ))}
    </nav>
  );
}

function SubEraHeading({
  activeSub,
  headingTitle,
  totalStageItems,
  totalNodes,
  ancestors,
  onFocusToc,
}: {
  activeSub: SubEra;
  headingTitle: string;
  totalStageItems: number;
  totalNodes: number;
  ancestors?: readonly BreadcrumbSegment[];
  onFocusToc?: (tocId: string) => void;
}) {
  const hasAncestors = Boolean(ancestors && ancestors.length > 0);
  const countLabel =
    totalStageItems > totalNodes
      ? `${totalStageItems.toLocaleString('vi-VN')} tư liệu`
      : `${totalNodes} dấu mốc`;
  return (
    <div className="sk-sub-heading">
      <div>
        {hasAncestors && ancestors && (
          <SubEraBreadcrumbNav ancestors={ancestors} onFocusToc={onFocusToc} />
        )}
        <span className={`sk-sub-marker ${hasAncestors ? 'sk-sub-marker-nested' : ''}`} />
        <Link
          href={`/giai-doan/${activeSub.slug}`}
          className="sk-sub-link"
          title="Xem chi tiết giai đoạn"
        >
          <Heading level={3}>{headingTitle}</Heading>
          <ArrowUpRight size={14} />
        </Link>
        {activeSub.periodLabel && <Badge>{activeSub.periodLabel}</Badge>}
        <span className="sk-sub-count">{countLabel}</span>
      </div>
    </div>
  );
}

export function SubEraSection({
  subEra: s,
  compact,
  onDetail,
  onSave,
  saved,
  onActive,
  hideSubHeading = false,
  ancestors,
  onFocusToc,
  onLoadMoreNodes,
  loadingMore = false,
  loadMoreError = null,
}: {
  subEra: SubEra;
  compact: boolean;
  onDetail: (d: TimelineDetailPayload) => void;
  onSave: (id: string) => void;
  saved: string[];
  onActive: (id: string) => void;
  hideSubHeading?: boolean;
  ancestors?: readonly BreadcrumbSegment[];
  onFocusToc?: (tocId: string) => void;
  onLoadMoreNodes?: (sub: SubEra) => void;
  loadingMore?: boolean;
  loadMoreError?: string | null;
}) {
  const sectionRef = useRef<HTMLElement>(null);
  const nearViewport = useInView(sectionRef, { once: true, margin: LAZY_MOUNT_MARGIN });
  const alternateList =
    s.alternateTimelines && s.alternateTimelines.length > 1 ? s.alternateTimelines : null;
  const [selectedTabId, setSelectedTabId] = useState<string>(s.id);
  const activeSub =
    alternateList?.find((item) => item.id === selectedTabId) ?? alternateList?.[0] ?? s;

  const [limitState, setLimitState] = useState({
    tabId: activeSub.id,
    limit: INITIAL_NODES_PER_SUB_ERA,
  });
  const visibleLimit =
    limitState.tabId === activeSub.id ? limitState.limit : INITIAL_NODES_PER_SUB_ERA;

  const totalNodes = activeSub.timeNodes.length;
  const totalStageItems = Math.max(activeSub.totalItemCount ?? 0, totalNodes);
  const hasMoreLocal = totalNodes > visibleLimit;
  const hasMoreServer = Boolean(onLoadMoreNodes) && totalStageItems > totalNodes;
  const hasMore = hasMoreLocal || hasMoreServer;
  const remainingCount = hasMoreLocal ? totalNodes - visibleLimit : totalStageItems - totalNodes;
  const isExpanded = visibleLimit > INITIAL_NODES_PER_SUB_ERA;
  const visibleNodes = activeSub.timeNodes.slice(0, visibleLimit);
  const showStagePortalBtn =
    Boolean(activeSub.slug) &&
    (totalStageItems > INITIAL_NODES_PER_SUB_ERA || totalStageItems > totalNodes);
  const panelId = `timeline-tabpanel-${s.id}`;
  const handleLoadMoreClick = () => {
    if (hasMoreLocal) {
      setLimitState({ tabId: activeSub.id, limit: Math.min(visibleLimit + STEP_NODES_PER_SUB_ERA, totalNodes) });
      return;
    }
    if (hasMoreServer && onLoadMoreNodes) {
      setLimitState({ tabId: activeSub.id, limit: visibleLimit + STEP_NODES_PER_SUB_ERA });
      onLoadMoreNodes(activeSub);
    }
  };

  const headingTitle = alternateList
    ? activeSub.topicName?.trim() || activeSub.title
    : activeSub.title;

  return (
    <motion.section
      ref={sectionRef}
      id={s.id}
      className={`sk-sub-era sk-theme-${activeSub.themeColor}`}
      onViewportEnter={() => onActive(s.id)}
      viewport={{ amount: 0.2 }}
    >
      {!hideSubHeading && (
        <SubEraHeading
          activeSub={activeSub}
          headingTitle={headingTitle}
          totalStageItems={totalStageItems}
          totalNodes={totalNodes}
          ancestors={ancestors}
          onFocusToc={onFocusToc}
        />
      )}

      {alternateList && (
        <TopicTimelineTabBar
          panelId={panelId}
          timelines={alternateList}
          activeId={activeSub.id}
          onSelect={setSelectedTabId}
          activeSub={activeSub}
        />
      )}

      <div
        role={alternateList ? 'tabpanel' : undefined}
        id={alternateList ? panelId : undefined}
        aria-labelledby={alternateList ? `timeline-tab-${activeSub.id}` : undefined}
      >
        <div className="sk-nodes">
          <div className="sk-spine" />
          {nearViewport ? (
            visibleNodes.map((node, index) => {
              const right = index % 2 === 1;
              return (
                <TimelineNodeItem
                  key={node.id}
                  node={node}
                  right={right}
                  compact={compact}
                  onDetail={onDetail}
                  onSave={onSave}
                  saved={saved}
                />
              );
            })
          ) : (
            <div aria-hidden="true" style={{ minHeight: LAZY_PLACEHOLDER_HEIGHT_PX }} />
          )}
        </div>

        {nearViewport &&
          (totalNodes > INITIAL_NODES_PER_SUB_ERA ||
            hasMoreServer ||
            showStagePortalBtn ||
            Boolean(activeSub.topicId)) && (
            <div className="sk-load-more pt-4 pb-2 flex flex-wrap items-center justify-center gap-2">
              {hasMore && (
                <button
                  type="button"
                  disabled={loadingMore}
                  className="sk-button !inline-flex !items-center !gap-1.5 !rounded-full !px-4 !py-2 text-xs font-bold text-[#7A1F24] border border-[#D4AE67] bg-[#FAF5E6] hover:bg-[#F5EEDC] cursor-pointer disabled:opacity-60"
                  onClick={handleLoadMoreClick}
                >
                  {loadingMore && <Loader2 size={13} className="animate-spin" />}
                  <span>
                    {loadingMore
                      ? 'Đang tải thêm mốc...'
                      : `+ Xem thêm ${Math.min(STEP_NODES_PER_SUB_ERA, Math.max(1, remainingCount))} mốc tiếp theo`}
                  </span>
                </button>
              )}
              {loadMoreError && (
                <p role="alert" className="w-full text-center text-xs font-medium text-[#7A1F24]">
                  {loadMoreError}
                </p>
              )}
              {!hasMore && isExpanded && (
                <button
                  type="button"
                  className="sk-button !rounded-full !px-4 !py-2 text-xs font-bold text-stone-600 border border-stone-300 bg-white hover:bg-stone-50 cursor-pointer"
                  onClick={() =>
                    setLimitState({ tabId: activeSub.id, limit: INITIAL_NODES_PER_SUB_ERA })
                  }
                >
                  Thu gọn mốc giai đoạn
                </button>
              )}
              {showStagePortalBtn && (
                <Link
                  href={`/giai-doan/${activeSub.slug}${PERIOD_ARCHIVE_HASH}`}
                  className="sk-button !inline-flex !items-center !gap-1.5 !rounded-full !px-4 !py-2 text-xs font-bold text-[#2D1A10] border border-[#E2D5B8] bg-white hover:border-[#7A1F24] hover:text-[#7A1F24] transition"
                >
                  <span>
                    Khám phá kho {totalStageItems.toLocaleString('vi-VN')} tư liệu giai đoạn này
                  </span>
                  <ArrowUpRight size={14} />
                </Link>
              )}
              {activeSub.topicId && (
                <Link
                  href={EcosystemBridgeFacade.practiceByTopic(activeSub.topicId, '/dong-thoi-gian')}
                  className="sk-button !inline-flex !items-center !gap-1.5 !rounded-full !px-4 !py-2 text-xs font-bold text-[#7A1F24] border border-[#E2D5B8] bg-[#FAF6EA] hover:border-[#7A1F24] hover:bg-[#F3E9D2] transition"
                >
                  <HelpCircle size={13} />
                  <span>Luyện đề giai đoạn này</span>
                </Link>
              )}
            </div>
          )}
      </div>
    </motion.section>
  );
}

// === HorizontalExplorer.tsx (Bảo toàn tương thích ngược qua Facade) ===
export { HorizontalTimelineRuler as HorizontalExplorer };


