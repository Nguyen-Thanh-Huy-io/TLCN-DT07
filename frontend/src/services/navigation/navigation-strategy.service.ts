import {
  NavGroupId,
  NAV_GROUP_TITLES,
  NAV_ITEM_LABELS,
  NavItemConfig,
  NavGroupConfig,
} from '@/constants/ui-theme';
import { IconName } from '@/constants/enums';
import { APP_ROUTES, NavigationPageKey } from '@/constants/routes';
import { PAGE_META } from '@/constants/ui-theme';

/**
 * Strategy Interface for Navigation Groups (Open-Closed Principle)
 */
export interface INavigationGroupStrategy {
  readonly groupId: NavGroupId;
  readonly title: string;
  getItems(): NavItemConfig[];
  matchesPage(pageKey: string): boolean;
  getItemByPage(pageKey: string): NavItemConfig | undefined;
}

/**
 * Strategy 0: Dashboard Overview (Tổng quan)
 */
export class DashboardNavStrategy implements INavigationGroupStrategy {
  readonly groupId = NavGroupId.DASHBOARD;
  readonly title = NAV_GROUP_TITLES[NavGroupId.DASHBOARD];

  private readonly items: NavItemConfig[] = [
    {
      id: 'nav-dashboard',
      label: NAV_ITEM_LABELS.DASHBOARD,
      icon: IconName.GRID,
      page: NavigationPageKey.CMS,
      route: APP_ROUTES.CMS,
      groupId: this.groupId,
      subtitle: 'Việc cần làm và tình trạng kho nội dung',
    },
  ];

  getItems(): NavItemConfig[] {
    return this.items;
  }

  matchesPage(pageKey: string): boolean {
    return [
      NavigationPageKey.CMS,
      NavigationPageKey.DASHBOARD,
    ].includes(pageKey as NavigationPageKey);
  }

  getItemByPage(pageKey: string): NavItemConfig | undefined {
    return this.matchesPage(pageKey) ? this.items[0] : undefined;
  }
}

/**
 * Strategy 1: Learning & Assessments (Quản trị Bài học & Quiz)
 */
export class LearningNavStrategy implements INavigationGroupStrategy {
  readonly groupId = NavGroupId.LEARNING;
  readonly title = NAV_GROUP_TITLES[NavGroupId.LEARNING];

  private readonly items: NavItemConfig[] = [
    {
      id: 'nav-lessons',
      label: NAV_ITEM_LABELS.LESSONS,
      icon: IconName.BOOK,
      page: NavigationPageKey.CURRICULUM,
      route: APP_ROUTES.CURRICULUM,
      groupId: this.groupId,
      subtitle: 'Lộ trình, chủ đề & bài giảng',
    },
    {
      id: 'nav-quizzes',
      label: NAV_ITEM_LABELS.QUIZZES,
      icon: IconName.SPARK,
      page: NavigationPageKey.QUIZZES,
      route: APP_ROUTES.QUIZZES,
      groupId: this.groupId,
      subtitle: 'Đề thi theo chủ đề & ngân hàng câu hỏi',
    },
  ];

  getItems(): NavItemConfig[] {
    return this.items;
  }

  matchesPage(pageKey: string): boolean {
    return [
      NavigationPageKey.CURRICULUM,
      NavigationPageKey.TOPICS,
      NavigationPageKey.LESSONS,
      NavigationPageKey.QUIZZES,
    ].includes(pageKey as NavigationPageKey);
  }

  getItemByPage(pageKey: string): NavItemConfig | undefined {
    return this.items.find((item) => item.page === pageKey) ?? this.items[0];
  }
}

/**
 * Strategy 3: Historical Knowledge Data (Kho Dữ liệu Lịch sử)
 */
export class KnowledgeNavStrategy implements INavigationGroupStrategy {
  readonly groupId = NavGroupId.KNOWLEDGE;
  readonly title = NAV_GROUP_TITLES[NavGroupId.KNOWLEDGE];

