'use client';

import { AnimatePresence, motion, useInView } from 'framer-motion';
import { ArrowUpRight, ChevronDown, HelpCircle, Landmark } from 'lucide-react';
import Link from 'next/link';
import { useRef, useState, type ReactNode } from 'react';
import { EcosystemBridgeFacade } from '@/services/navigation/ecosystem-bridge.facade';
import { PERIOD_ARCHIVE_HASH } from '@/features/period-detail/utils/period-detail-format.util';
import { HorizontalTimelineRuler } from './HorizontalTimelineRuler';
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
        <button
          type="button"
          className="sk-era-banner-main"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
        >
          <span className="sk-era-banner-icon">
            <Landmark size={22} />
          </span>
          <span className="sk-era-banner-text">
            <small>
              Thời kỳ {String(index + 1).padStart(2, "0")}
              {period ? (
                <>
                  {" "}
                  <i /> {period}
                </>
              ) : null}
            </small>
            <Heading>{title}</Heading>
            {overview && <p>{overview}</p>}
          </span>
        </button>

        <div className="sk-era-banner-actions">
          {slug && (
            <Link href={`/giai-doan/${slug}`} className="sk-era-banner-link" title="Khám phá chi tiết thời kỳ">
              <span>Xem thời kỳ</span>
              <ArrowUpRight size={14} />
            </Link>
          )}
          <button
            type="button"
            className="sk-era-toggle-btn"
            onClick={() => setOpen(!open)}
            aria-label={open ? "Thu gọn thời kỳ" : "Mở rộng thời kỳ"}
          >
            <ChevronDown className={open ? "" : "sk-rotate"} size={20} />
          </button>
        </div>
      </div>
      <AnimatePresence>
        {open && (
          <motion.div
            className="sk-era-inner"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            {children}
          </motion.div>
        )}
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

function countSubEraEvents(sub: SubEra): number {
  return sub.timeNodes.reduce((sum, node) => sum + node.events.length, 0);
}

function TopicTimelineTabBar({
  panelId,
  timelines,
  activeId,
  onSelect,
  activeSub,
  showPeriodBadge,
}: {
  panelId: string;
  timelines: SubEra[];
  activeId: string;
  onSelect: (id: string) => void;
  activeSub: SubEra;
  showPeriodBadge: boolean;
}) {
  const showMetaRow = Boolean((showPeriodBadge && activeSub.periodLabel) || activeSub.summary);
  return (
    <div className="mb-4 rounded-2xl border border-[#E2D5B8] bg-[#FFFCF5]/95 p-3 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div
          role="tablist"
          aria-label="Các dòng thời gian cùng chủ đề"
          className="flex flex-wrap items-center gap-1.5"
        >
          {timelines.map((item) => {
            const isSelected = item.id === activeId;
            const eventCount = countSubEraEvents(item);
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                id={`timeline-tab-${item.id}`}
                aria-selected={isSelected}
                aria-controls={panelId}
                onClick={() => onSelect(item.id)}
                className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-bold transition sm:text-[13px] ${
                  isSelected
                    ? 'border-[#7A1F24] bg-[#7A1F24] text-[#FFFDF8] shadow-xs'
                    : 'border-[#E2D5B8] bg-white text-[#4A3828] hover:border-[#D4AE67] hover:bg-[#FAF5E6] hover:text-[#7A1F24]'
                }`}
              >
                <span>{item.title}</span>
                <span
                  className={`inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-bold ${
                    isSelected
                      ? 'bg-white/20 text-[#FFFDF8]'
                      : 'bg-[#F5EEDC] text-[#6E5D4C]'
                  }`}
                >
                  {eventCount.toLocaleString('vi-VN')}
                </span>
              </button>
            );
          })}
        </div>

        {activeSub.slug && (
          <Link
            href={`/giai-doan/${activeSub.slug}`}
            className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#D4AE67] bg-[#FAF5E6] px-3 py-1.5 text-xs font-bold text-[#7A1F24] transition hover:bg-[#F3E9D2]"
          >
            <span>Xem chi tiết</span>
            <ArrowUpRight size={13} />
          </Link>
        )}
      </div>

      {showMetaRow && (
        <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-[#EDE3CC] pt-2 text-xs text-[#5C4433]">
          {showPeriodBadge && activeSub.periodLabel && <Badge>{activeSub.periodLabel}</Badge>}
          {activeSub.summary && (
            <p className="m-0 leading-relaxed text-[#5C4433]">{activeSub.summary}</p>
          )}
        </div>
      )}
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
}: {
  subEra: SubEra;
  compact: boolean;
  onDetail: (d: TimelineDetailPayload) => void;
  onSave: (id: string) => void;
  saved: string[];
  onActive: (id: string) => void;
  hideSubHeading?: boolean;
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
  const hasMore = totalNodes > visibleLimit;
  const isExpanded = visibleLimit > INITIAL_NODES_PER_SUB_ERA;
  const visibleNodes = activeSub.timeNodes.slice(0, visibleLimit);
  const placeholderHeight = LAZY_PLACEHOLDER_HEIGHT_PX;
  const showStagePortalBtn =
    Boolean(activeSub.slug) &&
    (totalStageItems > INITIAL_NODES_PER_SUB_ERA || totalStageItems > totalNodes);
  const panelId = `timeline-tabpanel-${s.id}`;

  return (
    <motion.section
      ref={sectionRef}
      id={s.id}
      className={`sk-sub-era sk-theme-${activeSub.themeColor}`}
      onViewportEnter={() => onActive(s.id)}
      viewport={{ amount: 0.2 }}
    >
      {!hideSubHeading && (
        <div className="sk-sub-heading">
          <div>
            <span className="sk-sub-marker" />
            <Link
              href={`/giai-doan/${activeSub.slug}`}
              className="sk-sub-link"
              title="Xem chi tiết giai đoạn"
            >
              <Heading level={3}>{activeSub.title}</Heading>
              <ArrowUpRight size={14} />
            </Link>
            {activeSub.periodLabel && <Badge>{activeSub.periodLabel}</Badge>}
            <span className="sk-sub-count">
              {totalStageItems > totalNodes
                ? `${totalStageItems.toLocaleString('vi-VN')} tư liệu`
                : `${totalNodes} dấu mốc`}
            </span>
          </div>
        </div>
      )}

      {alternateList && (
        <TopicTimelineTabBar
          panelId={panelId}
          timelines={alternateList}
          activeId={activeSub.id}
          onSelect={setSelectedTabId}
          activeSub={activeSub}
          showPeriodBadge={hideSubHeading}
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
            <div aria-hidden="true" style={{ minHeight: placeholderHeight }} />
          )}
        </div>

        {nearViewport &&
          (totalNodes > INITIAL_NODES_PER_SUB_ERA ||
            showStagePortalBtn ||
            Boolean(activeSub.topicId)) && (
            <div className="sk-load-more pt-4 pb-2 flex flex-wrap items-center justify-center gap-2">
              {hasMore && (
                <button
                  type="button"
                  className="sk-button !rounded-full !px-4 !py-2 text-xs font-bold text-[#7A1F24] border border-[#D4AE67] bg-[#FAF5E6] hover:bg-[#F5EEDC] cursor-pointer"
                  onClick={() =>
                    setLimitState({
                      tabId: activeSub.id,
                      limit: Math.min(visibleLimit + STEP_NODES_PER_SUB_ERA, totalNodes),
                    })
                  }
                >
                  + Xem thêm {Math.min(STEP_NODES_PER_SUB_ERA, totalNodes - visibleLimit)} mốc tiếp
                  theo
                </button>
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


