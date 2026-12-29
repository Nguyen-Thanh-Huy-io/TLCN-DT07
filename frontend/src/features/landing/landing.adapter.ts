import {
  fetchCategoryShowcases,
  fetchEvents,
  fetchPeriods,
  fetchPublicList,
  type PublicCategoryShowcaseDto,
  type PublicEventSummaryDto,
  type PublicPeriodDto,
} from '@/services/entities/landing.service';
import { type LearningPathItem, type LibraryLesson } from '@/services/entities/learner.service';
import { formatYear, shortPeriodName } from '@/features/search/search-index';
import { ContentStatus } from '@/constants/enums';
import { buildEraDataset, type Era } from '@/components/timeline/sk-adapter';

// === landing.types.ts ===
export interface LandingSpotlight {
  id: string;
  yearLabel: string;
  era: string;
  title: string;
  summary: string;
  imageUrl: string | null;
  relatedTitles: string[];
  href: string;
}

export interface LandingEra {
  id: string;
  name: string;
  years: string;
  subEras: string[];
  eventCount: number;
  articleCount: number;
  imageUrl: string | null;
  size: 'wide' | 'tall' | 'normal';
  href: string;
}

export interface LandingTimelineNode {
  id: string;
  year: number;
  yearLabel: string;
  title: string;
  summary: string;
  relatedLabel: string | null;
  href: string;
}

export interface LandingShowcaseArticle {
  id: string;
  title: string;
  summary: string | null;
  imageUrl: string | null;
  dateLabel: string | null;
  categoryName: string | null;
  href: string;
}

export interface LandingCategoryShowcase {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  articleCount: number;
  href: string;
  articles: LandingShowcaseArticle[];
}

export interface LandingCourse {
  id: string;
  title: string;
  kind: string;
  chapters: number;
  lessons: Array<{ id: string; slug: string }>;
  estimatedDurationLabel: string;
  imageUrl: string;
}

export interface LandingCuriosityPrompt {
  id: string;
  question: string;
  topicLabel: string;
  href: string;
}

export interface LandingQuiz {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  href: string;
}

export interface LandingStats {
  events: number;
  articles: number;
  categories: number;
  paths: number;
}

export interface LandingData {
  spotlights: LandingSpotlight[];
  eras: LandingEra[];
  timeline: LandingTimelineNode[];
  timelineEras: Era[];
  categoryShowcases: LandingCategoryShowcase[];
  courses: LandingCourse[];
  curiosityPrompts: LandingCuriosityPrompt[];
  quiz: LandingQuiz | null;
  stats: LandingStats;
}

// === landing.adapter.ts ===
export interface LandingSource {
  periods: PublicPeriodDto[];
  events: PublicEventSummaryDto[];
  categoryShowcases: PublicCategoryShowcaseDto[];
  totalArticles: number;
  totalCategories: number;
  lessons: LibraryLesson[];
  paths: LearningPathItem[];
}

export const LANDING_ROUTES = {
  TIMELINE: '/dong-thoi-gian',
  CURRICULUM: '/chuong-trinh-hoc',
  ARTICLES: '/bai-viet',
  REGISTER: '/dang-ky',
  LOGIN_REDIRECT_HOME: '/login?redirect=%2F',
  ACCOUNT_LEARNING: '/tai-khoan#hoc-tap',
  CONCEPT_CANVAS: '/kham-pha-khai-niem',
  CATEGORY: (slug: string) => `/bai-viet?chuyen-muc=${encodeURIComponent(slug)}`,
  EVENT: (slug: string) => `/bai-viet/${slug}`,
  PERIOD: (slug: string) => `/giai-doan/${slug}`,
  LESSON: (slug: string) => `/bai-hoc/${slug}`,
} as const;

const ESTIMATED_MINUTES_PER_LESSON = 10;
const MINUTES_PER_HOUR = 60;
const MAX_CURIOSITY_PROMPTS = 4;
const SPOTLIGHT_MIN_HISTORICAL_YEAR = -5000;
const MAX_SPOTLIGHTS = 4;
const MAX_LANDING_TIMELINE_PREVIEW = 24;
const COURSE_COVERS = ['/assets/hero.jpg', '/assets/citadel.jpg', '/assets/temple.jpg', '/assets/mountain.jpg'];
const ERA_SIZES: LandingEra['size'][] = ['wide', 'tall', 'normal', 'wide', 'normal', 'normal'];
const PATH_KIND_LABELS: Record<LearningPathItem['pathType'], string> = {
  CHRONOLOGICAL: 'Theo dòng thời gian',
  THEMATIC: 'Theo chủ đề',
};

export { formatYear, shortPeriodName };

