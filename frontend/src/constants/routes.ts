/**
 * Application Routes (Next.js App Router)
 * Eliminates all magic string paths and route keys
 */
export const APP_ROUTES = {
  DASHBOARD: '/',
  /** Trang tổng quan CMS (dashboard theo việc cần làm). */
  CMS: '/cms',
  CURRICULUM: '/curriculum',
  TOPICS: {
    // Không có LIST riêng: trang bảng "danh sách chủ đề" độc lập (/topics) đã bị bỏ —
    // trùng với tab "Cây phân cấp Chủ đề" trong /curriculum (cùng hiển thị 1 cây
    // Giai đoạn→Chủ đề→Bài học, chỉ khác dạng bảng phẳng vs cây) — dùng CURRICULUM làm
    // điểm "quay lại" ở mọi nơi khác. CREATE/DETAIL (form Tạo/Sửa Chủ đề) vẫn giữ.
    CREATE: '/topics/create',
    DETAIL: (id: string) => `/topics/${id}`,
  },
  LESSONS: {
    // Không có LIST riêng: trang "danh sách bài học" độc lập (/lessons) đã bị gộp vào
    // tab "Thư viện" của Curriculum Studio (xem HisgoStudioView.tsx) để tránh 2 nơi cùng
    // hiển thị 1 danh sách bài học — dùng CURRICULUM làm điểm "quay lại" ở mọi nơi khác.
    CREATE: '/lessons/create',
    DETAIL: (id: string) => `/lessons/${id}`,
  },
  ARTICLES: {
    LIST: '/articles',
    CREATE: '/articles/create',
    DETAIL: (id: string) => `/articles/${id}`,
  },
  CATEGORIES: '/categories',
  TIMELINES: {
    LIST: '/timelines',
    CREATE: '/timelines/create',
    DETAIL: (id: string) => `/timelines/${id}`,
  },
  TAGS: {
    LIST: '/tags',
  },
  QUIZZES: '/quizzes',
  REVIEW: '/review',
  BLOGS: '/blogs',
  BLOG_REVIEW: '/blog-review',
  MODERATION: '/moderation',
  USERS: '/users',
  AUTHORS: '/authors',
  GAMIFICATION: '/gamification',
  LOGIN: '/login',
  REGISTER: '/dang-ky',
  FORGOT_PASSWORD: '/quen-mat-khau',
  GOOGLE_CALLBACK: '/auth/google/callback',
} as const;

/** Trang Đề thi & Ngân hàng câu hỏi gộp chung `/quizzes`, chọn tab qua `?tab=`. */
export enum QuizWorkspaceTab {
  QUIZZES = 'quizzes',
  QUESTIONS = 'questions',
}
export const QUIZ_WORKSPACE_TAB_PARAM = 'tab';
export const PRACTICE_TOPIC_PARAM = 'chu-de';
export const quizWorkspaceRoute = (tab: QuizWorkspaceTab): string =>
  `${APP_ROUTES.QUIZZES}?${QUIZ_WORKSPACE_TAB_PARAM}=${tab}`;

/**
 * Hàng chờ duyệt `/review` gộp mọi loại việc duyệt, chọn tab qua `?tab=` (giá trị = ReviewQueueType
 * ở services/entities/dashboard.service.ts, hoặc "ALL"). Trang cũ /blog-review, /moderation chuyển về đây.
 */
export const REVIEW_HUB_TAB_PARAM = 'tab';
export const REVIEW_HUB_ALL_TAB = 'ALL';
export const reviewHubRoute = (tab: string): string => `${APP_ROUTES.REVIEW}?${REVIEW_HUB_TAB_PARAM}=${tab}`;

export enum ReviewDetailRouteSegment {
  REVISION = 'revision',
  ARTICLE = 'article',
  LESSON = 'lesson',
  TIMELINE = 'timeline',
  LEARNING_PATH = 'learning-path',
  BLOG = 'blog',
}

