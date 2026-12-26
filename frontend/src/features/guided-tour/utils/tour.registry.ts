import {
  LEGACY_LEARNING_PATHS,
  PracticeWorkspaceTab,
} from '@/constants/routes';

export enum TourId {
  HOME = 'home',
  ARTICLES = 'articles',
  ARTICLE_DETAIL = 'article_detail',
  BLOG = 'blog',
  ACCOUNT = 'account',
  CURRICULUM = 'curriculum',
  PRACTICE = 'practice',
  FLASHCARDS = 'flashcards',
  MINDMAPS = 'mindmaps',
  MINDMAP_STUDIO = 'mindmap_studio',
  BLOG_CREATE = 'blog_create',
  TIMELINE = 'timeline',
  EXPLORE = 'explore',
  COMMUNITY = 'community',
  HISTORICAL_MAP = 'historical_map',
}

export enum TourPlacement {
  AUTO = 'auto',
  TOP = 'top',
  BOTTOM = 'bottom',
  LEFT = 'left',
  RIGHT = 'right',
}

export interface TourStep {
  readonly id: string;
  readonly selector: string;
  readonly title: string;
  readonly description: string;
  readonly placement?: TourPlacement;
  readonly padding?: number;
}

export interface TourDefinition {
  readonly id: TourId;
  readonly label: string;
  readonly steps: readonly TourStep[];
}

export interface RectBox {
  readonly top: number;
  readonly left: number;
  readonly width: number;
  readonly height: number;
}

const TOUR_STORAGE_PREFIX = 'hisgo_tour_seen_v1:';
const VIEWPORT_MARGIN = 16;
const POPOVER_GAP = 14;
const CSS_DISPLAY_NONE = 'none';

const STUDY_HUB_TABS_SELECTOR = '[data-tour="study-hub-tabs"]';
const STUDY_HUB_TABS_TITLE = 'Bộ 3 công cụ ôn luyện';
const WORKSPACE_SIDEBAR_SELECTOR = '[data-tour="workspace-sidebar"]';
const WORKSPACE_HERO_SELECTOR = '[data-tour="workspace-hero"]';
const WORKSPACE_STAGE_SELECTOR = '[data-tour="workspace-stage"]';