function truncate(text: string | null | undefined, max: number): string {
  if (!text) return '';
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

/** Map slug thời kỳ → thời kỳ gốc (cấp cao nhất) để gom số liệu theo kỷ nguyên. */
function rootResolver(periods: PublicPeriodDto[]) {
  const byId = new Map(periods.map((p) => [p.id, p]));
  const bySlug = new Map(periods.map((p) => [p.slug, p]));
  return (slug: string | null | undefined): PublicPeriodDto | null => {
    let current = slug ? bySlug.get(slug) : undefined;
    while (current?.parentId && byId.has(current.parentId)) current = byId.get(current.parentId);
    return current ?? null;
  };
}

function countBy<T>(items: T[], key: (item: T) => string | null): Map<string, number> {
  const counts = new Map<string, number>();
  for (const item of items) {
    const k = key(item);
    if (k) counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  return counts;
}

/** Lấy n phần tử rải đều trên mảng đã sắp xếp. */
export function spreadEvenly<T>(items: T[], n: number): T[] {
  if (items.length <= n) return items;
  return Array.from({ length: n }, (_, i) => items[Math.round((i * (items.length - 1)) / (n - 1))]);
}

/** Ảnh có sẵn trong /public cho các thời kỳ Việt Nam chưa có ảnh bìa (khớp theo tên). */
const VN_ERA_COVERS: Array<[RegExp, string]> = [
  [/dựng nước|hồng bàng|văn lang/i, '/assets/eras/dung-nuoc.jpg'],
  [/bắc thuộc/i, '/assets/eras/bac-thuoc.jpg'],
  [/phong kiến/i, '/assets/eras/phong-kien.jpg'],
  [/cận/i, '/assets/eras/can-dai.jpg'],
  [/hiện đại/i, '/assets/eras/hien-dai.jpg'],
];

/** Ảnh bìa thời kỳ: ảnh của chính nó → ảnh giai đoạn con → ảnh sự kiện trong thời kỳ → ảnh có sẵn. */
function eraCover(
  root: PublicPeriodDto,
  periods: PublicPeriodDto[],
  events: PublicEventSummaryDto[],
  rootOf: ReturnType<typeof rootResolver>,
) {
  if (root.coverImageUrl) return root.coverImageUrl;
  const childCover = periods.find((p) => p.parentId === root.id && p.coverImageUrl)?.coverImageUrl;
  if (childCover) return childCover;
  const eventImage = events.find((e) => e.imageUrl && rootOf(e.periodSlug)?.id === root.id)?.imageUrl;
  if (eventImage) return eventImage;
  return VN_ERA_COVERS.find(([re]) => re.test(root.name))?.[1] ?? null;
}

export function formatSpotlightYear(year: number): string {
  if (Math.abs(year) >= 10000) {
    return `${Math.abs(year).toLocaleString('vi-VN')} ${year < 0 ? 'TCN' : 'SCN'}`;
  }
  return formatYear(year);
}

export function buildSpotlights(
  events: PublicEventSummaryDto[],
  periods: PublicPeriodDto[],
  rootOf: ReturnType<typeof rootResolver>,
): LandingSpotlight[] {
  const withSlug = events.filter((e) => e.slug);
  const historicalWithImage = withSlug
    .filter((e) => Boolean(e.imageUrl) && e.startYear >= SPOTLIGHT_MIN_HISTORICAL_YEAR)
    .sort(
      (a, b) =>
        Number(Boolean(b.isCuratedNode)) - Number(Boolean(a.isCuratedNode)) ||
        a.startYear - b.startYear,
    );

  const picked = spreadEvenly(historicalWithImage, MAX_SPOTLIGHTS);
  if (picked.length < MAX_SPOTLIGHTS) {
    const pickedIds = new Set(picked.map((e) => e.id));
    const fallbackPool = withSlug
      .filter((e) => !pickedIds.has(e.id))
      .sort((a, b) => Number(Boolean(b.imageUrl)) - Number(Boolean(a.imageUrl)));
    picked.push(...fallbackPool.slice(0, MAX_SPOTLIGHTS - picked.length));
  }

  const coverOf = (e: PublicEventSummaryDto) => {
    const root = rootOf(e.periodSlug);
    return e.imageUrl ?? (root ? eraCover(root, periods, events, rootOf) : null);
  };

  return picked.map((e) => {
    const root = rootOf(e.periodSlug);
    return {
      id: e.id,
      yearLabel: formatSpotlightYear(e.startYear),
      era: root ? shortPeriodName(root.name) : '',
      title: e.title,
      summary: truncate(e.description, 190),
      imageUrl: coverOf(e),
      relatedTitles: (e.relatedArticles ?? []).slice(0, 3).map((r) => r.title),
      href: LANDING_ROUTES.EVENT(e.slug as string),
    };
  });
}

function compareByDisplayOrder(a: PublicPeriodDto, b: PublicPeriodDto): number {
  return ((a.displayOrder ?? 0) - (b.displayOrder ?? 0)) || a.name.localeCompare(b.name, 'vi');
}

function buildEras(
  periods: PublicPeriodDto[],
  events: PublicEventSummaryDto[],
  showcases: PublicCategoryShowcaseDto[],
  rootOf: ReturnType<typeof rootResolver>,
): LandingEra[] {
  const roots = periods.filter((p) => !p.parentId).sort(compareByDisplayOrder);
  const eventCounts = countBy(events, (e) => rootOf(e.periodSlug)?.id ?? null);
  const allShowcaseArticles = showcases.flatMap((s) => s.articles);
  const articleCounts = countBy(allShowcaseArticles, (a) => rootOf(a.periodSlug)?.id ?? null);
  return roots.map((root, i) => ({
    id: root.id,
    name: shortPeriodName(root.name),
    years: root.timeLabel,
    subEras: periods
      .filter((p) => p.parentId === root.id)
      .sort(compareByDisplayOrder)
      .slice(0, 3)
      .map((p) => truncate(shortPeriodName(p.name).split(':')[0], 26)),
    eventCount: eventCounts.get(root.id) ?? 0,
    articleCount: root.totalArticleCount ?? articleCounts.get(root.id) ?? 0,
    imageUrl: eraCover(root, periods, events, rootOf),
    size: ERA_SIZES[i % ERA_SIZES.length],
    href: LANDING_ROUTES.PERIOD(root.slug),
  }));
}

function buildTimeline(events: PublicEventSummaryDto[]): LandingTimelineNode[] {
  const sorted = [...events]
    .filter((e) => e.slug)
    .sort((a, b) => a.startYear - b.startYear);
  return spreadEvenly(sorted, MAX_LANDING_TIMELINE_PREVIEW).map((e) => {
      const firstRelated = e.relatedArticles?.[0];
      return {
        id: e.id,
        year: e.startYear,
        yearLabel: formatYear(e.startYear),
        title: e.title,
        summary: truncate(e.description, 220),
        relatedLabel: firstRelated
          ? firstRelated.categoryName
            ? `${firstRelated.categoryName}: ${firstRelated.title}`
            : firstRelated.title
          : null,
        href: LANDING_ROUTES.EVENT(e.slug as string),
      };
    });
}

function buildCategoryShowcases(showcases: PublicCategoryShowcaseDto[]): LandingCategoryShowcase[] {
  return showcases.map((cat) => ({
    id: cat.id,
    slug: cat.slug,
    name: cat.name,
    description: cat.description,
    articleCount: cat.articleCount,
    href: LANDING_ROUTES.CATEGORY(cat.slug),
    articles: cat.articles.map((a) => ({
      id: a.id,
      title: a.title,
      summary: truncate(a.summary, 130) || null,
      imageUrl: a.imageUrl,
      dateLabel: a.dateLabel,
      categoryName: a.categoryName,
      href: LANDING_ROUTES.EVENT(a.slug),
    })),
  }));
}

export function estimateCourseDurationLabel(lessonCount: number): string {
  if (lessonCount <= 0) return '';
  const minutes = lessonCount * ESTIMATED_MINUTES_PER_LESSON;
  if (minutes < MINUTES_PER_HOUR) return `~${minutes} phút`;
  const hours = Math.floor(minutes / MINUTES_PER_HOUR);
  const rem = minutes % MINUTES_PER_HOUR;
  return rem === 0 ? `~${hours} giờ` : `~${hours}g ${rem}p`;
}

export function buildCuriosityPrompts(
  spotlights: LandingSpotlight[],
  eras: LandingEra[],
  showcases: LandingCategoryShowcase[],
): LandingCuriosityPrompt[] {
  const candidates: LandingCuriosityPrompt[] = [];
  if (spotlights[0]) {
    candidates.push({
      id: `spotlight-${spotlights[0].id}`,
      question: `Điều gì làm nên bước ngoặt "${truncate(spotlights[0].title, 54)}"?`,
      topicLabel: spotlights[0].yearLabel,
      href: spotlights[0].href,
    });
  }
  if (eras[0]) {
    candidates.push({
      id: `era-${eras[0].id}`,
      question: `Bức tranh toàn cảnh thời kỳ ${eras[0].name}?`,
      topicLabel: eras[0].years || 'Thời kỳ',
      href: eras[0].href,
    });
  }
  if (showcases[0]) {
    candidates.push({
      id: `showcase-${showcases[0].id}`,
      question: `Khám phá ${showcases[0].articleCount.toLocaleString('vi-VN')} tư liệu thuộc ${showcases[0].name}?`,
      topicLabel: showcases[0].name,
      href: showcases[0].href,
    });
  }
  candidates.push({
    id: 'concept-canvas',
    question: 'Kết nối nhân vật, sự kiện và nguyên nhân trên Sơ đồ Khái niệm?',
    topicLabel: 'Sơ đồ Khái niệm AI',
    href: LANDING_ROUTES.CONCEPT_CANVAS,
  });

  const seenHrefs = new Set<string>();
  const unique: LandingCuriosityPrompt[] = [];
  for (const item of candidates) {
    if (!seenHrefs.has(item.href)) {
      seenHrefs.add(item.href);
      unique.push(item);
    }
  }
  return unique.slice(0, MAX_CURIOSITY_PROMPTS);
}

function buildCourses(paths: LearningPathItem[]): LandingCourse[] {
  return paths
    .filter((p) => p.status === ContentStatus.PUBLISHED)
    .sort((a, b) => a.displayOrder - b.displayOrder)
    .slice(0, 3)
    .map((p, i) => {
      const lessons = (p.chapters || []).flatMap((ch) =>
        (ch.chapterLessons || [])
          .filter((cl) => cl.lesson?.status === ContentStatus.PUBLISHED)
          .map((cl) => ({ id: cl.lesson.id, slug: cl.lesson.slug })),
      );
      return {
        id: p.id,
        title: p.title,
        kind: PATH_KIND_LABELS[p.pathType] ?? 'Lộ trình',
        chapters: (p.chapters || []).length,
        lessons,
        estimatedDurationLabel: estimateCourseDurationLabel(lessons.length),
        imageUrl: p.coverImageUrl || COURSE_COVERS[i % COURSE_COVERS.length],
      };
    });
}

/** Câu hỏi mỗi ngày sinh từ dữ liệu sự kiện thật — đổi theo ngày, giống nhau cho mọi người trong ngày. */
export function buildDailyQuiz(events: PublicEventSummaryDto[], day: Date): LandingQuiz | null {
  const pool = events.filter((e) => e.slug);
  const years = [...new Set(pool.map((e) => e.startYear))];
  if (pool.length === 0 || years.length < 4) return null;
  const dayIndex = Math.floor(day.getTime() / 86_400_000);
  const event = pool[dayIndex % pool.length];
  const distractors = years
    .filter((y) => y !== event.startYear)
    .sort((a, b) => Math.abs(a - event.startYear) - Math.abs(b - event.startYear))
    .slice(0, 3);
  const options = [event.startYear, ...distractors].sort((a, b) => a - b);
  return {
    question: `Sự kiện “${event.title}” bắt đầu vào năm nào?`,
    options: options.map(formatYear),
    correctIndex: options.indexOf(event.startYear),
    explanation: truncate(event.description, 200),
    href: LANDING_ROUTES.EVENT(event.slug as string),
  };
}

export function buildLandingData(source: LandingSource, today: Date = new Date()): LandingData {
  const rootOf = rootResolver(source.periods);
  const spotlights = buildSpotlights(source.events, source.periods, rootOf);
  const eras = buildEras(source.periods, source.events, source.categoryShowcases, rootOf);
  const categoryShowcases = buildCategoryShowcases(source.categoryShowcases);
  const courses = buildCourses(source.paths);
  return {
    spotlights,
    eras,
    timeline: buildTimeline(source.events),
    timelineEras: buildEraDataset(source.periods, source.events),
    categoryShowcases,
    courses,
    curiosityPrompts: buildCuriosityPrompts(spotlights, eras, categoryShowcases),
    quiz: buildDailyQuiz(source.events, today),
    stats: {
      events: source.events.length,
      articles: source.totalArticles,
      categories: source.totalCategories,
      paths: source.paths.filter((p) => p.status === ContentStatus.PUBLISHED).length,
    },
  };
}

// === landing.server.ts ===
export async function fetchLandingData(): Promise<LandingData> {
  const [periods, events, showcaseBundle, lessons, paths] = await Promise.all([
    fetchPeriods(),
    fetchEvents(),
    fetchCategoryShowcases(),
    fetchPublicList<LibraryLesson>('/public/lessons'),
    fetchPublicList<LearningPathItem>('/learning-paths'),
  ]);
  return buildLandingData({
    periods,
    events,
    categoryShowcases: showcaseBundle.showcases,
    totalArticles: showcaseBundle.totalArticles,
    totalCategories: showcaseBundle.totalCategories,
    lessons,
    paths,
  });
}
