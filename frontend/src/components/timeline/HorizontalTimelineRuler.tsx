'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Compass, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Badge, Button, Heading, shortTitle } from './TimelineChrome';
import { NodeContent } from './TimelineNodes';
import { formatTimelinePeriod } from './timeline-date-formatter';
import { formatHorizontalSubLabel } from './timeline-breadcrumb.util';
import { useHorizontalDragTrack } from './useHorizontalDragTrack';
import { RemoteImage } from '@/components/common/CommonUi';
import { KeyboardKey } from '@/constants/enums';
import { SK_SELECTED_CLASS, type Era, type SubEra, type TimeNode } from './sk-adapter';
import type { TimelineDetailPayload } from './TimelineNodes';

const RULER_PIN_WIDTH_PX = 220;
const RULER_PIN_GAP_PX = 22;
const RULER_ITEM_STRIDE_PX = RULER_PIN_WIDTH_PX + RULER_PIN_GAP_PX;
const RULER_VIRTUAL_THRESHOLD = 40;
const RULER_OVERSCAN_COUNT = 8;
const RULER_VIEWPORT_COUNT = 10;

function computeRulerWindow(totalCount: number, scrollLeft: number) {
  if (totalCount <= RULER_VIRTUAL_THRESHOLD) {
    return { start: 0, end: totalCount, padLeft: 0, padRight: 0 };
  }
  const anchorIndex = Math.max(0, Math.floor(scrollLeft / RULER_ITEM_STRIDE_PX));
  const start = Math.max(0, anchorIndex - RULER_OVERSCAN_COUNT);
  const end = Math.min(totalCount, anchorIndex + RULER_VIEWPORT_COUNT + RULER_OVERSCAN_COUNT);
  return {
    start,
    end,
    padLeft: start * RULER_ITEM_STRIDE_PX,
    padRight: Math.max(0, (totalCount - end) * RULER_ITEM_STRIDE_PX),
  };
}

interface HorizontalTimelineRulerProps {
  visibleNodes: TimeNode[];
  selectedNode: TimeNode | undefined;
  onSelectNode: (id: string) => void;
  subs: SubEra[];
  eras?: readonly Era[];
  onDetail: (d: TimelineDetailPayload) => void;
  onSave: (id: string) => void;
  saved: string[];
}

