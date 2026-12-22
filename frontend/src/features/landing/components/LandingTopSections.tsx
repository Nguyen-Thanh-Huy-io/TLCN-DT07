'use client';

import { useState, useMemo, type ReactNode } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { RemoteImage } from '@/components/common/CommonUi';
import { ArrowRight, ChevronLeft, ChevronRight, Compass, Play, Search, Sparkles, BookOpen, CheckCircle2, Clock3, UserRound, Zap } from 'lucide-react';
import { LANDING_ROUTES, type LandingSpotlight, type LandingStats, type LandingCourse } from '../landing.adapter';
import { useLessonProgress } from '@/features/public-curriculum/components/hub/LessonQuizIslands';
import { PUBLIC_CURRICULUM_ROUTES } from '@/features/public-curriculum/facades/usePublicCurriculumFacade';

// === LandingUi.tsx ===
export const cn = (...classes: Array<string | false | null | undefined>) => classes.filter(Boolean).join(' ');

type ButtonVariant = 'primary' | 'outline' | 'ghost' | 'gold' | 'hero-outline';

export function HlButton({
  children,
  variant = 'primary',
  className,
  onClick,
  type = 'button',
  disabled,
  href,
}: {
  children: ReactNode;
  variant?: ButtonVariant;
  className?: string;
  onClick?: () => void;
  type?: 'button' | 'submit';
  disabled?: boolean;
  href?: string;
}) {
  const cls = cn('hl-button', `hl-button-${variant}`, className);
  if (href) {
    return (
      <Link className={cls} href={href}>
        {children}
      </Link>
    );
  }
  return (
    <button className={cls} onClick={onClick} type={type} disabled={disabled}>
      {children}
    </button>
  );
}

export function HlBadge({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn('hl-badge', className)}>{children}</span>;
}