export const GUIDED_TOUR_REGISTRY: Record<TourId, TourDefinition> = {
  [TourId.HOME]: {
    id: TourId.HOME,
    label: 'Trang chủ HISGO',
    steps: [
      {
        id: 'home-hero',
        selector: 'main section:first-of-type',
        title: 'Khởi đầu hành trình lịch sử',
        description:
          'Khám phá các chặng sử Việt Nam & Thế giới, truy cập nhanh Lộ trình học hoặc Dòng thời gian tương tác ngay từ trang chủ.',
        placement: TourPlacement.BOTTOM,
      },
      {
        id: 'home-nav',
        selector: 'header nav',
        title: 'Thanh điều hướng hệ sinh thái',
        description:
          'Chuyển nhanh giữa Kho bài viết, Dòng thời gian, Chương trình học, Không gian ôn luyện AI, Blog và Cộng đồng.',
        placement: TourPlacement.BOTTOM,
      },
    ],
  },
  [TourId.ARTICLES]: {
    id: TourId.ARTICLES,
    label: 'Kho tư liệu bài viết',
    steps: [
      {
        id: 'articles-tabs',
        selector: '[role="tablist"], .sk-category-tabs',
        title: 'Lọc theo danh mục sử học',
        description:
          'Chọn nhanh Triều đại, Nhân vật, Sự kiện, Địa danh, Văn hóa, Thể chế hoặc Tác phẩm; di chuột để mở nhanh danh mục con.',
        placement: TourPlacement.BOTTOM,
      },
      {
        id: 'articles-toolbar',
        selector: '.sk-filter-bar, input[placeholder*="Tìm"]',
        title: 'Tìm kiếm, bộ lọc nâng cao & kiểu xem',
        description:
          'Tìm theo từ khóa, lọc thêm theo thời kỳ/tag, sắp xếp niên đại hoặc đổi giữa dạng lưới và danh sách.',
        placement: TourPlacement.BOTTOM,
      },
    ],
  },
  [TourId.ARTICLE_DETAIL]: {
    id: TourId.ARTICLE_DETAIL,
    label: 'Trang đọc bài viết',
    steps: [
      {
        id: 'article-detail-heading',
        selector: 'article h1, main h1',
        title: 'Tư liệu lịch sử chuyên sâu',
        description:
          'Đọc bài viết kèm mốc niên đại, hình ảnh tương tác, bảng đối chiếu và lưu lại tư liệu yêu thích vào tài khoản.',
        placement: TourPlacement.BOTTOM,
      },
      {
        id: 'article-detail-tools',
        selector: 'button[aria-label*="Trợ lý" i], [data-tour="article-tools"]',
        title: 'Ghi chú & Sử Gia AI hỗ trợ đọc hiểu',
        description:
          'Tạo ghi chú cá nhân gắn trực tiếp với bài viết hoặc mở Trợ lý Sử Gia AI để hỏi sâu thêm về bối cảnh lịch sử.',
        placement: TourPlacement.LEFT,
      },
    ],
  },
  [TourId.BLOG]: {
    id: TourId.BLOG,
    label: 'Blog Sử học',
    steps: [
      {
        id: 'blog-search',
        selector: 'input[placeholder*="Tìm"]',
        title: 'Tìm nhanh bài viết & tác giả',
        description:
          'Gõ từ khóa để xem gợi ý bài viết ngay bên dưới và bấm mở thẳng bài phân tích chuyên sâu.',
        placement: TourPlacement.BOTTOM,
      },
      {
        id: 'blog-create-cta',
        selector: 'a[href="/blog/create"]',
        title: 'Đóng góp bài phân tích của bạn',
        description:
          'Viết bài chuyên khảo mới bằng trình soạn thảo đa khối và gửi Ban biên tập duyệt xuất bản lên Blog.',
        placement: TourPlacement.BOTTOM,
      },
    ],
  },
  [TourId.ACCOUNT]: {
    id: TourId.ACCOUNT,
    label: 'Không gian tài khoản',
    steps: [
      {
        id: 'account-tabs',
        selector: 'aside nav, [role="tablist"]',
        title: 'Quản lý toàn bộ tiến độ học tập',
        description:
          'Theo dõi hồ sơ sử học, lộ trình đã ghi danh, lịch sử làm bài, mục tiêu XP/Streak, tư liệu đã lưu, Flashcards và Mindmap.',
        placement: TourPlacement.RIGHT,
      },
      {
        id: 'account-content',
        selector: 'main section, main h1',
        title: 'Đồng bộ xuyên suốt tài khoản',
        description:
          'Mọi thành tựu, thẻ ghi nhớ SM-2 và ghi chú học tập của bạn đều được lưu đồng bộ theo tài khoản.',
        placement: TourPlacement.BOTTOM,
      },
    ],
  },
  [TourId.CURRICULUM]: {
    id: TourId.CURRICULUM,
    label: 'Chương trình học',
    steps: [
      {
        id: 'curriculum-tabs',
        selector: '[data-tour="curriculum-tabs"]',
        title: 'Ba chế độ học',
        description:
          'Chuyển nhanh giữa Lộ trình chuẩn theo dòng lịch sử, Khóa học Chuyên đề và Thư viện bài học tra cứu tự do.',
        placement: TourPlacement.BOTTOM,
      },
      {
        id: 'curriculum-cta',
        selector: '[data-tour="curriculum-cta"]',
        title: 'Tiếp tục nhanh',
        description:
          'Bấm để mở ngay bài học kế tiếp bạn đang học dở hoặc bắt đầu chặng đầu tiên.',
        placement: TourPlacement.BOTTOM,
      },
      {
        id: 'curriculum-workspace',
        selector: '[data-tour="curriculum-workspace"]',
        title: 'Cây chặng & kiểm tra vượt cấp',
        description:
          'Chọn chặng lịch sử để học tuần tự từng bài, theo dõi tiến độ hoàn thành và làm đề kiểm tra cuối chặng.',
        placement: TourPlacement.TOP,
      },
    ],
  },
  [TourId.PRACTICE]: {
    id: TourId.PRACTICE,
    label: 'Đề thi & Luyện tập',
    steps: [
      {
        id: 'practice-tabs',
        selector: STUDY_HUB_TABS_SELECTOR,
        title: STUDY_HUB_TABS_TITLE,
        description:
          'Chuyển nhanh giữa Đề thi & Luyện tập, Thẻ ghi nhớ SM-2 và Sơ đồ tư duy — tiến độ được lưu đồng bộ.',
        placement: TourPlacement.BOTTOM,
      },
      {
        id: 'practice-sidebar',
        selector: WORKSPACE_SIDEBAR_SELECTOR,
        title: 'Lọc đề theo chủ đề',
        description:
          'Chọn chuyên đề lịch sử ở cột trái để thu hẹp bộ đề đúng trọng tâm cần ôn tập.',
        placement: TourPlacement.RIGHT,
      },
      {
        id: 'practice-hero',
        selector: WORKSPACE_HERO_SELECTOR,
        title: 'Luyện đề nhanh & chỉ số',
        description:
          'Theo dõi tỷ lệ đề đã đạt hoặc bấm bắt đầu nhanh một đề luyện tập ngẫu nhiên.',
        placement: TourPlacement.BOTTOM,
      },
      {
        id: 'practice-stage',
        selector: WORKSPACE_STAGE_SELECTOR,
        title: 'Danh sách đề & lịch sử điểm',
        description:
          'Mở từng đề để xem lịch sử các lần làm bài trước, biểu đồ tiến bộ và làm bài tính giờ tự lưu nháp.',
        placement: TourPlacement.TOP,
      },
    ],
  },
  [TourId.FLASHCARDS]: {
    id: TourId.FLASHCARDS,
    label: 'Thẻ ghi nhớ SM-2',
    steps: [
      {
        id: 'flashcards-tabs',
        selector: STUDY_HUB_TABS_SELECTOR,
        title: STUDY_HUB_TABS_TITLE,
        description:
          'Chuyển linh hoạt giữa Luyện đề, Thẻ ghi nhớ SM-2 và Sơ đồ tư duy trong cùng không gian học.',
        placement: TourPlacement.BOTTOM,
      },
      {
        id: 'flashcards-sidebar',
        selector: WORKSPACE_SIDEBAR_SELECTOR,
        title: 'Quản lý bộ thẻ',
        description:
          'Chọn bộ thẻ theo chủ đề hoặc tạo bộ thẻ mới thủ công và bằng trợ lý AI.',
        placement: TourPlacement.RIGHT,
      },
      {
        id: 'flashcards-hero',
        selector: WORKSPACE_HERO_SELECTOR,
        title: 'Ôn tập ngắt quãng SM-2',
        description:
          'Hệ thống tự lên lịch các thẻ đến hạn hôm nay để lặp lại đúng thời điểm sắp quên.',
        placement: TourPlacement.BOTTOM,
      },
      {
        id: 'flashcards-stage',
        selector: WORKSPACE_STAGE_SELECTOR,
        title: 'Chi tiết bộ thẻ & thêm thẻ',
        description:
          'Lật xem mặt trước/sau, chỉnh sửa nội dung hoặc thêm thẻ mới trực tiếp từ ghi chú bài học.',
        placement: TourPlacement.TOP,
      },
    ],
  },
  [TourId.MINDMAPS]: {
    id: TourId.MINDMAPS,
    label: 'Thư viện Sơ đồ tư duy',
    steps: [
      {
        id: 'mindmaps-tabs',
        selector: STUDY_HUB_TABS_SELECTOR,
        title: STUDY_HUB_TABS_TITLE,
        description:
          'Kết hợp sơ đồ tư duy với Luyện đề và Thẻ ghi nhớ SM-2 để ghi nhớ hệ thống sự kiện.',
        placement: TourPlacement.BOTTOM,
      },
      {
        id: 'mindmaps-sidebar',
        selector: WORKSPACE_SIDEBAR_SELECTOR,
        title: 'Danh sách sơ đồ của bạn',
        description:
          'Chuyển nhanh giữa các sơ đồ tư duy đã tạo hoặc lọc toàn bộ thư viện sơ đồ cá nhân.',
        placement: TourPlacement.RIGHT,
      },
      {
        id: 'mindmaps-hero',
        selector: WORKSPACE_HERO_SELECTOR,
        title: 'Tạo sơ đồ từ mẫu & AI',
        description:
          'Tạo nhanh theo 5 cấu trúc trực quan (Cây, Luồng, So sánh, Mạng nhện...) và mở rộng nhánh bằng AI.',
        placement: TourPlacement.BOTTOM,
      },
      {
        id: 'mindmaps-stage',
        selector: WORKSPACE_STAGE_SELECTOR,
        title: 'Mở Studio vẽ sơ đồ',
        description:
          'Chọn sơ đồ bất kỳ để chỉnh sửa nhánh, nối dây quan hệ, ôn tập ẩn/hiện và xuất sang thẻ ghi nhớ.',
        placement: TourPlacement.TOP,
      },
    ],
  },
  [TourId.MINDMAP_STUDIO]: {
    id: TourId.MINDMAP_STUDIO,
    label: 'Studio Sơ đồ tư duy',
    steps: [
      {
        id: 'studio-recall',
        selector: '[data-tour="mindmap-recall-trigger"]',
        title: 'Chế độ Ôn tập chủ động',
        description:
          'Ẩn nội dung các nhánh để tự nhớ lại kiến thức và đánh dấu Quên / Nhớ trên từng ý.',
        placement: TourPlacement.BOTTOM,
      },
      {
        id: 'studio-canvas',
        selector: '[data-tour="mindmap-canvas-stage"]',
        title: 'Vẽ nhánh & Nối dây trực tiếp',
        description:
          'Bấm vào nút bất kỳ để mở thanh thao tác nổi (thêm nhánh con, nối dây quan hệ, đổi màu) hoặc nhấn Tab / Enter.',
        placement: TourPlacement.TOP,
      },
      {
        id: 'studio-reader',
        selector: '[data-tour="mindmap-reader-btn"]',
        title: 'Đọc tài liệu song song',
        description:
          'Mở bảng Tài liệu học bên cạnh canvas để vừa đọc bài lịch sử vừa hệ thống hóa thành sơ đồ.',
        placement: TourPlacement.BOTTOM,
      },
      {
        id: 'studio-export',
        selector: '[data-tour="mindmap-export-cluster"]',
        title: 'Xuất ảnh, thẻ & chia sẻ',
        description:
          'Xuất sơ đồ thành ảnh PNG, chuyển nhánh sang Thẻ ghi nhớ SM-2 hoặc chia sẻ lên Cộng đồng.',
        placement: TourPlacement.BOTTOM,
      },
    ],
  },
  [TourId.BLOG_CREATE]: {
    id: TourId.BLOG_CREATE,
    label: 'Viết bài HISGO Journal',
    steps: [
      {
        id: 'blog-left-blocks',
        selector: '[data-tour="blog-left-blocks"]',
        title: 'Thư viện khối cơ bản & Mục lục',
        description:
          'Bấm hoặc kéo thả 7 khối chuẩn CMS (Văn bản, Tiêu đề, Hình ảnh, Trích dẫn, Hộp ghi chú...) và xem mục lục tự động.',
        placement: TourPlacement.RIGHT,
      },
      {
        id: 'blog-editor-sheet',
        selector: '[data-tour="blog-editor-sheet"]',
        title: 'Trang viết & tự lưu nháp',
        description:
          'Nhập tiêu đề, tóm tắt và biên tập từng khối trực tiếp trên mặt giấy; bản nháp được tự động lưu khi gõ.',
        placement: TourPlacement.TOP,
      },
      {
        id: 'blog-right-panel',
        selector: '[data-tour="blog-right-panel"]',
        title: 'Thuộc tính khối & Thông tin bài',
        description:
          'Đổi font, cỡ chữ, màu, kiểu hộp ở tab Thuộc tính khối; gắn ảnh bìa, thẻ, thông tin lịch sử & nguồn tham khảo ở tab Thông tin bài.',
        placement: TourPlacement.LEFT,
      },
      {
        id: 'blog-publish-actions',
        selector: '[data-tour="blog-publish-actions"]',
        title: 'Xem trước & Đăng bài',
        description:
          'Xem trước bài viết đúng định dạng xuất bản rồi gửi tới hàng chờ kiểm duyệt HISGO Journal.',
        placement: TourPlacement.BOTTOM,
      },
    ],
  },
  [TourId.TIMELINE]: {
    id: TourId.TIMELINE,
    label: 'Dòng thời gian lịch sử',
    steps: [
      {
        id: 'timeline-view-toggle',
        selector: '[data-tour="timeline-view-toggle"]',
        title: 'Chế độ Trục dọc & Trục ngang',
        description:
          'Chuyển đổi giữa Trục dọc đọc sâu từng thời kỳ và Trục ngang lướt nhanh chuỗi niên đại lịch sử.',
        placement: TourPlacement.BOTTOM,
      },
      {
        id: 'timeline-filter-bar',
        selector: '[data-tour="timeline-filter-bar"]',
        title: 'Tìm kiếm & Lọc thời kỳ',
        description:
          'Tìm sự kiện theo tên, lọc theo thời kỳ/chủ đề/thẻ hoặc xem riêng các dấu mốc bạn đã đánh dấu lưu.',
        placement: TourPlacement.BOTTOM,
      },
      {
        id: 'timeline-minimap',
        selector: '[data-tour="timeline-minimap"]',
        title: 'Bản đồ nhảy nhanh thời kỳ',
        description:
          'Bấm vào từng giai đoạn trên thanh dẫn hướng bên trái để cuộn thẳng tới thời kỳ lịch sử bạn cần tra cứu.',
        placement: TourPlacement.RIGHT,
      },
      {
        id: 'timeline-canvas',
        selector: '[data-tour="timeline-canvas"]',
        title: 'Khám phá chi tiết từng dấu mốc',
        description:
          'Bấm vào thẻ sự kiện để xem diễn biến đầy đủ, nguồn sử liệu và lưu lại để ôn tập sau.',
        placement: TourPlacement.TOP,
      },
    ],
  },
  [TourId.EXPLORE]: {
    id: TourId.EXPLORE,
    label: 'Không gian Khám phá',
    steps: [
      {
        id: 'explore-search-cluster',
        selector: '[data-tour="explore-search-cluster"]',
        title: 'Đổi chủ đề & Nguồn tra cứu',
        description:
          'Nhập tên nhân vật, triều đại hoặc sự kiện mới để khởi tạo sơ đồ khái niệm; bật/tắt tra cứu Google bổ trợ.',
        placement: TourPlacement.BOTTOM,
      },
      {
        id: 'explore-view-dock',
        selector: '[data-tour="explore-view-dock"]',
        title: 'Điều khiển hiển thị Canvas',
        description:
          'Bật/tắt nhãn ngữ nghĩa SEM trên cạnh nối, thu gọn toàn bộ thẻ, tự động sắp xếp bố cục và thu phóng.',
        placement: TourPlacement.TOP,
      },
      {
        id: 'explore-canvas',
        selector: '[data-tour="explore-canvas"]',
        title: 'Mạng lưới liên kết sử học',
        description:
          'Kéo khung vẽ, bấm vào từng thẻ để mở rộng nhánh khái niệm liên quan hoặc xem tóm tắt nhanh.',
        placement: TourPlacement.TOP,
      },
      {
        id: 'explore-action-cluster',
        selector: '[data-tour="explore-action-cluster"]',
        title: 'Tư liệu, Xuất PNG & Mở Studio',
        description:
          'Mở ngăn đọc tư liệu song song, xuất bản đồ thành ảnh PNG hoặc lưu vào Studio cá nhân để biên tập tiếp.',
        placement: TourPlacement.BOTTOM,
      },
    ],
  },
  [TourId.COMMUNITY]: {
    id: TourId.COMMUNITY,
    label: 'Diễn đàn Cộng đồng',
    steps: [
      {
        id: 'community-composer',
        selector: '[data-tour="community-composer"]',
        title: 'Đặt câu hỏi & Chia sẻ Blog',
        description:
          'Tạo nhanh câu hỏi thảo luận sử học, đăng ảnh/tư liệu hoặc chia sẻ trực tiếp bài viết từ HISGO Blog.',
        placement: TourPlacement.BOTTOM,
      },
      {
        id: 'community-sidebar',
        selector: '[data-tour="community-sidebar"]',
        title: 'Lọc luồng thảo luận & Thành viên',
        description:
          'Tìm theo từ khóa, lọc theo tab (Tất cả / Đang theo dõi / Đã lưu), chọn hashtag phổ biến và theo dõi tác giả.',
        placement: TourPlacement.RIGHT,
      },
      {
        id: 'community-feed-list',
        selector: '[data-tour="community-feed-list"]',
        title: 'Tương tác & Bình luận sử học',
        description:
          'Thả cảm xúc, lưu bài thảo luận quan trọng về tài khoản và trao đổi góc nhìn cùng cộng đồng.',
        placement: TourPlacement.TOP,
      },
    ],
  },
  [TourId.HISTORICAL_MAP]: {
    id: TourId.HISTORICAL_MAP,
    label: 'Bản đồ Lịch sử tương tác',
    steps: [
      {
        id: 'map-campaign-picker',
        selector: '[data-tour="map-campaign-picker"]',
        title: 'Chọn chiến dịch & giai đoạn',
        description:
          'Bấm vào thẻ này để chuyển nhanh giữa các chiến dịch hoặc mở Thư viện bản đồ 34 tỉnh/thành & lịch sử thế giới.',
        placement: TourPlacement.BOTTOM,
      },
      {
        id: 'map-display-options',
        selector: '[data-tour="map-display-options"]',
        title: 'Tùy chỉnh bản đồ nền & lớp hiển thị',
        description:
          'Đổi giao diện bản đồ nền, bật/tắt vùng ranh giới lãnh thổ và mũi tên diễn tiến chiến dịch.',
        placement: TourPlacement.LEFT,
      },
      {
        id: 'map-detail-drawer',
        selector: '[data-tour="map-detail-drawer"]',
        title: 'Hồ sơ điểm, So sánh & Ôn nhanh',
        description:
          'Xem chi tiết sự kiện tại điểm đang chọn, mở bài viết lịch sử đính kèm, đối chiếu lãnh thổ giữa 2 mốc hoặc làm câu hỏi Ôn nhanh.',
        placement: TourPlacement.LEFT,
      },
      {
        id: 'map-timeline-bar',
        selector: '[data-tour="map-timeline-bar"]',
        title: 'Chạy diễn tiến theo trục thời gian',
        description:
          'Bấm Chạy để xem diễn biến từng mốc trên bản đồ, điều chỉnh tốc độ, mở Danh sách mốc hoặc xem Chú giải ký hiệu.',
        placement: TourPlacement.TOP,
      },
    ],
  },
};

