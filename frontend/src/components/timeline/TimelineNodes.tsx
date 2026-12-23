'use client';

import { ArrowRight, Bookmark, Flag, Landmark, Layers, Swords, Plus } from 'lucide-react';
import { Heading, Button } from './TimelineChrome';
import { AttachedArticlesList } from './AttachedArticlesList';
import { type TimelineEvent, type TimeNode } from './sk-adapter';
import type { PublicRelatedArticleChipDto } from '@/services/entities/landing.dto';
import { RemoteImage } from '@/components/common/CommonUi';
import { motion, AnimatePresence } from 'framer-motion';
import { useState } from 'react';

export interface TimelineDetailPayload {
  event: TimelineEvent;
  node: TimeNode;
  selectedArticle?: PublicRelatedArticleChipDto | null;
}

// === EventCard.tsx ===
function renderCategoryIcon(event: TimelineEvent) {
  const slug = event.categoryCode.toLowerCase();
  if (/tran-danh|chien-tranh|quan-su|khang-chien/.test(slug)) return <Swords size={13} />;
  if (/cach-mang|khoi-nghia|chinh-tri/.test(slug)) return <Flag size={13} />;
  return <Landmark size={13} />;
}

export function countNodeAttachedArticles(node: TimeNode): number {
  return node.events.reduce((sum, ev) => {
    const attached = ev.relatedArticles?.length ?? 0;
    if (attached > 0) return sum + attached;
    return sum + (ev.slug ? 1 : 0);
  }, 0);
}

export function formatNodeAxisMetaLabel(node: TimeNode): string {
  const nodeCount = node.events.length;
  const articleCount = countNodeAttachedArticles(node);
  if (nodeCount <= 1) {
    return articleCount > 0 ? `${articleCount} bài viết` : '1 mốc sự kiện';
  }
  return articleCount > 0
    ? `${nodeCount} mốc · ${articleCount} bài viết`
    : `${nodeCount} mốc sự kiện`;
}

export function EventCard({
  event,
  onOpen,
  onPreviewArticle,
  saved,
  onSave,
  siblingCount = 1,
}: {
  event: TimelineEvent;
  onOpen: () => void;
  onPreviewArticle?: (article: PublicRelatedArticleChipDto) => void;
  saved: boolean;
  onSave: () => void;
  siblingCount?: number;
}) {
  const periodText = event.spanLabel ?? event.dateLabel;
  const relatedLabel =
    siblingCount > 1 ? `${siblingCount} mốc cùng năm` : event.category;

  return (
    <motion.article
      layout
      id={`ev-${event.id}`}
      onClick={onOpen}
      className="sk-event-card sk-card-compact"
    >
      <div className="sk-compact-top">
        {event.imageUrl && (
          <div className="sk-compact-thumb">
            <RemoteImage src={event.imageUrl} alt={event.title} loading="lazy" />
          </div>
        )}
        <div className="sk-compact-head">
          <div className="sk-compact-meta-row">
            <span className="sk-compact-pill">{periodText}</span>
            <Button
              type="button"
              className={`sk-compact-save ${saved ? 'sk-saved' : ''}`}
              aria-label={saved ? 'Bỏ lưu dấu mốc' : 'Lưu dấu mốc'}
              title={saved ? 'Bỏ lưu dấu mốc' : 'Lưu dấu mốc'}
              onClick={(e) => {
                e.stopPropagation();
                onSave();
              }}
            >
              <Bookmark size={14} fill={saved ? 'currentColor' : 'none'} />
            </Button>
          </div>
          <Heading level={3} className="sk-compact-title">
            {event.title}
          </Heading>
        </div>
      </div>

      {event.summary && (
        <blockquote className="sk-compact-quote">
          <p>{event.summary}</p>
        </blockquote>
      )}

      <AttachedArticlesList
        articles={event.relatedArticles ?? []}
        initialLimit={3}
        onPreviewArticle={onPreviewArticle}
      />

      <div className="sk-compact-footer">
        <span className="sk-compact-meta-left">
          {siblingCount > 1 ? <Layers size={13} /> : renderCategoryIcon(event)}
          <span>{relatedLabel}</span>
        </span>
        <Button
          type="button"
          className="sk-compact-open"
          onClick={(e) => {
            e.stopPropagation();
            onOpen();
          }}
        >
          Mở hồ sơ <ArrowRight size={14} />
        </Button>
      </div>
    </motion.article>
  );
}

