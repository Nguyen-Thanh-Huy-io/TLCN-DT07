'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Layers3, GraduationCap, BookOpen, Check, Layers, Lightbulb, X, Globe2, History, ShieldCheck, FolderTree, Clock3, Sparkles } from 'lucide-react';
import { LANDING_ROUTES, type LandingCategoryShowcase, type LandingCuriosityPrompt, type LandingEra, type LandingStats, type LandingCourse, type LandingQuiz } from '../landing.adapter';
import { HlBadge, HlButton, SectionHead, HlCover, Reveal, HlProgress, cn } from './LandingTopSections';
import { RemoteImage } from '@/components/common/CommonUi';
import { useLessonProgress } from '@/features/public-curriculum/components/hub/LessonQuizIslands';
import { useAuthSession } from '@/services/auth/use-auth-session';

// === CategoryShowcaseSection ===
function initials(name: string): string {
  const words = name.split(/\s+/).filter(Boolean);
  return words.length > 1 ? `${words[0][0]}${words[words.length - 1][0]}` : name.slice(0, 2);
}

export function CategoryShowcaseSection({ showcases }: { showcases: LandingCategoryShowcase[] }) {
  const [selectedSlug, setSelectedSlug] = useState<string>(showcases[0]?.slug ?? '');
  if (showcases.length === 0) return null;

  const active = showcases.find((s) => s.slug === selectedSlug) ?? showcases[0];

  return (
    <section className="hl-section hl-entities-section" id="categories-showcase">
      <div className="hl-container">
        <SectionHead
          eyebrow="Bộ sưu tập tuyển chọn"
          title="Khám phá theo chuyên mục lịch sử"
          description="Hệ thống bài viết chuyên sâu được phân loại động theo từng chuyên mục trong thư viện HISGO."
          action={
            <HlButton href={active.href} variant="ghost">
              Tất cả {active.name}
              <ArrowRight />
            </HlButton>
          }
        />
        <div className="hl-tabs" role="tablist" aria-label="Chuyên mục lịch sử">
          {showcases.map((cat) => (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={cat.slug === active.slug}
              className={cat.slug === active.slug ? 'active' : ''}
              onClick={() => setSelectedSlug(cat.slug)}
            >
              <span>{cat.name}</span>
              <span className="hl-tab-count">{cat.articleCount.toLocaleString('vi-VN')}</span>
            </button>
          ))}
        </div>
        <AnimatePresence mode="wait">
          <motion.div
            className="hl-figure-grid"
            key={active.slug}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            {active.articles.map((article) => (
              <article className="hl-figure-card" key={article.id}>
                <Link href={article.href} className="hl-catalog-media">
                  {article.imageUrl ? (
                    <RemoteImage src={article.imageUrl} alt={article.title} />
                  ) : (
                    <div className="hl-catalog-monogram" aria-hidden="true">
                      <span>{initials(article.title)}</span>
                    </div>
                  )}
                </Link>
                <div className="hl-catalog-body">
                  {(article.dateLabel || article.categoryName) && (
                    <div className="hl-catalog-meta">
                      {article.dateLabel && <HlBadge>{article.dateLabel}</HlBadge>}
                      {article.categoryName && <span>{article.categoryName}</span>}
                    </div>
                  )}
                  <h3>
                    <Link href={article.href}>{article.title}</Link>
                  </h3>
                  {article.summary && <p className="hl-catalog-summary">{article.summary}</p>}
                </div>
                <div className="hl-figure-foot">
                  <span>
                    <Layers3 />
                    {active.name}
                  </span>
                  <Link href={article.href}>
                    Đọc tư liệu
                    <ArrowRight />
                  </Link>
                </div>
              </article>
            ))}
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
}

function CuriosityPromptStrip({ prompts }: { prompts: LandingCuriosityPrompt[] }) {
  if (prompts.length === 0) return null;
  return (
    <div className="hl-curiosity-strip">
      <div className="hl-curiosity-head">
        <span>
          <Sparkles size={14} />
          Khơi gợi khám phá
        </span>
        <small>Chọn một gợi ý để mở trực tiếp tư liệu hoặc bản đồ tương tác</small>
      </div>
      <div className="hl-curiosity-grid">
        {prompts.map((prompt, idx) => (
          <Reveal key={prompt.id} delay={idx * 0.05}>
            <Link href={prompt.href} className="hl-curiosity-card h-full">
              <small>{prompt.topicLabel}</small>
              <p>{prompt.question}</p>
              <span className="hl-curiosity-action">
                Khám phá
                <ArrowRight />
              </span>
            </Link>
          </Reveal>
        ))}
      </div>
    </div>
  );
}

// === ExploreSections.tsx ===
const PILLAR_ASSETS = {
  TIMELINE: '/assets/hero-cover.jpg',
  CATEGORY_PRIMARY: '/assets/citadel.jpg',
  CATEGORY_SECONDARY: '/assets/chapters/nhan-vat-lich-su.jpg',
  CURRICULUM: '/assets/temple.jpg',
} as const;

export function CorePillars({
  stats,
  showcases,
  prompts = [],
}: {
  stats: LandingStats;
  showcases: LandingCategoryShowcase[];
  prompts?: LandingCuriosityPrompt[];
}) {
  const firstCat = showcases[0];
  const secondCat = showcases[1];
  const pillars = [
    {
      no: '01',
      title: 'Dòng thời gian Đa tầng',
      text: 'Duyệt ngang & dọc, khám phá các mốc lịch sử trong cùng lát cắt thời gian.',
      href: LANDING_ROUTES.TIMELINE,
      meta: `${stats.events.toLocaleString('vi-VN')} mốc sự kiện`,
      image: PILLAR_ASSETS.TIMELINE,
    },
    {
      no: '02',
      title: firstCat ? firstCat.name : 'Thư viện Bài viết',
      text: firstCat?.description ?? 'Hệ thống bài viết chuyên sâu được biên tập và liên kết theo dòng lịch sử.',
      href: firstCat ? firstCat.href : LANDING_ROUTES.ARTICLES,
      meta: firstCat
        ? `${firstCat.articleCount.toLocaleString('vi-VN')} bài viết`
        : `${stats.articles.toLocaleString('vi-VN')} bài viết`,
      image: PILLAR_ASSETS.CATEGORY_PRIMARY,
    },
    {
      no: '03',
      title: secondCat ? secondCat.name : 'Khám phá Chuyên mục',
      text: secondCat?.description ?? 'Tra cứu linh hoạt theo từng chuyên mục và chủ đề lịch sử trong thư viện.',
      href: secondCat ? secondCat.href : LANDING_ROUTES.ARTICLES,
      meta: secondCat
        ? `${secondCat.articleCount.toLocaleString('vi-VN')} bài viết`
        : `${stats.categories.toLocaleString('vi-VN')} chuyên mục`,
      image: PILLAR_ASSETS.CATEGORY_SECONDARY,
    },
    {
      no: '04',
      title: 'Chương trình học',
      text: 'Lộ trình phân chương, bài đọc có trích dẫn nguồn và theo dõi tiến độ của riêng bạn.',
      href: LANDING_ROUTES.CURRICULUM,
      meta: `${stats.paths.toLocaleString('vi-VN')} lộ trình`,
      image: PILLAR_ASSETS.CURRICULUM,
    },
  ];

  return (
    <section className="hl-section hl-container">
      <SectionHead
        eyebrow="Kiến trúc khám phá"
        title="Bốn lối vào khám phá lịch sử"
        description="Hệ sinh thái HISGO với đa dạng góc nhìn, phù hợp nhịp học và sự tò mò của riêng bạn."
      />
      <div className="hl-pillar-grid">
        {pillars.map((p, idx) => (
          <Reveal key={p.title} delay={idx * 0.06}>
            <Link href={p.href} className="hl-pillar-card">
              <div className="hl-pillar-media">
                <Image
                  src={p.image}
                  alt=""
                  fill
                  sizes="(max-width: 768px) 100vw, 180px"
                />
                <div className="hl-pillar-media-shade" aria-hidden="true" />
                <span className="hl-pillar-no">{p.no}</span>
              </div>
              <div className="hl-pillar-body">
                <div className="hl-pillar-top">
                  <span className="hl-pillar-meta">{p.meta}</span>
                  <span className="hl-pillar-arrow" aria-hidden="true">
                    <ArrowRight />
                  </span>
                </div>
                <h3>{p.title}</h3>
                <p>{p.text}</p>
              </div>
            </Link>
          </Reveal>
        ))}
      </div>
      <CuriosityPromptStrip prompts={prompts} />
    </section>
  );
}

function resolveEraGridClass(count: number): string {
  if (count === 3) return 'hl-era-grid hl-era-grid--3';
  if (count === 2 || count === 4) return 'hl-era-grid hl-era-grid--2';
  return 'hl-era-grid hl-era-grid--auto';
}

export function EraBento({ eras }: { eras: LandingEra[] }) {
  if (eras.length === 0) return null;
  const gridClass = resolveEraGridClass(eras.length);

  return (
    <section className="hl-section hl-era-section hl-section-museum-dark" id="explore">
      <div className="hl-container">
        <SectionHead
          eyebrow="Triển lãm thời kỳ"
          title={`Hành trình qua ${eras.length} kỷ nguyên lịch sử`}
          description="Việt Nam và thế giới, mỗi thời kỳ là một lớp ký ức với sự kiện, con người và không gian đan cài."
          action={
            <HlButton href={LANDING_ROUTES.TIMELINE} variant="ghost">
              Xem toàn bộ niên biểu
              <ArrowRight />
            </HlButton>
          }
        />
        <div className={gridClass}>
          {eras.map((era, idx) => (
            <Reveal key={era.id} className="hl-era-item" delay={idx * 0.07}>
              <Link className="hl-era-card" href={era.href}>
                <div className="hl-era-media">
                  <HlCover src={era.imageUrl} alt="" fallbackText={era.name} />
                  <div className="hl-era-media-tint" aria-hidden="true" />
                  <span className="hl-era-arrow" aria-hidden="true">
                    <ArrowRight />
                  </span>
                </div>
                <div className="hl-era-body">
                  {era.years && <p className="hl-era-years">{era.years}</p>}
                  <h3>{era.name}</h3>
                  {era.subEras.length > 0 && (
                    <div className="hl-suberas">
                      {era.subEras.map((s) => (
                        <span key={s}>{s}</span>
                      ))}
                    </div>
                  )}
                  <div className="hl-era-foot">
                    <span>
                      {era.eventCount.toLocaleString('vi-VN')} sự kiện
                      {era.articleCount > 0 ? ` · ${era.articleCount.toLocaleString('vi-VN')} bài viết` : ''}
                    </span>
                    <span className="hl-era-cta">
                      Khám phá
                      <ArrowRight />
                    </span>
                  </div>
                </div>
              </Link>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

// === LearningQuiz.tsx ===
export enum QuizOptionState {
  CORRECT = 'correct',
  WRONG = 'wrong',
  MUTED = 'muted',
}

function CourseCard({ course }: { course: LandingCourse }) {
  const { isEnrolled, isCompleted } = useLessonProgress();
  const enrolled = isEnrolled(course.id);
  const done = course.lessons.filter((l) => isCompleted(l.id)).length;
  const percent = course.lessons.length ? Math.round((done / course.lessons.length) * 100) : 0;
  return (
    <article className="hl-course-card">
      <div className="hl-course-media">
        <RemoteImage src={course.imageUrl} alt="" />
        {course.estimatedDurationLabel && (
          <span className="hl-course-duration">
            <Clock3 />
            {course.estimatedDurationLabel}
          </span>
        )}
      </div>
      <div className="hl-course-body">
        <HlBadge>{course.kind}</HlBadge>
        <h3>{course.title}</h3>
        <div className="hl-course-meta">
          <span>
            <Layers />
            {course.chapters} chương
          </span>
          <span>
            <BookOpen />
            {course.lessons.length} bài học
          </span>
        </div>
        <div className="hl-course-progress">
          <div>
            <span>{enrolled ? 'Tiến độ của bạn' : 'Miễn phí · cần đăng nhập'}</span>
            {enrolled && <strong>{percent}%</strong>}
          </div>
          <HlProgress value={enrolled ? percent : 0} />
        </div>
        <HlButton href={`${LANDING_ROUTES.CURRICULUM}?pathId=${encodeURIComponent(course.id)}`} variant={enrolled ? 'primary' : 'outline'}>
          {enrolled ? 'Vào lớp học' : 'Xem lộ trình'}
          <ArrowRight />
        </HlButton>
      </div>
    </article>
  );
}

function DailyQuiz({ quiz }: { quiz: LandingQuiz }) {
  const [answer, setAnswer] = useState<number | null>(null);
  const correct = answer === quiz.correctIndex;
  return (
    <aside className="hl-quiz-card">
      <div className="hl-quiz-head">
        <span>
          <Lightbulb />
        </span>
        <div>
          <small>Thử thách mỗi ngày</small>
          <h3>Câu hỏi hôm nay</h3>
        </div>
      </div>
      <p className="hl-quiz-question">{quiz.question}</p>
      <div className="hl-quiz-options">
        {quiz.options.map((option, i) => {
          const state =
            answer === null
              ? ''
              : i === quiz.correctIndex
              ? QuizOptionState.CORRECT
              : i === answer
              ? QuizOptionState.WRONG
              : QuizOptionState.MUTED;
          return (
            <button type="button" className={state} disabled={answer !== null} key={option} onClick={() => setAnswer(i)}>
              <span>{String.fromCharCode(65 + i)}</span>
              {option}
              {state === QuizOptionState.CORRECT && <Check />}
              {state === QuizOptionState.WRONG && <X />}
            </button>
          );
        })}
      </div>
      <AnimatePresence>
        {answer !== null && (
          <motion.div
            className={cn('hl-quiz-result', correct ? 'success' : 'error')}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
          >
            <strong>{correct ? 'Chính xác!' : `Chưa đúng: đáp án là ${quiz.options[quiz.correctIndex]}.`}</strong>
            {quiz.explanation && <p>{quiz.explanation}</p>}
            <Link href={quiz.href}>
              Đọc sự kiện <ArrowRight />
            </Link>
          </motion.div>
        )}
      </AnimatePresence>
      <div className="hl-quiz-footer">
        <span>Câu hỏi đổi mỗi ngày</span>
        <button type="button" onClick={() => setAnswer(null)} disabled={answer === null}>
          Làm lại
        </button>
      </div>
    </aside>
  );
}

export function LearningQuiz({ courses, quiz }: { courses: LandingCourse[]; quiz: LandingQuiz | null }) {
  if (courses.length === 0 && !quiz) return null;
  return (
    <section className="hl-section hl-container">
      <SectionHead
        eyebrow="Hành trình học tập"
        title="Lộ trình học tập dành riêng cho bạn"
        description="Học theo chương trình có cấu trúc, kiểm tra kiến thức ngay sau mỗi chặng để nhớ lâu hơn."
        action={
          <HlButton href={LANDING_ROUTES.CURRICULUM} variant="ghost">
            Tất cả lộ trình
            <ArrowRight />
          </HlButton>
        }
      />
      <Reveal className={cn('hl-learning-grid', !quiz && 'no-quiz')}>
        <div className="hl-course-list">
          {courses.map((c) => (
            <CourseCard key={c.id} course={c} />
          ))}
        </div>
        {quiz && <DailyQuiz quiz={quiz} />}
      </Reveal>
    </section>
  );
}

// === JoinBanner.tsx ===
const BENEFITS = [
  'Đăng ký lộ trình học miễn phí',
  'Lưu tiến độ từng bài trên mọi thiết bị',
  'Đọc trọn bài học kèm nguồn tư liệu',
];

export function JoinBanner() {
  const user = useAuthSession();
  return (
    <section className="hl-section hl-container">
      <Reveal className="hl-join">
        <div className="hl-join-grid">
          <div className="hl-join-copy">
            <span className="hl-join-icon">
              <Globe2 />
            </span>
            <HlBadge>Việt Nam trong dòng chảy thế giới</HlBadge>
            <h2>
              Đừng chỉ đọc lịch sử.
              <br />
              <em>Hãy đi cùng nó.</em>
            </h2>
            <p>
              Từ Văn Lang đến thế giới hiện đại: học theo lộ trình, kết nối mốc sự kiện, nhân vật và hiểu vì sao
              mỗi bước ngoặt xảy ra đúng lúc ấy.
            </p>
            <div className="hl-join-proof">
              <ShieldCheck />
              <span>
                <strong>Nội dung được biên tập &amp; duyệt bởi hai người</strong>
                <small>Mỗi bài học đều qua biên tập viên và người duyệt độc lập.</small>
              </span>
            </div>
          </div>
          <div className="hl-join-card">
            {user ? (
              <>
                <h3>Chào mừng trở lại, {user.username}</h3>
                <p>Tiếp tục lộ trình đang học hoặc tìm một thời kỳ mới để khám phá.</p>
                <HlButton href={LANDING_ROUTES.ACCOUNT_LEARNING} variant="gold">
                  Lộ trình của tôi <ArrowRight />
                </HlButton>
                <HlButton href={LANDING_ROUTES.CURRICULUM} variant="outline" className="hl-join-secondary">
                  Khám phá lộ trình khác
                </HlButton>
              </>
            ) : (
              <>
                <h3>Tài khoản miễn phí mang lại cho bạn</h3>
                <ul>
                  {BENEFITS.map((b) => (
                    <li key={b}>
                      <span>
                        <Check />
                      </span>
                      {b}
                    </li>
                  ))}
                </ul>
                <HlButton href={LANDING_ROUTES.REGISTER} variant="gold">
                  Tạo tài khoản miễn phí <ArrowRight />
                </HlButton>
                <HlButton href={LANDING_ROUTES.LOGIN_REDIRECT_HOME} variant="outline" className="hl-join-secondary">
                  Tôi đã có tài khoản
                </HlButton>
              </>
            )}
          </div>
        </div>
      </Reveal>
    </section>
  );
}

export function StatsStrip({ stats }: { stats: LandingStats }) {
  const items = [
    { icon: History, value: stats.events, label: 'Mốc sự kiện' },
    { icon: BookOpen, value: stats.articles, label: 'Bài viết lịch sử' },
    { icon: FolderTree, value: stats.categories, label: 'Chuyên mục' },
    { icon: GraduationCap, value: stats.paths, label: 'Lộ trình học' },
  ];
  return (
    <div className="hl-stats-strip">
      <div className="hl-container hl-stats-grid">
        {items.map((s) => (
          <div key={s.label}>
            <span>
              <s.icon />
            </span>
            <div>
              <strong>{s.value.toLocaleString('vi-VN')}</strong>
              <small>{s.label}</small>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