export function HlProgress({ value, className }: { value: number; className?: string }) {
  return (
    <div className={cn('hl-progress-track', className)}>
      <span className="hl-progress-bar" style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

export function SectionHead({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="hl-section-head">
      <div>
        {eyebrow && (
          <div className="hl-eyebrow">
            <span />
            {eyebrow}
          </div>
        )}
        <h2>{title}</h2>
        {description && <p>{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function Reveal({
  children,
  className = '',
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const shouldReduceMotion = useReducedMotion();
  if (shouldReduceMotion) {
    return <div className={className}>{children}</div>;
  }
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.55, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

/** Ảnh có fallback: thiếu ảnh thì hiện nền chuyển sắc + chữ trang trí thay vì ảnh không liên quan. */
export function HlCover({ src, alt, fallbackText }: { src: string | null; alt: string; fallbackText: string }) {
  if (src) return <RemoteImage src={src} alt={alt} />;
  return (
    <div className="hl-cover-fallback" aria-hidden="true">
      <span>{fallbackText}</span>
    </div>
  );
}

// === LandingHeroCover.tsx ===
const HERO_FALLBACK_COVER_IMAGE = '/assets/hero-cover.jpg';
const HERO_MUSEUM_MILESTONES = [
  { year: '938', label: 'Chiến thắng Bạch Đằng' },
  { year: '1010', label: 'Chiếu dời đô' },
  { year: '1428', label: 'Bình Ngô đại cáo' },
] as const;

/** Khung trưng bày mặc định khi chưa có dữ liệu "Tâm điểm lịch sử", giữ chất bảo tàng trang trọng. */
function LandingHeroCover() {
  return (
    <motion.div
      className="hl-hero-cover"
      initial={{ opacity: 0, x: 24 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.7, delay: 0.1 }}
      aria-hidden="true"
    >
      <div className="hl-hero-cover-frame">
        <Image
          src={HERO_FALLBACK_COVER_IMAGE}
          alt=""
          fill
          priority
          sizes="(max-width: 1024px) 100vw, 48vw"
          className="hl-hero-cover-img"
        />
        <div className="hl-hero-cover-shade" />
        <div className="hl-hero-cover-caption">
          <span>Triển lãm nghìn năm</span>
          <strong>Dựng nước &amp; Giữ nước</strong>
        </div>
        <div className="hl-hero-cover-milestones">
          {HERO_MUSEUM_MILESTONES.map((milestone) => (
            <div key={milestone.year} className="hl-hero-cover-milestone">
              <strong>{milestone.year}</strong>
              <span>{milestone.label}</span>
            </div>
          ))}
        </div>
      </div>
    </motion.div>
  );
}

// === LandingHero.tsx ===
export function LandingHero({
  spotlights,
  stats,
  suggestions,
  openSearch,
}: {
  spotlights: LandingSpotlight[];
  stats: LandingStats;
  suggestions: Array<{ label: string; href: string }>;
  openSearch: () => void;
}) {
  const [slide, setSlide] = useState(0);
  const item = spotlights[slide];
  const change = (delta: number) => setSlide((s) => (s + delta + spotlights.length) % spotlights.length);

  return (
    <section className="hl-hero" id="top">
      <div className="hl-hero-backdrop" aria-hidden="true">
        {item?.imageUrl ? (
          <RemoteImage src={item.imageUrl} alt="" />
        ) : (
          <Image
            src={HERO_FALLBACK_COVER_IMAGE}
            alt=""
            fill
            priority
            sizes="100vw"
            className="object-cover"
          />
        )}
      </div>
      <div className="hl-hero-scrim" aria-hidden="true" />

      <div className="hl-container hl-hero-grid">
        <motion.div
          className="hl-hero-copy"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          <div className="hl-eyebrow hl-eyebrow--hero">
            <span />
            Bảo tàng Tri thức Lịch sử số
          </div>
          <h1 className="hl-hero-title">
            <span>Chạm vào quá khứ.</span>
            <em>Hiểu sâu hiện tại.</em>
          </h1>
          <p>
            Khám phá dòng chảy lịch sử Việt Nam và thế giới qua niên biểu đa tầng, những nhân vật làm nên thời
            đại và các lộ trình học có cấu trúc.
          </p>
          <button className="hl-hero-search" onClick={openSearch} type="button">
            <Search />
            <span>Tìm kiếm sự kiện, nhân vật, thời kỳ, năm...</span>
            <kbd>Ctrl K</kbd>
          </button>
          {suggestions.length > 0 && (
            <div className="hl-suggestions">
              <span>Gợi ý:</span>
              {suggestions.map((s) => (
                <Link key={s.href} href={s.href}>
                  #{s.label}
                </Link>
              ))}
            </div>
          )}
          <div className="hl-hero-ctas">
            <HlButton href={LANDING_ROUTES.TIMELINE} variant="gold">
              <Compass />
              Khám phá Dòng thời gian
              <ArrowRight />
            </HlButton>
            <HlButton href={LANDING_ROUTES.CURRICULUM} variant="hero-outline">
              <Play />
              Bắt đầu lộ trình học
            </HlButton>
          </div>
          <div className="hl-trust-row">
            <span>
              <strong>
                {stats.events.toLocaleString('vi-VN')} mốc sự kiện · {stats.articles.toLocaleString('vi-VN')} bài viết ·{' '}
                {stats.categories.toLocaleString('vi-VN')} chuyên mục
              </strong>
              <br />
              được biên tập hai lớp và liên kết trực quan theo dòng lịch sử
            </span>
          </div>
        </motion.div>

        {!item && <LandingHeroCover />}
        {item && (
          <motion.div
            className="hl-spotlight-shell"
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.65, delay: 0.1 }}
          >
            <div className="hl-spotlight-top">
              <p className="hl-spotlight-heading">
                <Sparkles size={14} />
                Tâm điểm lịch sử
              </p>
              {spotlights.length > 1 && (
                <span className="hl-spotlight-counter">
                  {String(slide + 1).padStart(2, '0')} / {String(spotlights.length).padStart(2, '0')}
                </span>
              )}
            </div>
            <AnimatePresence mode="wait">
              <motion.article
                key={item.id}
                className="hl-spotlight-card"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.28 }}
              >
                <HlCover src={item.imageUrl} alt={item.title} fallbackText={item.yearLabel} />
                <div className="hl-spotlight-overlay" />
                <div className="hl-spotlight-year">
                  <strong>{item.yearLabel}</strong>
                  <span>{item.era}</span>
                </div>
                <div className="hl-spotlight-content">
                  <h3>{item.title}</h3>
                  <p>{item.summary}</p>
                  {item.relatedTitles.length > 0 && (
                    <div className="hl-spotlight-figures">
                      <span>Liên quan:</span>
                      {item.relatedTitles.map((title) => (
                        <HlBadge key={title}>{title}</HlBadge>
                      ))}
                    </div>
                  )}
                  <Link href={item.href}>
                    Đọc diễn biến chi tiết <ArrowRight />
                  </Link>
                </div>
              </motion.article>
            </AnimatePresence>
            {spotlights.length > 1 && (
              <div className="hl-spotlight-nav">
                <div className="hl-dots">
                  {spotlights.map((s, i) => (
                    <button
                      type="button"
                      aria-label={`Chuyển đến mục ${i + 1}`}
                      className={i === slide ? 'active' : ''}
                      key={s.id}
                      onClick={() => setSlide(i)}
                    />
                  ))}
                </div>
                <div>
                  <button type="button" onClick={() => change(-1)} aria-label="Trước">
                    <ChevronLeft />
                  </button>
                  <button type="button" onClick={() => change(1)} aria-label="Sau">
                    <ChevronRight />
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        )}
      </div>
    </section>
  );
}

// === ResumeBar.tsx ===
function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 11) return 'Chào buổi sáng';
  if (hour < 18) return 'Chào buổi chiều';
  return 'Chào buổi tối';
}

/** Thanh "tiếp tục học" — dữ liệu tiến độ thật của người học; khách thấy lời mời tạo tài khoản. */
export function ResumeBar({ courses }: { courses: LandingCourse[] }) {
  const { user, loggedIn, ready, completedIds, enrolledPathIds, isCompleted } = useLessonProgress();

  if (user === undefined) return <section className="hl-container hl-resume-wrap" aria-hidden="true" />;

  if (!loggedIn) {
    return (
      <section className="hl-container hl-resume-wrap">
        <Reveal className="hl-resume-bar hl-resume-guest">
          <div className="hl-resume-title">
            <span>
              <Zap />
            </span>
            <div>
              <small>Học miễn phí</small>
              <h3>Tạo tài khoản để lưu tiến độ và đăng ký lộ trình</h3>
            </div>
          </div>
          <div className="hl-resume-guest-actions">
            <HlButton href={LANDING_ROUTES.REGISTER}>
              Đăng ký miễn phí <ArrowRight />
            </HlButton>
            <HlButton href={LANDING_ROUTES.LOGIN_REDIRECT_HOME} variant="outline">
              Đăng nhập
            </HlButton>
          </div>
        </Reveal>
      </section>
    );
  }

  const enrolled = courses.filter((c) => enrolledPathIds.includes(c.id));
  const current = enrolled.find((c) => c.lessons.some((l) => !isCompleted(l.id))) ?? enrolled[0];
  const done = current ? current.lessons.filter((l) => isCompleted(l.id)).length : 0;
  const percent = current?.lessons.length ? Math.round((done / current.lessons.length) * 100) : 0;
  const next = current?.lessons.find((l) => !isCompleted(l.id)) ?? current?.lessons[0];

  return (
    <section className="hl-container hl-resume-wrap">
      <Reveal className="hl-resume-bar">
        <div className="hl-resume-title">
          <span>
            <Zap />
          </span>
          <div>
            <small>
              {greeting()}, {user?.username}
            </small>
            <h3>Tiếp tục hành trình của bạn</h3>
          </div>
          <HlBadge>
            <CheckCircle2 />
            {completedIds.length} bài đã học
          </HlBadge>
        </div>
        <div className="hl-resume-items">
          <div className="hl-resume-item">
            <span className="hl-resume-icon">
              <BookOpen />
            </span>
            {!ready ? (
              <div className="hl-resume-skeleton" />
            ) : current ? (
              <>
                <div>
                  <small>Lộ trình đang học</small>
                  <strong>{current.title}</strong>
                  <HlProgress value={percent} />
                  <em>
                    {done}/{current.lessons.length} bài · {percent}% hoàn thành
                  </em>
                </div>
                {next && (
                  <HlButton href={PUBLIC_CURRICULUM_ROUTES.LESSON_DETAIL(next.slug, current.id)}>
                    {done ? 'Học tiếp' : 'Bắt đầu'}
                    <ArrowRight />
                  </HlButton>
                )}
              </>
            ) : (
              <>
                <div>
                  <small>Chưa có lộ trình</small>
                  <strong>Chọn một lộ trình để bắt đầu</strong>
                  <p>Đăng ký miễn phí, học theo từng chương</p>
                </div>
                <HlButton href={LANDING_ROUTES.CURRICULUM}>
                  Xem lộ trình <ArrowRight />
                </HlButton>
              </>
            )}
          </div>
          <Link className="hl-resume-item compact" href={LANDING_ROUTES.TIMELINE}>
            <span className="hl-resume-icon">
              <Clock3 />
            </span>
            <div>
              <small>Tra cứu nhanh</small>
              <strong>Dòng thời gian đa tầng</strong>
              <p>Lọc theo thời kỳ, chuyên mục &amp; thẻ</p>
            </div>
            <ArrowRight />
          </Link>
          <Link className="hl-resume-item compact" href={LANDING_ROUTES.ACCOUNT_LEARNING}>
            <span className="hl-resume-icon">
              <UserRound />
            </span>
            <div>
              <small>Tài khoản của tôi</small>
              <strong>{enrolledPathIds.length} lộ trình đã đăng ký</strong>
              <p>Xem toàn bộ tiến độ học tập</p>
            </div>
            <ArrowRight />
          </Link>
        </div>
      </Reveal>
    </section>
  );
}

// === Merged from LandingView.tsx ===
import { openGlobalSearch } from '@/features/search/GlobalSearch';
import { Header } from '@/components/hisgo/Header';
import { Footer } from '@/components/hisgo/Footer';
import type { LandingData } from '../landing.adapter';
import { CorePillars, EraBento, CategoryShowcaseSection, LearningQuiz, JoinBanner, StatsStrip } from './LandingBottomSections';
import { LandingTimelineOverview } from './LandingTimelineOverview';
import {
  GuidedTourButton,
  TourButtonVariant,
} from '@/features/guided-tour/components/GuidedTourTrigger';
import { TourId } from '@/features/guided-tour/utils/tour.registry';
import '../landing.css';

export function LandingView({ data }: { data: LandingData }) {
  const suggestions = useMemo(() => {
    const eras = data.eras.slice(0, 3).map((era) => ({ label: era.name, href: era.href }));
    const featured = data.categoryShowcases
      .flatMap((c) => c.articles)
      .slice(0, 2)
      .map((a) => ({ label: a.title, href: a.href }));
    return [...eras, ...featured].slice(0, 5);
  }, [data.eras, data.categoryShowcases]);

  return (
    <div className="hl-app">
      <Header activeSectionId="explore" />
      <main className="relative">
        <div className="absolute right-4 top-4 z-20 sm:right-6 sm:top-5">
          <GuidedTourButton
            tourId={TourId.HOME}
            variant={TourButtonVariant.DARK_HERO}
          />
        </div>
        <LandingHero
          spotlights={data.spotlights}
          stats={data.stats}
          suggestions={suggestions}
          openSearch={openGlobalSearch}
        />
        <ResumeBar courses={data.courses} />
        <CorePillars
          stats={data.stats}
          showcases={data.categoryShowcases}
          prompts={data.curiosityPrompts}
        />
        <EraBento eras={data.eras} />
        <LandingTimelineOverview eras={data.timelineEras} />
        <CategoryShowcaseSection showcases={data.categoryShowcases} />
        <LearningQuiz courses={data.courses} quiz={data.quiz} />
        <JoinBanner />
      </main>
      <StatsStrip stats={data.stats} />
      <Footer />
    </div>
  );
}