export function HorizontalTimelineRuler({
  visibleNodes,
  selectedNode,
  onSelectNode,
  subs,
  eras,
  onDetail,
  onSave,
  saved,
}: HorizontalTimelineRulerProps) {
  const { trackRef, isDragging, handleMouseDown, handleMouseMove, stopDragging } =
    useHorizontalDragTrack({ dragMultiplier: 1.5, preventDefaultOnMove: true });
  const [scrollLeft, setScrollLeft] = useState(0);

  // Gom các mốc theo giai đoạn để tạo nhịp phân chia thời gian
  const groups = useMemo(() => {
    const visible = new Set(visibleNodes.map((n) => n.id));
    return subs
      .map((s) => ({ sub: s, nodes: s.timeNodes.filter((n) => visible.has(n.id)) }))
      .filter((g) => g.nodes.length > 0);
  }, [subs, visibleNodes]);

  const ordered = useMemo(() => groups.flatMap((g) => g.nodes), [groups]);
  const rawIndex = selectedNode ? ordered.findIndex((n) => n.id === selectedNode.id) : -1;
  const index = ordered.length === 0 ? -1 : rawIndex >= 0 ? rawIndex : 0;
  const activeNode = index >= 0 ? ordered[index] : undefined;
  const selectedSub = groups.find((g) => g.nodes.some((n) => n.id === activeNode?.id))?.sub;
  const selectedEra = selectedSub
    ? eras?.find((era) => era.id === selectedSub.eraId)
    : undefined;
  const selectedLabels = selectedSub
    ? formatHorizontalSubLabel(selectedSub, selectedEra)
    : null;
  const progressPercent = ordered.length > 0 ? ((index + 1) / ordered.length) * 100 : 0;
  const rulerWindow = useMemo(
    () => computeRulerWindow(ordered.length, scrollLeft),
    [ordered.length, scrollLeft],
  );
  const renderedNodes = useMemo(
    () => ordered.slice(rulerWindow.start, rulerWindow.end),
    [ordered, rulerWindow.end, rulerWindow.start],
  );

  const step = useCallback(
    (delta: number) => {
      const nextIndex = Math.min(ordered.length - 1, Math.max(0, index + delta));
      const next = ordered[nextIndex];
      if (!next) return;
      if (ordered.length > RULER_VIRTUAL_THRESHOLD) {
        const clientWidth = trackRef.current?.clientWidth ?? 0;
        setScrollLeft(
          Math.max(0, nextIndex * RULER_ITEM_STRIDE_PX - Math.max(0, clientWidth - RULER_PIN_WIDTH_PX) / 2),
        );
      }
      onSelectNode(next.id);
    },
    [index, ordered, onSelectNode, trackRef],
  );

  // Tự động căn giữa mốc đang chọn trên thước đo (hỗ trợ cả chế độ cửa sổ ảo hóa > 40 mốc)
  useEffect(() => {
    if (!activeNode || isDragging || index < 0) return;
    const track = trackRef.current;
    if (!track) return;
    if (ordered.length > RULER_VIRTUAL_THRESHOLD) {
      const targetLeft = Math.max(
        0,
        index * RULER_ITEM_STRIDE_PX - Math.max(0, track.clientWidth - RULER_PIN_WIDTH_PX) / 2,
      );
      if (Math.abs(scrollLeft - targetLeft) > RULER_ITEM_STRIDE_PX * 2) {
        queueMicrotask(() => setScrollLeft(targetLeft));
      }
      if (typeof track.scrollTo === 'function') {
        track.scrollTo({ left: targetLeft, behavior: 'smooth' });
      } else {
        track.scrollLeft = targetLeft;
      }
      return;
    }
    const target = track.querySelector<HTMLElement>(`[data-node-id="${activeNode.id}"]`);
    if (typeof target?.scrollIntoView === 'function') {
      target.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [activeNode, index, isDragging, ordered.length, scrollLeft, trackRef]);

  return (
    <section className="sk-museum-ruler-container" aria-label="Thước đo dòng thời gian lịch sử">
      {/* 1. Header Toolbar: Tiêu đề, số mốc và nút điều hướng Trước/Sau */}
      <div className="sk-ruler-header relative overflow-hidden">
        <div className="sk-ruler-header-info">
          <span className="sk-ruler-compass-icon" aria-hidden="true">
            <Compass size={18} />
          </span>
          <div className="sk-ruler-header-titles">
            <span className="sk-ruler-sub-badge">
              {selectedLabels ? selectedLabels.pathLabel : 'Dòng chảy lịch sử'}
            </span>
            <span className="sk-ruler-node-counter">
              {ordered.length > 0 ? `Mốc ${index + 1} / ${ordered.length}` : '0 mốc'}
            </span>
          </div>
        </div>

        <div className="sk-ruler-header-actions">
          <Button
            className="sk-ruler-nav-btn"
            aria-label="Mốc trước trên thước"
            disabled={index <= 0}
            onClick={() => step(-1)}
          >
            <ChevronLeft size={18} />
            <span>Trước</span>
          </Button>
          <Button
            className="sk-ruler-nav-btn"
            aria-label="Mốc tiếp theo trên thước"
            disabled={index < 0 || index >= ordered.length - 1}
            onClick={() => step(1)}
          >
            <span>Sau</span>
            <ChevronRight size={18} />
          </Button>
        </div>

        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-[2px] bg-[#E8DEC5]/70"
        >
          <div
            data-testid="ruler-progress-bar"
            className="h-full bg-[#7A1F24] transition-[width] duration-200"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {/* 2. Museum Digital Ruler: Thước đo với các thẻ mốc có ảnh lazy-loading, xếp thẳng 1 hàng ngang duy nhất */}
      <div
        className={`sk-museum-ruler-track ${isDragging ? 'sk-is-dragging' : ''}`}
        ref={trackRef}
        role="listbox"
        aria-label="Thước đo các mốc lịch sử"
        tabIndex={0}
        onScroll={(e) => setScrollLeft(e.currentTarget.scrollLeft)}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={stopDragging}
        onMouseLeave={stopDragging}
        onKeyDown={(e) => {
          if (e.key === KeyboardKey.ARROW_RIGHT) {
            e.preventDefault();
            step(1);
          } else if (e.key === KeyboardKey.ARROW_LEFT) {
            e.preventDefault();
            step(-1);
          }
        }}
      >
        <div className="sk-ruler-content">
          {/* Dải các thẻ mốc nằm ngay ngắn trên 1 hàng ngang (ảo hóa cửa sổ khi > 40 mốc) */}
          <div
            className="sk-ruler-markers-strip"
            style={
              rulerWindow.padLeft > 0 || rulerWindow.padRight > 0
                ? { paddingLeft: rulerWindow.padLeft, paddingRight: rulerWindow.padRight }
                : undefined
            }
          >
            {renderedNodes.map((node) => {
              const isSelected = activeNode?.id === node.id;
              const firstEvent = node.events[0];
              const eventCount = node.events.length;
              const attachedCount = firstEvent?.relatedArticles?.length ?? 0;
              const formattedDate = formatTimelinePeriod(node.dateLabel);

              return (
                <button
                  type="button"
                  key={node.id}
                  role="option"
                  aria-selected={isSelected}
                  data-node-id={node.id}
                  className={`sk-ruler-marker-pin ${isSelected ? SK_SELECTED_CLASS : ''}`}
                  onClick={() => onSelectNode(node.id)}
                  title={`${formattedDate} - ${firstEvent?.title ?? ''}`}
                >
                  {/* Thẻ mốc có Thumbnail hình ảnh */}
                  <div className="sk-ruler-marker-card">
                    {firstEvent?.imageUrl ? (
                      <div className="sk-ruler-marker-thumb">
                        <RemoteImage
                          src={firstEvent.imageUrl}
                          alt={firstEvent.title}
                          loading="lazy"
                        />
                      </div>
                    ) : (
                      <div className="sk-ruler-marker-thumb-placeholder">
                        <Sparkles size={18} />
                      </div>
                    )}

                    <div className="sk-ruler-marker-body">
                      <span className="sk-ruler-marker-date">{formattedDate}</span>
                      <strong className="sk-ruler-marker-title">
                        {firstEvent?.title ?? node.dateLabel}
                      </strong>
                      {eventCount > 1 ? (
                        <span className="sk-ruler-marker-extra">+{eventCount - 1} sự kiện</span>
                      ) : attachedCount > 1 ? (
                        <span className="sk-ruler-marker-extra">{attachedCount} bài viết</span>
                      ) : null}
                    </div>
                  </div>

                  {/* Chân cắm & hạt định vị mốc trên trục */}
                  <div className="sk-ruler-pin-stem" aria-hidden="true">
                    <div className="sk-ruler-pin-line" />
                    <div className="sk-ruler-pin-bead" />
                  </div>
                </button>
              );
            })}
          </div>

          {/* Trục thước vàng đồng phía dưới */}
          <div className="sk-ruler-spine-bar" aria-hidden="true">
            <div className="sk-ruler-ticks" />
          </div>
        </div>
      </div>

      {/* 4. Workspace: Khung thông tin chi tiết đầy đủ của mốc được chọn */}
      <AnimatePresence mode="wait">
        {activeNode && (
          <motion.div
            key={activeNode.id}
            className="sk-horizontal-panel"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22 }}
          >
            <div className="sk-panel-title">
              <div>
                <Badge>{selectedLabels ? selectedLabels.badgeLabel : selectedSub ? shortTitle(selectedSub.title) : 'Không gian khám phá'}</Badge>
                <Heading>{formatTimelinePeriod(activeNode.dateLabel)}</Heading>
              </div>
              <div className="sk-panel-nav">
                <span>
                  Mốc {index + 1} / {ordered.length}
                </span>
                <Button aria-label="Mốc trước" disabled={index <= 0} onClick={() => step(-1)}>
                  <ChevronLeft size={16} /> Trước
                </Button>
                <Button
                  aria-label="Mốc tiếp theo"
                  disabled={index >= ordered.length - 1}
                  onClick={() => step(1)}
                >
                  Sau <ChevronRight size={16} />
                </Button>
              </div>
            </div>
            <NodeContent
              node={activeNode}
              onDetail={onDetail}
              onSave={onSave}
              saved={saved}
              workspace
            />
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
