'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, BookOpen, Layers, Plus } from 'lucide-react';
import type {
  PublicEventSummaryDto,
  PublicPeriodDetailDto,
  PublicRelatedArticleChipDto,
} from '@/services/entities/landing.service';
import { formatYear, shortPeriodName } from '@/features/landing/landing.adapter';
import type { EventCategoryItem } from '@/hooks/useEventCategories';
import { RemoteImage } from '@/components/common/CommonUi';
import { AttachedArticlesList } from '@/components/timeline/AttachedArticlesList';
import { resolvePeriodEventCategory } from '../utils/period-category-filter.strategy';
import {
  EDGE_DOT_PERCENT,
  INITIAL_CARDS_PER_YEAR,
  LABEL_STAGGER_GAP_PERCENT,
  PERIOD_ROUTES,
  PREHISTORIC_THRESHOLD_YEAR,
  STEP_CARDS_PER_YEAR,
  buildTimeRulerClustersAndTicks,
  eventYearLabel,
  resolveCardDatePill,
  resolveDotAlignClass,
  resolveTimeRulerBounds,
  selectRulerEvents,
  yearRange,
  type YearEventBucket,
} from '../utils/period-detail.util';

export function PeriodEventListItem({
  event: e,
  categories,
  onPreviewArticle,
}: {
  event: PublicEventSummaryDto;
  categories: EventCategoryItem[];
  onPreviewArticle: (article: PublicRelatedArticleChipDto) => void;
}) {
  const related = e.relatedArticles ?? [];
  const catLabel = resolvePeriodEventCategory(categories, e).leafLabel;
  return (
    <li id={`ev-${e.id}`}>
      <span className="pd-event-list-year">{eventYearLabel(e)}</span>
      <div>
        {e.slug ? <Link href={PERIOD_ROUTES.EVENT(e.slug)}>{e.title}</Link> : <strong>{e.title}</strong>}
        <small>{catLabel}</small>
        {related.length > 0 && (
          <div className="pd-attached-chips">
            <span className="pd-attached-label">
              <BookOpen size={11} /> {related.length} bài đính kèm:
            </span>
            {related.slice(0, 4).map((r) => (
              <button
                key={r.id}
                type="button"
                className="pd-attached-chip pd-attached-chip-btn"
                onClick={() => onPreviewArticle(r)}
                title={`Xem nhanh tóm tắt: ${r.title}`}
              >
                {r.title}
              </button>
            ))}
            {related.length > 4 && (
              <span className="pd-attached-more">+{related.length - 4}</span>
            )}
          </div>
        )}
      </div>
      {e.slug && (
        <Link href={PERIOD_ROUTES.EVENT(e.slug)} className="pd-event-list-go" aria-label={`Đọc ${e.title}`}>
          <ArrowRight size={16} />
        </Link>
      )}
    </li>
  );
}

