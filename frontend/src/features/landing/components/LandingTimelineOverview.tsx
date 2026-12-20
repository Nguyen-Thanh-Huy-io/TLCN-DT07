'use client';

import { useCallback, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { EventDetailModal } from '@/components/timeline/TimelineChrome';
import { TimelineTreeOverview } from '@/components/timeline/TimelineTreeOverview';
import type { Era, TimeNode, TimelineEvent } from '@/components/timeline/sk-adapter';
import { LANDING_ROUTES } from '../landing.adapter';
import { Reveal, SectionHead } from './LandingTopSections';
import '@/components/timeline/sk-timeline.css';

const TIMELINE_FOCUS_QUERY_KEY = 'focus';
const HOMEPAGE_OVERVIEW_CTA_LABEL = 'Mở Dòng thời gian đầy đủ';

interface LandingTimelineOverviewProps {
  readonly eras: readonly Era[];
}

function findNeighborMilestone(
  allNodes: readonly TimeNode[],
  eventId: string,
  direction: 1 | -1,
): { event: TimelineEvent; node: TimeNode } | null {
  const entries = allNodes.flatMap((node) => node.events.map((event) => ({ event, node })));
  const currentIdx = entries.findIndex((entry) => entry.event.id === eventId);
  if (currentIdx === -1) return null;
  return entries[(currentIdx + direction + entries.length) % entries.length];
}

/**
 * Facade trình diễn Triển lãm biên niên sử Historical Editorial + Dải sóng mốc năm trên Trang chủ (/).
 * Tái sử dụng trọn vẹn TimelineTreeOverview + EventDetailModal, chuyển hướng mượt sang /dong-thoi-gian?focus=...
 */
export function LandingTimelineOverview({ eras }: LandingTimelineOverviewProps) {
  const router = useRouter();
  const [detail, setDetail] = useState<{ event: TimelineEvent; node: TimeNode } | null>(null);

  const allNodes = useMemo(
    () => eras.flatMap((era) => era.subEras.flatMap((sub) => sub.timeNodes)),
    [eras],
  );

  const handleOpenFullTimeline = useCallback(
    (tocId: string) => {
      const qs = new URLSearchParams({ [TIMELINE_FOCUS_QUERY_KEY]: tocId }).toString();
      router.push(`${LANDING_ROUTES.TIMELINE}?${qs}`);
    },
    [router],
  );

  const handleStepMilestone = useCallback(
    (direction: 1 | -1) => {
      if (!detail) return;
      const next = findNeighborMilestone(allNodes, detail.event.id, direction);
      if (next) setDetail(next);
    },
    [allNodes, detail],
  );

  if (eras.length === 0) {
    return null;
  }

  return (
    <section className="hl-section hl-container" id="editorial-timeline-overview">
      <SectionHead
        eyebrow="Biên niên sử tương tác"
        title="Lịch sử không chỉ để đọc, mà để trải nghiệm"
        description="Trượt qua từng giai đoạn biên niên sử, khoan sâu vào hơn 6.000 tư liệu lịch sử và điều hướng trực tiếp trên dải mốc thời gian."
      />

      <Reveal>
        <TimelineTreeOverview
          eras={eras}
          ctaLabel={HOMEPAGE_OVERVIEW_CTA_LABEL}
          onDetail={setDetail}
          onJumpToVertical={handleOpenFullTimeline}
        />
      </Reveal>

      <p className="hl-preview-note">
        Muốn lọc chuyên sâu theo danh mục, thẻ và từ khóa?{' '}
        <Link href={LANDING_ROUTES.TIMELINE}>Mở trang Dòng thời gian</Link> để tra cứu đầy đủ.
      </p>

      <EventDetailModal
        detail={detail}
        onClose={() => setDetail(null)}
        onSelect={setDetail}
        onStep={handleStepMilestone}
      />
    </section>
  );
}
