'use client';

import { useState } from 'react';
import { Bookmark, BookOpen, Plus, Sparkles } from 'lucide-react';
import { RemoteImage } from '@/components/common/CommonUi';
import type { TimelineDetailPayload } from './TimelineNodes';
import {
  COMPARE_EVENTS_STEP_PER_CELL,
  COMPARE_INITIAL_EVENTS_PER_CELL,
  CompareCellDisplayKind,
  formatCompareYearSpan,
  mapCompareItemToDetailPayload,
  resolveCompareCellDisplayKind,
  resolveCompareNodeArticleCount,
  type CompareCellEntry,
} from './timeline-compare.util';

const ACTIVATION_KEYS: ReadonlySet<string> = new Set(['Enter', ' ']);
const COMPARE_LOCALE = 'vi-VN';

export interface TimelineCompareCellProps {
  readonly side: 'left' | 'right';
  readonly sideLabel: string;
  readonly entries: readonly CompareCellEntry[];
  readonly saved: readonly string[];
  readonly onDetail: (payload: TimelineDetailPayload) => void;
  readonly onSave: (eventId: string) => void;
}

function resolveAttachedCount(entry: CompareCellEntry): number {
  return resolveCompareNodeArticleCount(entry.item);
}

function resolveBadgeDateLabel(entry: CompareCellEntry): string {
  return entry.item.dateLabel;
}

function dateLabelContainsEndYear(dateLabel: string, endYear: number): boolean {
  const absEnd = Math.abs(endYear);
  return (
    dateLabel.includes(String(absEnd)) ||
    dateLabel.includes(absEnd.toLocaleString(COMPARE_LOCALE))
  );
}

function resolveCompactRangeSpan(entry: CompareCellEntry): string | null {
  const { year, endYear, dateLabel } = entry.item;
  if (endYear === null || endYear === undefined || endYear <= year) return null;
  if (dateLabelContainsEndYear(dateLabel, endYear)) return null;
  return formatCompareYearSpan(year, endYear);
}

function SingleDetailCard({
  side,
  entry,
  isSaved,
  onDetail,
  onSave,
}: {
  side: 'left' | 'right';
  entry: CompareCellEntry;
  isSaved: boolean;
  onDetail: (payload: TimelineDetailPayload) => void;
  onSave: (eventId: string) => void;
}) {
  const attachedCount = resolveAttachedCount(entry);
  const rangeSpan = resolveCompactRangeSpan(entry);

  return (
    <article
      className={`sk-cmp-detail-card is-${side} ${entry.matchesOppositeDate ? 'is-date-match' : ''}`}
      onClick={() => onDetail(mapCompareItemToDetailPayload(entry.item))}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (ACTIVATION_KEYS.has(e.key)) {
          e.preventDefault();
          onDetail(mapCompareItemToDetailPayload(entry.item));
        }
      }}
    >
      <div className="sk-cmp-detail-top">
        {entry.item.imageUrl && (
          <div className="sk-cmp-detail-thumb">
            <RemoteImage src={entry.item.imageUrl} alt={entry.item.title} loading="lazy" />
          </div>
        )}
        <div className="sk-cmp-detail-head">
          <div className="sk-cmp-meta-row">
            <span className="sk-cmp-date-pill">{resolveBadgeDateLabel(entry)}</span>
            {rangeSpan && (
              <span
                className="sk-cmp-date-inline"
                title={formatCompareYearSpan(entry.item.year, entry.item.endYear, true) ?? undefined}
              >
                {rangeSpan}
              </span>
            )}
            {entry.matchesOppositeDate && (
              <span className="sk-cmp-match-badge">
                <Sparkles size={10} /> Trùng thời điểm
              </span>
            )}
            <button
              type="button"
              className={`sk-cmp-save ${isSaved ? 'is-saved' : ''}`}
              aria-label={isSaved ? 'Bỏ lưu dấu mốc' : 'Lưu dấu mốc'}
              onClick={(e) => {
                e.stopPropagation();
                onSave(entry.item.id);
              }}
            >
              <Bookmark size={13} fill={isSaved ? 'currentColor' : 'none'} />
            </button>
          </div>
          <h4 className="sk-cmp-detail-title">{entry.item.title}</h4>
        </div>
      </div>

      {entry.item.description && (
        <p className="sk-cmp-detail-summary">{entry.item.description}</p>
      )}

      <div className="sk-cmp-detail-foot">
        <span className="sk-cmp-cat">{(entry.item.topicName ?? entry.item.timelineTitle)}</span>
        {attachedCount > 0 && (
          <span className="sk-cmp-attached">
            <BookOpen size={11} /> {attachedCount} bài viết
          </span>
        )}
      </div>
    </article>
  );
}