  private readonly items: NavItemConfig[] = [
    {
      id: 'nav-articles',
      label: NAV_ITEM_LABELS.ARTICLES,
      icon: IconName.FILE,
      page: NavigationPageKey.ARTICLES,
      route: APP_ROUTES.ARTICLES.LIST,
      groupId: this.groupId,
      subtitle: 'Nhân vật, sự kiện, di tích, triều đại…',
    },
    {
      id: 'nav-timelines',
      label: NAV_ITEM_LABELS.TIMELINES,
      icon: IconName.CLOCK,
      page: NavigationPageKey.TIMELINES,
      route: APP_ROUTES.TIMELINES.LIST,
      groupId: this.groupId,
      subtitle: 'Các mốc theo trình tự, trỏ tới bài viết',
    },
    {
      id: 'nav-categories',
      label: NAV_ITEM_LABELS.CATEGORIES,
      icon: IconName.FOLDER,
      page: NavigationPageKey.CATEGORIES,
      route: APP_ROUTES.CATEGORIES,
      groupId: this.groupId,
      subtitle: 'Bài viết thuộc loại gì',
    },
    {
      id: 'nav-tags',
      label: NAV_ITEM_LABELS.TAGS,
      icon: IconName.TAG,
      page: NavigationPageKey.TAGS,
      route: APP_ROUTES.TAGS.LIST,
      groupId: this.groupId,
      subtitle: 'Từ khoá tìm kiếm cho bài viết & bài học',
    },
  ];

  getItems(): NavItemConfig[] {
    return this.items;
  }

  matchesPage(pageKey: string): boolean {
    return this.items.some((item) => item.page === pageKey);
  }

  getItemByPage(pageKey: string): NavItemConfig | undefined {
    return this.items.find((item) => item.page === pageKey) ?? this.items[0];
  }
}

/**
 * Strategy 4: Review & Community (Kiểm duyệt & Cộng đồng)
 */
export class CommunityNavStrategy implements INavigationGroupStrategy {
  readonly groupId = NavGroupId.COMMUNITY;
  readonly title = NAV_GROUP_TITLES[NavGroupId.COMMUNITY];

  private readonly items: NavItemConfig[] = [
    {
      id: 'nav-review',
      label: NAV_ITEM_LABELS.REVIEW,
      icon: IconName.CHECK,
      page: NavigationPageKey.REVIEW,
      route: APP_ROUTES.REVIEW,
      groupId: this.groupId,
      subtitle: 'Bản sửa, bài viết, bài học, blog và báo cáo cộng đồng chờ xử lý',
    },
    {
      id: 'nav-blogs',
      label: NAV_ITEM_LABELS.BLOGS,
      icon: IconName.FILE,
      page: NavigationPageKey.BLOGS,
      route: APP_ROUTES.BLOGS,
      groupId: this.groupId,
      subtitle: 'Danh sách bài Blog chuyên khảo, ghim nổi bật và quản trị trạng thái',
    },
  ];

  getItems(): NavItemConfig[] {
    return this.items;
  }

  matchesPage(pageKey: string): boolean {
    return [
      NavigationPageKey.REVIEW,
      NavigationPageKey.BLOGS,
      NavigationPageKey.BLOG_REVIEW,
      NavigationPageKey.MODERATION,
    ].includes(pageKey as NavigationPageKey);
  }

  getItemByPage(pageKey: string): NavItemConfig | undefined {
    const normalized =
      pageKey === NavigationPageKey.BLOG_REVIEW ||
      pageKey === NavigationPageKey.MODERATION
        ? NavigationPageKey.REVIEW
        : (pageKey as NavigationPageKey);
    return this.items.find((item) => item.page === normalized) ?? this.items[0];
  }
}

/**
 * Strategy 5: System Administration & Governance (Hệ thống & Phân quyền)
 */
export class SystemNavStrategy implements INavigationGroupStrategy {
  readonly groupId = NavGroupId.SYSTEM;
  readonly title = NAV_GROUP_TITLES[NavGroupId.SYSTEM];

  private readonly items: NavItemConfig[] = [
    {
      id: 'nav-authors',
      label: NAV_ITEM_LABELS.AUTHORS,
      icon: IconName.USERS,
      page: NavigationPageKey.AUTHORS,
      route: APP_ROUTES.AUTHORS,
      groupId: this.groupId,
      subtitle: 'Giám sát nội dung theo Quản lý nội dung và Biên tập viên',
    },
    {
      id: 'nav-users',
      label: NAV_ITEM_LABELS.USERS,
      icon: IconName.SHIELD,
      page: NavigationPageKey.USERS,
      route: APP_ROUTES.USERS,
      groupId: this.groupId,
      subtitle: 'Tài khoản, vai trò & bảo mật',
    },
    {
      id: 'nav-gamification',
      label: NAV_ITEM_LABELS.GAMIFICATION,
      icon: IconName.SPARK,
      page: NavigationPageKey.GAMIFICATION,
      route: APP_ROUTES.GAMIFICATION,
      groupId: this.groupId,
      subtitle: 'Danh mục huy hiệu, XP và nhịp chuỗi học tập',
    },
  ];