export function resolveStudyHubTourId(
  pathname?: string | null,
  tabParam?: string | null,
): TourId {
  if (
    tabParam === PracticeWorkspaceTab.FLASHCARDS ||
    pathname?.startsWith(LEGACY_LEARNING_PATHS.FLASHCARDS)
  ) {
    return TourId.FLASHCARDS;
  }
  if (
    tabParam === PracticeWorkspaceTab.MINDMAPS ||
    pathname?.startsWith(LEGACY_LEARNING_PATHS.MINDMAPS)
  ) {
    return TourId.MINDMAPS;
  }
  return TourId.PRACTICE;
}

function buildTourStorageKey(tourId: TourId, userId?: string | null): string {
  return userId
    ? `${TOUR_STORAGE_PREFIX}${userId}:${tourId}`
    : `${TOUR_STORAGE_PREFIX}${tourId}`;
}

export function hasSeenTour(tourId: TourId, userId?: string | null): boolean {
  if (typeof window === 'undefined') return true;
  try {
    if (userId && window.localStorage.getItem(buildTourStorageKey(tourId, userId))) {
      return true;
    }
    return Boolean(window.localStorage.getItem(buildTourStorageKey(tourId)));
  } catch {
    return true;
  }
}

export function markTourSeen(tourId: TourId, userId?: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(buildTourStorageKey(tourId, userId), '1');
  } catch {
    // Ignore private mode / quota limits
  }
}