function CompareListItem({
  side,
  entry,
  isSaved,
  onDetail,
  onSave,
}: {
  side: 'left' | 'right';
  entry: CompareCellEntry;
  isSaved: boolean;
  onDetail: (payload: TimelineDetailPayload) => void;
  onSave: (eventId: string) => void;
}) {
  const attachedCount = resolveAttachedCount(entry);
  const rangeSpan = resolveCompactRangeSpan(entry);

  return (
    <li>
      <div
        className={`sk-cmp-list-item is-${side} ${entry.matchesOppositeDate ? 'is-date-match' : ''}`}
        role="button"
        tabIndex={0}
        onClick={() => onDetail(mapCompareItemToDetailPayload(entry.item))}
        onKeyDown={(e) => {
          if (ACTIVATION_KEYS.has(e.key)) {
            e.preventDefault();
            onDetail(mapCompareItemToDetailPayload(entry.item));
          }
        }}
      >
        <div className="sk-cmp-list-body">
          <div className="sk-cmp-meta-row">
            <span className="sk-cmp-date-inline">{resolveBadgeDateLabel(entry)}</span>
            {rangeSpan && (
              <>
                <span className="sk-cmp-dot">·</span>
                <span
                  className="sk-cmp-date-inline"
                  title={formatCompareYearSpan(entry.item.year, entry.item.endYear, true) ?? undefined}
                >
                  {rangeSpan}
                </span>
              </>
            )}
            <span className="sk-cmp-dot">·</span>
            <span className="sk-cmp-cat-inline">{(entry.item.topicName ?? entry.item.timelineTitle)}</span>
            {entry.matchesOppositeDate && (
              <span className="sk-cmp-match-badge">
                <Sparkles size={10} /> Trùng thời điểm
              </span>
            )}
          </div>
          <strong className="sk-cmp-list-title">{entry.item.title}</strong>
          {attachedCount > 0 && (
            <span className="sk-cmp-list-attached">
              <BookOpen size={11} /> {attachedCount} bài viết
            </span>
          )}
        </div>
        <button
          type="button"
          className={`sk-cmp-save ${isSaved ? 'is-saved' : ''}`}
          aria-label={isSaved ? 'Bỏ lưu dấu mốc' : 'Lưu dấu mốc'}
          onClick={(e) => {
            e.stopPropagation();
            onSave(entry.item.id);
          }}
        >
          <Bookmark size={13} fill={isSaved ? 'currentColor' : 'none'} />
        </button>
      </div>
    </li>
  );
}

/** Một ô của 1 năm trong bảng So sánh: 0 = trống mảnh, 1 = thẻ chi tiết, >=2 = danh sách gọn + Xem thêm. */
export function TimelineCompareCell({
  side,
  sideLabel,
  entries,
  saved,
  onDetail,
  onSave,
}: TimelineCompareCellProps) {
  const [visibleCount, setVisibleCount] = useState(COMPARE_INITIAL_EVENTS_PER_CELL);
  const displayKind = resolveCompareCellDisplayKind(entries.length);

  if (displayKind === CompareCellDisplayKind.EMPTY) {
    return (
      <div className={`sk-cmp-cell is-${side}`}>
        <span className="sk-cmp-mobile-label">{sideLabel}</span>
        <div className="sk-cmp-empty">Chưa có mốc ghi nhận</div>
      </div>
    );
  }

  if (displayKind === CompareCellDisplayKind.DETAIL_CARD) {
    const single = entries[0];
    return (
      <div className={`sk-cmp-cell is-${side}`}>
        <span className="sk-cmp-mobile-label">{sideLabel}</span>
        <SingleDetailCard
          side={side}
          entry={single}
          isSaved={saved.includes(single.item.id)}
          onDetail={onDetail}
          onSave={onSave}
        />
      </div>
    );
  }

  const total = entries.length;
  const visibleEntries = entries.slice(0, visibleCount);
  const remaining = Math.max(0, total - visibleEntries.length);

  return (
    <div className={`sk-cmp-cell is-${side}`}>
      <span className="sk-cmp-mobile-label">
        {sideLabel} · {total} mốc
      </span>
      <ul className="sk-cmp-list">
        {visibleEntries.map((entry) => (
          <CompareListItem
            key={entry.item.id}
            side={side}
            entry={entry}
            isSaved={saved.includes(entry.item.id)}
            onDetail={onDetail}
            onSave={onSave}
          />
        ))}
      </ul>

      {total > COMPARE_INITIAL_EVENTS_PER_CELL && (
        <div className="sk-cmp-more-bar">
          {remaining > 0 ? (
            <>
              <button
                type="button"
                className="sk-cmp-more-btn"
                onClick={() =>
                  setVisibleCount((prev) =>
                    Math.min(prev + COMPARE_EVENTS_STEP_PER_CELL, total),
                  )
                }
              >
                <Plus size={13} />
                <span>
                  Xem thêm {Math.min(COMPARE_EVENTS_STEP_PER_CELL, remaining)} mốc
                </span>
              </button>
              {remaining > COMPARE_EVENTS_STEP_PER_CELL && (
                <button
                  type="button"
                  className="sk-cmp-more-btn is-solid"
                  onClick={() => setVisibleCount(total)}
                >
                  Xem tất cả ({total})
                </button>
              )}
            </>
          ) : (
            <button
              type="button"
              className="sk-cmp-more-btn"
              onClick={() => setVisibleCount(COMPARE_INITIAL_EVENTS_PER_CELL)}
            >
              Thu gọn còn {COMPARE_INITIAL_EVENTS_PER_CELL} mốc
            </button>
          )}
        </div>
      )}
    </div>
  );
}