const REVIEW_TYPE_TO_SEGMENT: Readonly<Record<string, ReviewDetailRouteSegment>> = {
  REVISION: ReviewDetailRouteSegment.REVISION,
  ARTICLE: ReviewDetailRouteSegment.ARTICLE,
  LESSON: ReviewDetailRouteSegment.LESSON,
  TIMELINE: ReviewDetailRouteSegment.TIMELINE,
  LEARNING_PATH: ReviewDetailRouteSegment.LEARNING_PATH,
  BLOG: ReviewDetailRouteSegment.BLOG,
};

export function buildReviewDetailRoute(type: string, id: string): string | null {
  const segment = REVIEW_TYPE_TO_SEGMENT[type];
  if (!segment) return null;
  return `${APP_ROUTES.REVIEW}/${segment}/${encodeURIComponent(id)}`;
}

/** Đường dẫn công khai thuộc trụ cột Học tập HISGO. */
export const PRACTICE_WORKSPACE_TAB_PARAM = 'tab';

export enum PracticeWorkspaceTab {
  QUIZZES = 'de-thi',
  FLASHCARDS = 'the-ghi-nho',
  MINDMAPS = 'so-do-tu-duy',
}

export const LEGACY_LEARNING_PATHS = {
  FLASHCARDS: '/the-ghi-nho',
  MINDMAPS: '/so-do-tu-duy',
} as const;

export const LEARNING_ROUTES = {
  CURRICULUM: '/chuong-trinh-hoc',
  PRACTICE: '/luyen-tap',
  FLASHCARDS: `/luyen-tap?${PRACTICE_WORKSPACE_TAB_PARAM}=${PracticeWorkspaceTab.FLASHCARDS}`,
  MINDMAPS: `/luyen-tap?${PRACTICE_WORKSPACE_TAB_PARAM}=${PracticeWorkspaceTab.MINDMAPS}`,
} as const;

export const MINDMAP_OPEN_ID_PARAM = 'mindmapId';
export const FLASHCARD_DECK_ID_PARAM = 'deckId';

export function practiceWorkspaceRoute(tab?: PracticeWorkspaceTab): string {
  if (!tab || tab === PracticeWorkspaceTab.QUIZZES) return LEARNING_ROUTES.PRACTICE;
  return `${LEARNING_ROUTES.PRACTICE}?${PRACTICE_WORKSPACE_TAB_PARAM}=${tab}`;
}

export function flashcardDeckRoute(deckId?: string): string {
  if (!deckId) return LEARNING_ROUTES.FLASHCARDS;
  const params = new URLSearchParams({
    [PRACTICE_WORKSPACE_TAB_PARAM]: PracticeWorkspaceTab.FLASHCARDS,
    [FLASHCARD_DECK_ID_PARAM]: deckId,
  });
  return `${LEARNING_ROUTES.PRACTICE}?${params.toString()}`;
}

export function mindmapStudioRoute(mindmapId?: string): string {
  if (!mindmapId) return LEARNING_ROUTES.MINDMAPS;
  const params = new URLSearchParams({
    [PRACTICE_WORKSPACE_TAB_PARAM]: PracticeWorkspaceTab.MINDMAPS,
    [MINDMAP_OPEN_ID_PARAM]: mindmapId,
  });
  return `${LEARNING_ROUTES.PRACTICE}?${params.toString()}`;
}

export function quizAttemptReviewRoute(attemptId: string, returnTo?: string): string {
  const basePath = `${LEARNING_ROUTES.PRACTICE}/lich-su/${encodeURIComponent(attemptId)}`;
  if (!returnTo) return basePath;
  const params = new URLSearchParams({ returnTo });
  return `${basePath}?${params.toString()}`;
}