// === NodeContent.tsx ===
const STEP_EVENTS_PER_NODE = 3;
const INITIAL_EVENTS_PER_NODE = 2;

export function NodeContent({
  node,
  onDetail,
  onSave,
  saved,
  workspace = false,
}: {
  node: TimeNode;
  onDetail: (d: TimelineDetailPayload) => void;
  onSave: (id: string) => void;
  saved: string[];
  workspace?: boolean;
}) {
  const [visibleCount, setVisibleCount] = useState(INITIAL_EVENTS_PER_NODE);
  const total = node.events.length;
  const hasMore = total > visibleCount;
  const isExpanded = visibleCount > INITIAL_EVENTS_PER_NODE;

  return (
    <div className={`sk-node-card-group ${workspace ? 'sk-workspace-cards' : ''}`}>
      <div className="sk-event-list">
        {node.events.slice(0, visibleCount).map((event) => (
          <EventCard
            key={event.id}
            event={event}
            siblingCount={total}
            onOpen={() => onDetail({ event, node })}
            onPreviewArticle={(article) => onDetail({ event, node, selectedArticle: article })}
            saved={saved.includes(event.id)}
            onSave={() => onSave(event.id)}
          />
        ))}
        {total > INITIAL_EVENTS_PER_NODE && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {hasMore ? (
              <>
                <Button
                  className="sk-more-events"
                  onClick={() =>
                    setVisibleCount((prev) =>
                      Math.min(prev + STEP_EVENTS_PER_NODE, total),
                    )
                  }
                >
                  <Plus size={14} />
                  Xem thêm {Math.min(STEP_EVENTS_PER_NODE, total - visibleCount)} bài viết
                </Button>
                {total - visibleCount > STEP_EVENTS_PER_NODE && (
                  <Button
                    className="sk-more-events !border-solid !bg-[#FAF5E6] hover:!bg-[#F5EEDC]"
                    onClick={() => setVisibleCount(total)}
                  >
                    Xem tất cả ({total})
                  </Button>
                )}
              </>
            ) : isExpanded ? (
              <Button
                className="sk-more-events"
                onClick={() => setVisibleCount(INITIAL_EVENTS_PER_NODE)}
              >
                Thu gọn bớt bài viết
              </Button>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}

// === TimelineNodeItem.tsx ===
export function TimelineNodeItem({
  node,
  right,
  compact,
  onDetail,
  onSave,
  saved,
}: {
  node: TimeNode;
  right: boolean;
  compact: boolean;
  onDetail: (d: TimelineDetailPayload) => void;
  onSave: (id: string) => void;
  saved: string[];
}) {
  const [expanded, setExpanded] = useState(false);
  const isOpen = !compact || expanded;
  if (node.events.length === 0) return null;

  const firstEvent = node.events[0];
  const handleDateActivate = () => {
    if (compact) {
      setExpanded((prev) => !prev);
      return;
    }
    onDetail({ event: firstEvent, node });
  };

  return (
    <motion.div
      layout
      className={`sk-timeline-node ${right ? 'sk-right' : 'sk-left'}`}
      initial={{ opacity: 0, y: 25 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.1 }}
    >
      <Button
        className="sk-node-dot"
        aria-label={`Mở ${node.dateLabel}`}
        onClick={handleDateActivate}
      >
        <span />
      </Button>
      <div className="sk-node-date">
        <span className="sk-node-date-tag">Niên đại</span>
        <Button onClick={handleDateActivate} className="sk-node-date-btn">
          {node.dateLabel}
        </Button>
        <div className="sk-node-date-meta">
          <span>{formatNodeAxisMetaLabel(node)}</span>
        </div>
      </div>
      <div className="sk-node-content">
        <AnimatePresence initial={false}>
          {isOpen && (
            <motion.div
              layout
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
            >
              <NodeContent
                node={node}
                onDetail={onDetail}
                onSave={onSave}
                saved={saved}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