function PeriodEventCardArticle({
  event: e,
  categories,
  bucketYearLabel,
  siblingCount,
  onPreviewArticle,
}: {
  event: PublicEventSummaryDto;
  categories: EventCategoryItem[];
  bucketYearLabel: string;
  siblingCount: number;
  onPreviewArticle: (article: PublicRelatedArticleChipDto) => void;
}) {
  const related = e.relatedArticles ?? [];
  const catLabel = resolvePeriodEventCategory(categories, e).leafLabel;
  const datePill = resolveCardDatePill(e, bucketYearLabel);

  return (
    <article id={`ev-${e.id}`}>
      {e.imageUrl && <RemoteImage src={e.imageUrl} alt="" />}
      <div>
        <div className="pd-card-meta-row">
          <span className="pd-tag">{catLabel}</span>
          {datePill && <span className="pd-card-date-pill">{datePill}</span>}
        </div>
        <h4>{e.slug ? <Link href={PERIOD_ROUTES.EVENT(e.slug)}>{e.title}</Link> : e.title}</h4>
        {e.description && <p>{e.description}</p>}
        <AttachedArticlesList
          articles={related}
          initialLimit={3}
          onPreviewArticle={onPreviewArticle}
        />
        <div className="pd-card-footer">
          <span className="pd-card-siblings">
            {siblingCount > 1 && (
              <>
                <Layers size={13} />
                <span>{siblingCount} sự kiện cùng mốc</span>
              </>
            )}
          </span>
          {e.slug && (
            <Link href={PERIOD_ROUTES.EVENT(e.slug)} className="pd-card-open">
              <span>Mở hồ sơ</span>
              <ArrowRight size={13} />
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}

function YearGroupMoreBar({
  total,
  visibleCount,
  onExpandStep,
  onExpandAll,
  onCollapse,
}: {
  total: number;
  visibleCount: number;
  onExpandStep: () => void;
  onExpandAll: () => void;
  onCollapse: () => void;
}) {
  if (total <= INITIAL_CARDS_PER_YEAR) return null;
  const remaining = total - visibleCount;

  return (
    <div className="pd-year-more-bar">
      {remaining > 0 ? (
        <>
          <button type="button" className="pd-year-more-btn" onClick={onExpandStep}>
            <Plus size={14} />
            <span>Xem thêm {Math.min(STEP_CARDS_PER_YEAR, remaining)} bài viết</span>
          </button>
          {remaining > STEP_CARDS_PER_YEAR && (
            <button type="button" className="pd-year-more-btn is-solid" onClick={onExpandAll}>
              Xem tất cả ({total})
            </button>
          )}
        </>
      ) : (
        <button type="button" className="pd-year-more-btn" onClick={onCollapse}>
          Thu gọn bớt bài viết
        </button>
      )}
    </div>
  );
}

export function PeriodYearBucketGroup({
  bucket,
  categories,
  onPreviewArticle,
}: {
  bucket: YearEventBucket;
  categories: EventCategoryItem[];
  onPreviewArticle: (event: PublicEventSummaryDto, article: PublicRelatedArticleChipDto) => void;
}) {
  const [visibleCount, setVisibleCount] = useState(INITIAL_CARDS_PER_YEAR);
  const total = bucket.events.length;
  const singleCurated = total === 1 && bucket.events[0].isCuratedNode ? bucket.events[0] : null;
  const bucketCountLabel = singleCurated
    ? (() => {
        const attached = singleCurated.relatedArticles?.length ?? 0;
        const count = attached > 0 ? attached : singleCurated.slug ? 1 : 0;
        return count > 0 ? `${count} bài viết` : '1 mốc sự kiện';
      })()
    : `${total} bài viết`;

  return (
    <li className="pd-event pd-year-group">
      <div className="pd-event-year">
        <span className="pd-year-eyebrow">Niên đại</span>
        <strong className="pd-year-value">{bucket.yearLabel}</strong>
        <span className="pd-year-count">{bucketCountLabel}</span>
      </div>
      <div className="pd-year-cards">
        {bucket.events.slice(0, visibleCount).map((e) => (
          <PeriodEventCardArticle
            key={e.id}
            event={e}
            categories={categories}
            bucketYearLabel={bucket.yearLabel}
            siblingCount={total}
            onPreviewArticle={(art) => onPreviewArticle(e, art)}
          />
        ))}
        <YearGroupMoreBar
          total={total}
          visibleCount={visibleCount}
          onExpandStep={() => setVisibleCount((prev) => Math.min(prev + STEP_CARDS_PER_YEAR, total))}
          onExpandAll={() => setVisibleCount(total)}
          onCollapse={() => setVisibleCount(INITIAL_CARDS_PER_YEAR)}
        />
      </div>
    </li>
  );
}

export function TimeRuler({
  period,
  onPickStage,
}: {
  period: PublicPeriodDetailDto;
  onPickStage: (id: string) => void;
}) {
  const rulerEvents = useMemo(() => selectRulerEvents(period), [period]);
  const eventYears = rulerEvents
    .map((e) => e.startYear)
    .filter((y) => Number.isFinite(y) && y !== 0);
  const bounds = resolveTimeRulerBounds(eventYears);
  if (!bounds) return null;

  const { start, end } = bounds;
  const historicYears = eventYears.filter((y) => y > PREHISTORIC_THRESHOLD_YEAR);
  const useSplitScale =
    start <= PREHISTORIC_THRESHOLD_YEAR &&
    historicYears.length > 0 &&
    end > PREHISTORIC_THRESHOLD_YEAR;
  const historicStart = useSplitScale ? Math.min(...historicYears) : start;
  const { pos, clusters, ticks } = buildTimeRulerClustersAndTicks(
    rulerEvents,
    start,
    end,
    useSplitScale,
    historicStart,
  );

  const firstPos = clusters[0]?.pos ?? 50;
  const lastPos = clusters[clusters.length - 1]?.pos ?? 50;

  return (
    <div className="pd-ruler" aria-label="Thước thời gian của thời kỳ">
      {period.children.length > 0 && (
        <div className="pd-ruler-bands">
          {period.children.map((c, i) => (
            <button
              type="button"
              key={c.id}
              className={`pd-ruler-band tone-${i % 4}`}
              onClick={() => onPickStage(c.id)}
              title={`${c.name}${c.timeLabel ? ` (${c.timeLabel})` : ''}`}
            >
              <span>{shortPeriodName(c.name)}</span>
              {c.timeLabel && <small>{c.timeLabel}</small>}
            </button>
          ))}
        </div>
      )}
      <div className="pd-ruler-track">
        {clusters.map((c, i) => {
          const prevPos = i > 0 ? clusters[i - 1].pos : -Infinity;
          const isStaggered = c.pos - prevPos < LABEL_STAGGER_GAP_PERCENT && i % 2 === 1;
          return (
            <a
              key={c.events[0].id}
              href={`#ev-${c.events[0].id}`}
              className={`pd-ruler-dot ${c.events.length > 1 ? 'is-group' : ''} ${isStaggered ? 'label-low' : ''} ${resolveDotAlignClass(c.pos)}`}
              style={{ left: `${c.pos}%` }}
              title={c.events.map((e) => `${formatYear(e.startYear)} · ${e.title}`).join('\n')}
              aria-label={`${yearRange(c.events)}: ${c.events.length} sự kiện`}
            >
              {c.events.length > 1 && <b>{c.events.length}</b>}
              <span className="pd-ruler-dot-label">{yearRange(c.events)}</span>
            </a>
          );
        })}
      </div>
      <div className="pd-ruler-ticks">
        {firstPos >= EDGE_DOT_PERCENT && <span className="edge-start">{formatYear(start)}</span>}
        {ticks.map((t) => (
          <span key={t} style={{ left: `${pos(t)}%` }}>
            {formatYear(t)}
          </span>
        ))}
        {lastPos <= 100 - EDGE_DOT_PERCENT && <span className="edge-end">{formatYear(end)}</span>}
      </div>
    </div>
  );
}