  getItems(): NavItemConfig[] {
    return this.items;
  }

  matchesPage(pageKey: string): boolean {
    return [
      NavigationPageKey.AUTHORS,
      NavigationPageKey.USERS,
      NavigationPageKey.GAMIFICATION,
    ].includes(pageKey as NavigationPageKey);
  }

  getItemByPage(pageKey: string): NavItemConfig | undefined {
    return this.items.find((item) => item.page === pageKey) ?? this.items[0];
  }
}

/**
 * Navigation Facade (Facade Pattern): Provides unified navigation management
 */
export class NavigationFacade {
  private static instance: NavigationFacade;
  private readonly strategies: INavigationGroupStrategy[];

  private constructor() {
    this.strategies = [
      new DashboardNavStrategy(),
      new LearningNavStrategy(),
      new KnowledgeNavStrategy(),
      new CommunityNavStrategy(),
      new SystemNavStrategy(),
    ];
  }

  public static getInstance(): NavigationFacade {
    if (!NavigationFacade.instance) {
      NavigationFacade.instance = new NavigationFacade();
    }
    return NavigationFacade.instance;
  }

  /**
   * Get all navigation groups with their respective items
   */
  public getNavGroups(): NavGroupConfig[] {
    return this.strategies.map((strategy) => ({
      id: strategy.groupId,
      label: strategy.title,
      items: strategy.getItems(),
    }));
  }

  /**
   * Resolve which primary item on the sidebar should be highlighted active
   */
  public resolveActiveSidebarPage(pageKey: string): NavigationPageKey {
    switch (pageKey) {
      case NavigationPageKey.CMS:
      case NavigationPageKey.DASHBOARD:
        return NavigationPageKey.CMS;
      case NavigationPageKey.CURRICULUM:
      case NavigationPageKey.TOPICS:
      case NavigationPageKey.LESSONS:
        return NavigationPageKey.CURRICULUM;
      case NavigationPageKey.QUIZZES:
        return NavigationPageKey.QUIZZES;
      case NavigationPageKey.ARTICLES:
        return NavigationPageKey.ARTICLES;
      case NavigationPageKey.TIMELINES:
        return NavigationPageKey.TIMELINES;
      case NavigationPageKey.CATEGORIES:
        return NavigationPageKey.CATEGORIES;
      case NavigationPageKey.TAGS:
        return NavigationPageKey.TAGS;
      case NavigationPageKey.AUTHORS:
        return NavigationPageKey.AUTHORS;
      case NavigationPageKey.USERS:
        return NavigationPageKey.USERS;
      case NavigationPageKey.GAMIFICATION:
        return NavigationPageKey.GAMIFICATION;
      case NavigationPageKey.BLOGS:
        return NavigationPageKey.BLOGS;
      case NavigationPageKey.REVIEW:
      case NavigationPageKey.BLOG_REVIEW:
      case NavigationPageKey.MODERATION:
        return NavigationPageKey.REVIEW;
      default:
        return NavigationPageKey.CURRICULUM;
    }
  }

  /**
   * Resolve breadcrumb details based on active page
   */
  public resolveBreadcrumb(pageKey: string): {
    groupTitle: string;
    parentLabel?: string;
    parentRoute?: string;
    pageTitle: string;
    pageSubtitle: string;
    hierarchyTag?: string;
  } {
    const matchingStrategy = this.strategies.find((strat) =>
      strat.matchesPage(pageKey),
    );

    const groupTitle = matchingStrategy ? matchingStrategy.title : 'HISGO CMS';
    const item = matchingStrategy?.getItemByPage(pageKey);
    const meta = PAGE_META[pageKey as NavigationPageKey];

    const pageTitle = item?.label ?? meta?.title ?? 'Quản lý';
    const pageSubtitle = item?.subtitle ?? meta?.subtitle ?? '';

    return {
      groupTitle,
      parentLabel: undefined,
      parentRoute: undefined,
      pageTitle,
      pageSubtitle,
      hierarchyTag: item?.hierarchyTag,
    };
  }

  /**
   * Find item config by page key
   */
  public getItem(pageKey: string): NavItemConfig | undefined {
    for (const strategy of this.strategies) {
      const found = strategy.getItemByPage(pageKey);
      if (found) return found;
    }
    return undefined;
  }
}

/**
 * Export default singleton instance
 */
export const navigationFacade = NavigationFacade.getInstance();
