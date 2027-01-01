'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CalendarRange,
  ChevronDown,
  Compass,
  FolderTree,
  HelpCircle,
  Layers,
  Sparkles,
} from 'lucide-react';
import { Header } from '@/components/hisgo/Header';
import { Footer } from '@/components/hisgo/Footer';
import type { PublicPeriodDetailDto, PublicPeriodDto } from '@/services/entities/landing.service';
import {
  PUBLIC_ROUTES,
  type PublicHistoricalMapPin,
  type PublicHistoricalMapRoute,
  type PublicHistoricalMapTerritory,
  type PublicSiblingTimeline,
} from '@/services/public/public-content.service';
import { EcosystemBridgeFacade } from '@/services/navigation/ecosystem-bridge.facade';
import { StudyNextStepsCard } from '@/components/common/StudyNextStepsCard';
import { useEventCategories } from '@/hooks/useEventCategories';
import { resolvePeriodEventCategory } from '../utils/period-category-filter.strategy';
import { extractConcurrentYearsLabel } from '../utils/period-detail-format.util';
import { PERIOD_ROUTES, shortPeriodName, TimeRuler, EventStream } from './PeriodDetailParts';
import { PeriodMapSection } from './PeriodMapSection';
import '../period-detail.css';
import { RemoteImage } from '@/components/common/CommonUi';

const CHRONOLOGICAL_LABEL_RE = /(\d{3,}|TCN|thế kỷ|năm)/i;

export enum PeriodSectionId {
  OVERVIEW = 'tong-quan',
  MAP = 'ban-do',
  STAGES = 'giai-doan',
  EVENTS = 'su-kien',
  CONCURRENT = 'cung-thoi',
}

/** Đánh dấu mục đang đọc trên thanh điều hướng. */
function useActiveSection(ids: string[]) {
  const [active, setActive] = useState(ids[0]);
  const key = ids.join('|');
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: '-20% 0px -65% 0px' },
    );
    for (const id of key.split('|')) {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [key]);
  return active;
}

function SectionHead({
  id,
  title,
  subtitle,
  aside,
}: {
  id: string;
  title: string;
  subtitle?: string;
  aside?: React.ReactNode;
}) {
  return (
    <div className="pd-section-head" id={`${id}-head`}>
      <div>
        <h2>{title}</h2>
        {subtitle && <p className="pd-section-subtitle">{subtitle}</p>}
      </div>
      {aside}
    </div>
  );
}

interface SameTopicTimelineItem {
  id: string;
  slug: string;
  title: string;
  displayOrder?: number;
}

function buildSortedTopicTimelines(
  timelines: readonly PublicSiblingTimeline[],
  currentTimeline?: SameTopicTimelineItem,
): SameTopicTimelineItem[] {
  const byId = new Map<string, SameTopicTimelineItem>();
  if (currentTimeline) {
    byId.set(currentTimeline.id, currentTimeline);
  }
  for (const tl of timelines) {
    if (!byId.has(tl.id)) {
      byId.set(tl.id, tl);
    }
  }
  return [...byId.values()].sort(
    (a, b) =>
      (a.displayOrder ?? 0) - (b.displayOrder ?? 0) || a.title.localeCompare(b.title, 'vi'),
  );
}

