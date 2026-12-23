'use client';

import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { RemoteImage } from '@/components/common/CommonUi';
import type { EventCategoryItem } from '@/hooks/useEventCategories';
import { formatYear } from '@/features/landing/landing.adapter';
import type { PublicEventSummaryDto } from '@/services/entities/landing.service';
import { resolvePeriodEventCategory } from '../utils/period-category-filter.strategy';
import { EventStreamViewMode } from '../utils/period-detail-format.util';

const ARTICLE_ROUTE = (slug: string) => `/bai-viet/${slug}`;
const FALLBACK_ARCHIVE_DATE_LABEL = 'Tư liệu';

export function formatArchiveItemDateLabel(event: PublicEventSummaryDto): string {
  const note = event.eventDateNote?.trim();
  if (note) return note;
  if (event.startYear !== 0) {
    if (
      event.endYear !== null &&
      event.endYear !== undefined &&
      event.endYear !== event.startYear
    ) {
      return `${formatYear(event.startYear)} – ${formatYear(event.endYear)}`;
    }
    return formatYear(event.startYear);
  }
  return FALLBACK_ARCHIVE_DATE_LABEL;
}

export function PeriodArchiveGrid({
  events,
  view,
  categories,
}: {
  events: PublicEventSummaryDto[];
  view: EventStreamViewMode;
  categories: EventCategoryItem[];
}) {
  if (view === EventStreamViewMode.LIST) {
    return (
      <ol className="pd-event-list">
        {events.map((event) => {
          const catLabel = resolvePeriodEventCategory(categories, event).leafLabel;
          const dateLabel = formatArchiveItemDateLabel(event);
          return (
            <li key={event.id} id={`arch-${event.id}`}>
              <span className="pd-event-list-year">{dateLabel}</span>
              <div>
                {event.slug ? (
                  <Link href={ARTICLE_ROUTE(event.slug)}>{event.title}</Link>
                ) : (
                  <strong>{event.title}</strong>
                )}
                <small>{catLabel}</small>
              </div>
              {event.slug && (
                <Link
                  href={ARTICLE_ROUTE(event.slug)}
                  className="pd-event-list-go"
                  aria-label={`Đọc ${event.title}`}
                >
                  <ArrowRight size={16} />
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    );
  }

  return (
    <div className="pd-archive-cards">
      {events.map((event) => {
        const catLabel = resolvePeriodEventCategory(categories, event).leafLabel;
        const dateLabel = formatArchiveItemDateLabel(event);
        const showDatePill = dateLabel !== FALLBACK_ARCHIVE_DATE_LABEL;
        return (
          <article key={event.id} id={`arch-${event.id}`} className="pd-archive-card">
            {event.imageUrl && (
              <div className="pd-archive-card-media">
                <RemoteImage src={event.imageUrl} alt="" loading="lazy" />
              </div>
            )}
            <div className="pd-archive-card-body">
              <div className="pd-card-meta-row">
                <span className="pd-tag">{catLabel}</span>
                {showDatePill && <span className="pd-card-date-pill">{dateLabel}</span>}
              </div>
              <h4>
                {event.slug ? (
                  <Link href={ARTICLE_ROUTE(event.slug)}>{event.title}</Link>
                ) : (
                  event.title
                )}
              </h4>
              {event.description && <p>{event.description}</p>}
              <div className="pd-card-footer">
                <span className="pd-card-siblings" />
                {event.slug && (
                  <Link href={ARTICLE_ROUTE(event.slug)} className="pd-card-open">
                    <span>Mở hồ sơ</span>
                    <ArrowRight size={13} />
                  </Link>
                )}
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