/** Đường dẫn công khai thuộc không gian Cộng đồng HISGO. */
export const COMMUNITY_ROUTES = {
  FEED: '/cong-dong',
  MEMBERS: '/cong-dong/thanh-vien',
  MEMBER: (username: string): string =>
    `/cong-dong/thanh-vien/${encodeURIComponent(username)}`,
} as const;

/** Các tab trong trang Tài khoản cá nhân `/tai-khoan?tab=`. */
export enum AccountTabKey {
  PROFILE = 'ho-so',
  LEARNING = 'hoc-tap',
  HISTORY = 'lich-su',
  GAMIFICATION = 'muc-tieu',
  BOOKMARKS = 'tu-lieu',
  SECURITY = 'bao-mat',
}

/** Ánh xạ tab cũ của `/tai-khoan?tab=` sang trang độc lập trong mục Học tập để giữ tương thích ngược. */
export const LEGACY_ACCOUNT_TAB_REDIRECTS: Record<string, string> = {
  'the-ghi-nho': LEARNING_ROUTES.FLASHCARDS,
  'so-do-tu-duy': LEARNING_ROUTES.MINDMAPS,
};

export const ACCOUNT_BASE_ROUTE = '/tai-khoan';
export const ACCOUNT_TAB_PARAM = 'tab';

export function accountTabRoute(tab: AccountTabKey): string {
  return `${ACCOUNT_BASE_ROUTE}?${ACCOUNT_TAB_PARAM}=${tab}`;
}

/* eslint-disable no-restricted-syntax -- Nơi định nghĩa tập trung các URL remote mẫu và protocol theo quy chuẩn ESLint */
export const URL_PROTOCOLS = {
  HTTPS: 'https://',
  HTTP: 'http://',
} as const;

export const SOCIAL_LINKS = {
  FACEBOOK: 'https://facebook.com',
  YOUTUBE: 'https://youtube.com',
  HOMEPAGE: 'https://hisgo.io.vn',
} as const;

export const SAMPLE_REMOTE_LINKS = {
  TRUONG_SON_IMAGE:
    'https://images.unsplash.com/photo-1528127269322-539801943592?auto=format&fit=crop&w=1000&q=80',
  TRUONG_SON_VIDEO: 'https://www.youtube.com/watch?v=sample-truong-son',
  TRUONG_SON_DOCUMENT: 'https://example.com/tai-lieu-duong-truong-son.pdf',
  DIEN_BIEN_PHU_WIKI:
    'https://vi.wikipedia.org/wiki/Chi%E1%BA%BFn_d%E1%BB%8Bch_%C4%90i%E1%BB%87n_Bi%C3%AAn_Ph%E1%BB%A7',
  WIKIPEDIA_BASE_VI: 'https://vi.wikipedia.org/wiki/',
  WIKIPEDIA_BASE_EN: 'https://en.wikipedia.org/wiki/',
} as const;

export const MAP_EXTERNAL_URLS = {
  OPENFREEMAP_POSITRON_STYLE: 'https://tiles.openfreemap.org/styles/positron',
  ARCGIS_LIGHT_GRAY_TILES:
    'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}',
  OSM_STANDARD_TILES: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  ARCGIS_WORLD_TOPO_TILES:
    'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
  NOMINATIM_SEARCH_API: 'https://nominatim.openstreetmap.org/search',
} as const;

/* eslint-enable no-restricted-syntax */

export enum NavigationPageKey {
  CMS = 'cms',
  DASHBOARD = 'dashboard',
  CURRICULUM = 'curriculum',
  TOPICS = 'topics',
  LESSONS = 'lessons',
  ARTICLES = 'articles',
  CATEGORIES = 'categories',
  TIMELINES = 'timelines',
  TAGS = 'tags',
  QUIZZES = 'quizzes',
  REVIEW = 'review',
  BLOGS = 'blogs',
  BLOG_REVIEW = 'blog-review',
  MODERATION = 'moderation',
  USERS = 'users',
  AUTHORS = 'authors',
  GAMIFICATION = 'gamification',
}