export function SameTopicTimelineStrip({
  timelines,
  currentTimeline,
}: {
  timelines?: readonly PublicSiblingTimeline[];
  currentTimeline?: SameTopicTimelineItem;
}) {
  if (!timelines || timelines.length === 0) return null;
  const items = buildSortedTopicTimelines(timelines, currentTimeline);

  return (
    <nav
      className="pd-container pd-same-topic !border-[#D4AE67] !bg-[#FFFCF5] !shadow-xs"
      aria-label="Dòng thời gian cùng chủ đề"
    >
      <span className="pd-same-topic-label">
        <Layers size={14} /> Cùng chủ đề
        {currentTimeline && (
          <span className="rounded-full bg-[#F5EEDC] px-2 py-0.5 text-[11px] font-bold normal-case tracking-normal text-[#6E5D4C]">
            {items.length} dòng thời gian
          </span>
        )}
      </span>
      <div className="pd-same-topic-pills">
        {items.map((tl) => {
          const isCurrent = Boolean(currentTimeline && tl.id === currentTimeline.id);
          if (isCurrent) {
            return (
              <span
                key={tl.id}
                aria-current="page"
                className="pd-same-topic-pill !border-[#7A1F24] !bg-[#7A1F24] !text-[#FFFDF8] !font-bold !shadow-xs"
              >
                <span>{shortPeriodName(tl.title)}</span>
              </span>
            );
          }
          return (
            <Link
              key={tl.id}
              href={PERIOD_ROUTES.PERIOD(tl.slug)}
              className="pd-same-topic-pill hover:!border-[#7A1F24] hover:!bg-[#FAF5E6] hover:!text-[#7A1F24]"
            >
              <span>{shortPeriodName(tl.title)}</span>
              <ArrowRight size={13} />
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

export function PeriodDetailView({
  period,
  siblings,
  mapPins = [],
  mapTerritories = [],
  mapRoutes = [],
}: {
  period: PublicPeriodDetailDto;
  siblings: { prev: PublicPeriodDto | null; next: PublicPeriodDto | null };
  mapPins?: readonly PublicHistoricalMapPin[];
  mapTerritories?: readonly PublicHistoricalMapTerritory[];
  mapRoutes?: readonly PublicHistoricalMapRoute[];
}) {
  const hasMapData =
    mapPins.length > 0 || mapTerritories.length > 0 || mapRoutes.length > 0;
  const hasConcurrent = period.concurrentPeriods.length > 0;
  const curatedCount = period.events.length;
  const archiveCount = period.archiveArticles?.length ?? 0;
  const sections = [
    { id: PeriodSectionId.OVERVIEW, label: 'Tổng quan', show: true },
    {
      id: PeriodSectionId.MAP,
      label: mapPins.length > 0 ? `Bản đồ (${mapPins.length})` : 'Bản đồ',
      show: hasMapData,
    },
    {
      id: PeriodSectionId.STAGES,
      label: `Giai đoạn (${period.children.length})`,
      show: period.children.length > 0,
    },
    {
      id: PeriodSectionId.EVENTS,
      label:
        curatedCount > 0 && archiveCount > 0
          ? `Biên niên (${curatedCount}) · Tư liệu (${archiveCount.toLocaleString('vi-VN')})`
          : curatedCount > 0
            ? `Mốc biên niên (${curatedCount.toLocaleString('vi-VN')})`
            : `Kho tư liệu (${archiveCount.toLocaleString('vi-VN')})`,
      show: true,
    },
    {
      id: PeriodSectionId.CONCURRENT,
      label: `Cùng thời (${period.concurrentPeriods.length})`,
      show: hasConcurrent,
    },
  ].filter((s) => s.show);

  const active = useActiveSection(sections.map((s) => s.id));
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  const scrollToStage = (id: string) =>
    document.getElementById(`stage-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });

  const eventCategories = useEventCategories();
  const resolvedTimeLabel = period.timeLabel?.trim() ?? '';
  const isChronologicalLabel = CHRONOLOGICAL_LABEL_RE.test(resolvedTimeLabel);
  const concurrentYears = extractConcurrentYearsLabel(resolvedTimeLabel);
  const categoryCount = useMemo(() => {
    const categorySource = archiveCount > 0 ? (period.archiveArticles ?? []) : period.events;
    const leafIds = new Set(
      categorySource.map((e) => resolvePeriodEventCategory(eventCategories, e).leafId),
    );
    return leafIds.size;
  }, [archiveCount, period.archiveArticles, period.events, eventCategories]);

  const stats = [
    {
      icon: CalendarRange,
      value: resolvedTimeLabel,
      label: isChronologicalLabel ? 'Niên đại' : 'Phân mục',
      show: Boolean(resolvedTimeLabel),
    },
    {
      icon: Layers,
      value: period.children.length.toLocaleString('vi-VN'),
      label: 'Giai đoạn con',
      show: period.children.length > 0,
    },
    {
      icon: Compass,
      value: curatedCount.toLocaleString('vi-VN'),
      label: 'Mốc biên niên',
      show: curatedCount > 0,
    },
    {
      icon: BookOpen,
      value: archiveCount.toLocaleString('vi-VN'),
      label: 'Tư liệu giai đoạn',
      show: archiveCount > 0,
    },
    {
      icon: FolderTree,
      value: categoryCount.toLocaleString('vi-VN'),
      label: 'Chuyên mục',
      show: categoryCount > 1 && period.children.length === 0,
    },
  ].filter((s) => s.show);

  return (
    <div className="pd-app">
      <Header activeTab="timeline" />
      <main>
        <section className="pd-hero">
          {period.coverImageUrl && (
            <RemoteImage src={period.coverImageUrl} alt="" className="pd-hero-img" />
          )}
          <div className="pd-hero-shade" />
          <div className="pd-container pd-hero-inner">
            <nav className="pd-crumbs" aria-label="Đường dẫn">
              <Link href="/">Trang chủ</Link>
              <span>›</span>
              <Link href={PERIOD_ROUTES.TIMELINE}>Dòng thời gian</Link>
              {period.parent && (
                <>
                  <span>›</span>
                  <Link href={PERIOD_ROUTES.PERIOD(period.parent.slug)}>
                    {shortPeriodName(period.parent.name)}
                  </Link>
                </>
              )}
            </nav>
            <div className="pd-hero-badges">
              <span>{period.parent ? 'Giai đoạn' : 'Thời kỳ'}</span>
            </div>
            <h1>{shortPeriodName(period.name)}</h1>
            {resolvedTimeLabel && <p className="pd-hero-years">{resolvedTimeLabel}</p>}
            {period.description && <p className="pd-hero-desc">{period.description}</p>}
            <div className="pd-hero-ctas">
              <a href={`#${PeriodSectionId.EVENTS}`} className="pd-btn pd-btn-primary">
                Khám phá tư liệu <ArrowRight size={16} />
              </a>
              {period.topicId ? (
                <>
                  <Link
                    href={EcosystemBridgeFacade.curriculumByTopic(period.topicId)}
                    className="pd-btn pd-btn-ghost"
                  >
                    <BookOpen size={16} /> Bài học giai đoạn
                  </Link>
                  <Link
                    href={EcosystemBridgeFacade.practiceByTopic(
                      period.topicId,
                      PERIOD_ROUTES.PERIOD(period.slug),
                    )}
                    className="pd-btn pd-btn-ghost"
                  >
                    <HelpCircle size={16} /> Luyện đề giai đoạn
                  </Link>
                </>
              ) : (
                <Link href={PERIOD_ROUTES.TIMELINE} className="pd-btn pd-btn-ghost">
                  <Compass size={16} /> Mở Dòng thời gian
                </Link>
              )}
              <Link
                href={PUBLIC_ROUTES.CONCEPT_CANVAS_EXPLORE(shortPeriodName(period.name))}
                className="pd-btn pd-btn-ai"
              >
                <Sparkles size={16} /> Khám phá trên Canvas AI
              </Link>
            </div>
          </div>
        </section>

        <div
          className="pd-container pd-stats"
          style={{ gridTemplateColumns: `repeat(${Math.max(1, stats.length)}, minmax(0, 1fr))` }}
        >
          {stats.map((s) => (
            <div key={s.label}>
              <s.icon size={18} />
              <strong>{s.value}</strong>
              <small>{s.label}</small>
            </div>
          ))}
        </div>

        <SameTopicTimelineStrip
          timelines={period.siblingTimelines}
          currentTimeline={{
            id: period.id,
            slug: period.slug,
            title: period.name,
            displayOrder: period.displayOrder,
          }}
        />

        <div className="pd-container pd-layout">
          <aside className="pd-sidebar" aria-label="Mục trong trang">
            <span className="pd-sidebar-label">Trong trang này</span>
            <ol>
              {sections.map((s) => {
                const hasSub = s.id === PeriodSectionId.STAGES && period.children.length > 0;
                const open = hasSub && (toggled[s.id] ?? active === s.id);
                return (
                  <li key={s.id}>
                    <div className="pd-sidebar-row">
                      <a href={`#${s.id}`} className={active === s.id ? 'active' : ''}>
                        {s.label}
                      </a>
                      {hasSub && (
                        <button
                          type="button"
                          className={`pd-sidebar-toggle ${open ? 'open' : ''}`}
                          aria-expanded={open}
                          aria-label={open ? `Thu gọn ${s.label}` : `Mở danh sách ${s.label}`}
                          onClick={() => setToggled((t) => ({ ...t, [s.id]: !open }))}
                        >
                          <ChevronDown size={15} />
                        </button>
                      )}
                    </div>
                    {open && s.id === PeriodSectionId.STAGES && (
                      <ol className="pd-sidebar-sub">
                        {period.children.map((c) => (
                          <li key={c.id}>
                            <a href={`#stage-${c.id}`}>
                              {c.timeLabel && <small>{c.timeLabel}</small>}
                              {shortPeriodName(c.name)}
                            </a>
                          </li>
                        ))}
                      </ol>
                    )}
                  </li>
                );
              })}
            </ol>
          </aside>

          <div className="pd-body">
            <section id={PeriodSectionId.OVERVIEW} className="pd-section">
              <SectionHead
                id={PeriodSectionId.OVERVIEW}
                title="Tổng quan trên trục thời gian"
                subtitle="Phân bổ các giai đoạn và mật độ tư liệu lịch sử theo dòng niên đại"
              />
              <TimeRuler period={period} onPickStage={scrollToStage} />
              <p className="pd-hint">
                {period.children.length > 0
                  ? 'Mỗi dải màu là một giai đoạn, mỗi chấm là cụm mốc & bài viết — bấm để di chuyển nhanh.'
                  : 'Mỗi chấm trên trục là một cụm mốc lịch sử tiêu biểu — bấm để di chuyển nhanh tới tư liệu tương ứng.'}
              </p>
            </section>

            {hasMapData && (
              <section id={PeriodSectionId.MAP} className="pd-section">
                <SectionHead
                  id={PeriodSectionId.MAP}
                  title={
                    mapPins.length > 0
                      ? `Bản đồ địa danh (${mapPins.length})`
                      : 'Bản đồ lãnh thổ'
                  }
                  subtitle="Các địa điểm, ranh giới lãnh thổ và tuyến hành quân gắn trực tiếp với dòng thời gian này"
                />
                <PeriodMapSection
                  periodTitle={shortPeriodName(period.name)}
                  mapPins={mapPins}
                  mapTerritories={mapTerritories}
                  mapRoutes={mapRoutes}
                />
              </section>
            )}

            {period.children.length > 0 && (
              <section id={PeriodSectionId.STAGES} className="pd-section">
                <SectionHead
                  id={PeriodSectionId.STAGES}
                  title={`Các giai đoạn trực thuộc (${period.children.length})`}
                  subtitle="Phân chia các chặng phát triển và bước ngoặt lịch sử trong thời kỳ"
                />
                <ol className="pd-stages">
                  {period.children.map((c, i) => (
                    <li key={c.id} id={`stage-${c.id}`} className={`tone-${i % 4}`}>
                      <span className="pd-stage-no">{String(i + 1).padStart(2, '0')}</span>
                      <div>
                        <h3>{shortPeriodName(c.name)}</h3>
                        {c.timeLabel && <span className="pd-stage-years">{c.timeLabel}</span>}
                        {c.description && <p>{c.description}</p>}
                        <div className="pd-stage-foot">
                          <span>{c.eventCount.toLocaleString('vi-VN')} mốc &amp; bài viết</span>
                          <div className="pd-stage-actions">
                            <Link
                              href={PUBLIC_ROUTES.CONCEPT_CANVAS_EXPLORE(shortPeriodName(c.name))}
                              className="pd-stage-ai-link"
                              title={`Khám phá "${shortPeriodName(c.name)}" trên Canvas AI`}
                            >
                              <Sparkles size={13} /> Canvas AI
                            </Link>
                            <Link href={PERIOD_ROUTES.PERIOD(c.slug)}>
                              Xem chi tiết <ArrowRight size={14} />
                            </Link>
                          </div>
                        </div>
                      </div>
                    </li>
                  ))}
                </ol>
              </section>
            )}

            <section id={PeriodSectionId.EVENTS} className="pd-section">
              <SectionHead
                id={PeriodSectionId.EVENTS}
                title="Dòng mốc biên niên & Kho tư liệu"
                subtitle="Tách riêng các mốc biên niên chính thức và toàn bộ kho bài viết tra cứu thuộc giai đoạn"
              />
              <EventStream period={period} />
            </section>

            {hasConcurrent && (
              <section id={PeriodSectionId.CONCURRENT} className="pd-section">
                <SectionHead
                  id={PeriodSectionId.CONCURRENT}
                  title={
                    isChronologicalLabel && concurrentYears
                      ? `Thời kỳ song song (${concurrentYears})`
                      : 'Thời kỳ song song'
                  }
                  subtitle="Đối chiếu các giai đoạn lịch sử Việt Nam ⇄ Thế giới diễn ra đồng thời"
                />
                <div className="pd-concurrent-grid">
                  {period.concurrentPeriods.map((p) => (
                    <Link
                      key={p.id}
                      href={PERIOD_ROUTES.PERIOD(p.slug)}
                      className="pd-concurrent-card"
                    >
                      <div className="pd-concurrent-card-body">
                        {p.timeLabel && <small className="pd-concurrent-years">{p.timeLabel}</small>}
                        <strong>{shortPeriodName(p.name)}</strong>
                        {p.description && <p>{p.description}</p>}
                      </div>
                      <span className="pd-concurrent-go">
                        Khám phá <ArrowRight size={14} />
                      </span>
                    </Link>
                  ))}
                </div>
              </section>
            )}

            <StudyNextStepsCard
              title={shortPeriodName(period.name)}
              currentPath={PERIOD_ROUTES.PERIOD(period.slug)}
              topicId={period.topicId}
              sourceKind="article"
            />

            {(siblings.prev || siblings.next) && (
              <nav className="pd-pager" aria-label="Thời kỳ liền kề">
                {siblings.prev ? (
                  <Link href={PERIOD_ROUTES.PERIOD(siblings.prev.slug)}>
                    <ArrowLeft size={16} />
                    <span>
                      <small>Trước đó</small>
                      {shortPeriodName(siblings.prev.name)}
                    </span>
                  </Link>
                ) : (
                  <span />
                )}
                {siblings.next && (
                  <Link href={PERIOD_ROUTES.PERIOD(siblings.next.slug)} className="next">
                    <span>
                      <small>Tiếp theo</small>
                      {shortPeriodName(siblings.next.name)}
                    </span>
                    <ArrowRight size={16} />
                  </Link>
                )}
              </nav>
            )}
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