export function resolveVisibleTourSteps(steps: readonly TourStep[]): TourStep[] {
  if (typeof document === 'undefined') return [...steps];
  return steps.filter((step) => {
    const el = document.querySelector<HTMLElement>(step.selector);
    if (!el) return false;
    return window.getComputedStyle(el).display !== CSS_DISPLAY_NONE;
  });
}

function clampCoord(value: number, min: number, max: number): number {
  if (max < min) return min;
  return Math.max(min, Math.min(value, max));
}

function resolveCandidatePlacement(
  target: RectBox,
  popover: { width: number; height: number },
  viewport: { width: number; height: number },
  preferred: TourPlacement,
): TourPlacement {
  if (preferred !== TourPlacement.AUTO) return preferred;
  const spaceBottom = viewport.height - (target.top + target.height);
  const spaceTop = target.top;
  const spaceRight = viewport.width - (target.left + target.width);
  const spaceLeft = target.left;

  if (spaceBottom >= popover.height + POPOVER_GAP + VIEWPORT_MARGIN) {
    return TourPlacement.BOTTOM;
  }
  if (spaceTop >= popover.height + POPOVER_GAP + VIEWPORT_MARGIN) {
    return TourPlacement.TOP;
  }
  if (spaceRight >= popover.width + POPOVER_GAP + VIEWPORT_MARGIN) {
    return TourPlacement.RIGHT;
  }
  if (spaceLeft >= popover.width + POPOVER_GAP + VIEWPORT_MARGIN) {
    return TourPlacement.LEFT;
  }
  return TourPlacement.BOTTOM;
}

export function computeTourPopoverPosition(
  target: RectBox,
  popover: { width: number; height: number },
  viewport: { width: number; height: number },
  preferred: TourPlacement = TourPlacement.AUTO,
): { top: number; left: number; placement: TourPlacement } {
  const placement = resolveCandidatePlacement(target, popover, viewport, preferred);
  const centerX = target.left + target.width / 2 - popover.width / 2;
  const centerY = target.top + target.height / 2 - popover.height / 2;

  let rawTop = target.top + target.height + POPOVER_GAP;
  let rawLeft = centerX;

  switch (placement) {
    case TourPlacement.TOP:
      rawTop = target.top - popover.height - POPOVER_GAP;
      rawLeft = centerX;
      break;
    case TourPlacement.RIGHT:
      rawTop = centerY;
      rawLeft = target.left + target.width + POPOVER_GAP;
      break;
    case TourPlacement.LEFT:
      rawTop = centerY;
      rawLeft = target.left - popover.width - POPOVER_GAP;
      break;
    default:
      rawTop = target.top + target.height + POPOVER_GAP;
      rawLeft = centerX;
      break;
  }

  return {
    top: clampCoord(rawTop, VIEWPORT_MARGIN, viewport.height - popover.height - VIEWPORT_MARGIN),
    left: clampCoord(rawLeft, VIEWPORT_MARGIN, viewport.width - popover.width - VIEWPORT_MARGIN),
    placement,
  };
}
