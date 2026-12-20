import { NavigationPageKey } from '@/constants/routes';
import { USER_ROLE } from './public-auth.service';

export enum CmsResource {
  USER = 'USER',
  CATEGORY = 'CATEGORY',
  TAG = 'TAG',
  TOPIC = 'TOPIC',
  ARTICLE = 'ARTICLE',
  LESSON = 'LESSON',
  QUIZ = 'QUIZ',
  QUESTION = 'QUESTION',
  REVIEW_QUEUE = 'REVIEW_QUEUE',
  GAMIFICATION = 'GAMIFICATION',
}

export enum CmsAction {
  READ = 'READ',
  CREATE = 'CREATE',
  EDIT = 'EDIT',
  DELETE = 'DELETE',
  ARCHIVE = 'ARCHIVE',
  REVIEW = 'REVIEW',
  FEATURE = 'FEATURE',
}

export enum CmsOwnershipScope {
  MINE = 'MINE',
  ALL = 'ALL',
}

export interface CmsAccessActor {
  id?: string | null;
  role?: string | null;
}

export interface CmsAccessSubject {
  createdBy?: string | null;
}

const ROLE_STAFF: readonly string[] = [
  USER_ROLE.MODERATOR,
  USER_ROLE.ADMIN,
  USER_ROLE.SUPERADMIN,
];
const ROLE_AUTHORS: readonly string[] = [USER_ROLE.MODERATOR, USER_ROLE.ADMIN];
const ROLE_TAXONOMY: readonly string[] = [USER_ROLE.ADMIN, USER_ROLE.SUPERADMIN];
const ROLE_REVIEWERS: readonly string[] = [USER_ROLE.ADMIN];
const ROLE_SUPERADMIN: readonly string[] = [USER_ROLE.SUPERADMIN];

/** Tài nguyên áp dụng cách ly quyền sở hữu theo tác giả (`createdBy === actor.id`). */
const OWNERSHIP_SCOPED_RESOURCES: ReadonlySet<CmsResource> = new Set([
  CmsResource.ARTICLE,
  CmsResource.LESSON,
]);

/**
 * Bảng Ma trận RBAC tập trung duy nhất ở Frontend (đồng bộ 1-1 với Backend `CMS_RBAC_POLICY`).
 * Mọi màn hình CMS chỉ gọi `useCmsAccess().can(action, resource, subject)` — tuyệt đối không
 * tự viết điều kiện `role === ...` hay `item.createdBy === user.id` rải rác trong UI.
 */
export const CMS_RBAC_POLICY: Record<
  CmsResource,
  Partial<Record<CmsAction, readonly string[]>>
> = {
  [CmsResource.USER]: {
    [CmsAction.READ]: ROLE_SUPERADMIN,
    [CmsAction.CREATE]: ROLE_SUPERADMIN,
    [CmsAction.EDIT]: ROLE_SUPERADMIN,
    [CmsAction.DELETE]: ROLE_SUPERADMIN,
  },
  [CmsResource.CATEGORY]: {
    [CmsAction.READ]: ROLE_STAFF,
    [CmsAction.CREATE]: ROLE_TAXONOMY,
    [CmsAction.EDIT]: ROLE_TAXONOMY,
    [CmsAction.DELETE]: ROLE_TAXONOMY,
  },
  [CmsResource.TAG]: {
    [CmsAction.READ]: ROLE_STAFF,
    [CmsAction.CREATE]: ROLE_TAXONOMY,
    [CmsAction.EDIT]: ROLE_TAXONOMY,
    [CmsAction.DELETE]: ROLE_TAXONOMY,
  },
  [CmsResource.TOPIC]: {
    [CmsAction.READ]: ROLE_STAFF,
    [CmsAction.CREATE]: ROLE_STAFF,
    [CmsAction.EDIT]: ROLE_STAFF,
    [CmsAction.DELETE]: ROLE_STAFF,
  },
  [CmsResource.ARTICLE]: {
    [CmsAction.READ]: ROLE_STAFF,
    [CmsAction.CREATE]: ROLE_AUTHORS,
    [CmsAction.EDIT]: ROLE_AUTHORS,
    [CmsAction.DELETE]: ROLE_STAFF,
    [CmsAction.ARCHIVE]: ROLE_TAXONOMY,
    [CmsAction.REVIEW]: ROLE_REVIEWERS,
    [CmsAction.FEATURE]: ROLE_SUPERADMIN,
  },
  [CmsResource.LESSON]: {
    [CmsAction.READ]: ROLE_STAFF,
    [CmsAction.CREATE]: ROLE_AUTHORS,
    [CmsAction.EDIT]: ROLE_AUTHORS,
    [CmsAction.DELETE]: ROLE_STAFF,
    [CmsAction.ARCHIVE]: ROLE_TAXONOMY,
    [CmsAction.REVIEW]: ROLE_REVIEWERS,
  },
  [CmsResource.QUIZ]: {
    [CmsAction.READ]: ROLE_STAFF,
    [CmsAction.CREATE]: ROLE_AUTHORS,
    [CmsAction.EDIT]: ROLE_AUTHORS,
    [CmsAction.DELETE]: ROLE_STAFF,
  },
  [CmsResource.QUESTION]: {
    [CmsAction.READ]: ROLE_STAFF,
    [CmsAction.CREATE]: ROLE_AUTHORS,
    [CmsAction.EDIT]: ROLE_AUTHORS,
    [CmsAction.DELETE]: ROLE_STAFF,
  },
  [CmsResource.REVIEW_QUEUE]: {
    [CmsAction.READ]: ROLE_REVIEWERS,
    [CmsAction.REVIEW]: ROLE_REVIEWERS,
  },
  [CmsResource.GAMIFICATION]: {
    [CmsAction.READ]: ROLE_TAXONOMY,
    [CmsAction.EDIT]: ROLE_TAXONOMY,
  },
};

/** Ánh xạ trang CMS → tài nguyên + hành động để Sidebar & CmsAccessGate tra cứu tập trung. */
export const CMS_PAGE_POLICY: Partial<
  Record<NavigationPageKey, { resource: CmsResource; action: CmsAction }>
> = {
  [NavigationPageKey.REVIEW]: {
    resource: CmsResource.REVIEW_QUEUE,
    action: CmsAction.READ,
  },
  [NavigationPageKey.BLOG_REVIEW]: {
    resource: CmsResource.REVIEW_QUEUE,
    action: CmsAction.READ,
  },
  [NavigationPageKey.MODERATION]: {
    resource: CmsResource.REVIEW_QUEUE,
    action: CmsAction.READ,
  },
  [NavigationPageKey.CATEGORIES]: {
    resource: CmsResource.CATEGORY,
    action: CmsAction.CREATE,
  },
  [NavigationPageKey.TAGS]: {
    resource: CmsResource.TAG,
    action: CmsAction.CREATE,
  },
  [NavigationPageKey.USERS]: {
    resource: CmsResource.USER,
    action: CmsAction.READ,
  },
  [NavigationPageKey.GAMIFICATION]: {
    resource: CmsResource.GAMIFICATION,
    action: CmsAction.READ,
  },
};

function hasPolicyRole(
  role: string | null | undefined,
  resource: CmsResource,
  action: CmsAction,
): boolean {
  if (!role) return false;
  return (CMS_RBAC_POLICY[resource]?.[action] ?? []).includes(role);
}

function isOwner(
  actor: CmsAccessActor | null | undefined,
  subject: CmsAccessSubject | undefined,
): boolean {
  return Boolean(actor?.id && subject?.createdBy && subject.createdBy === actor.id);
}

/**
 * Hàm đánh giá quyền tập trung duy nhất (Role + Ownership + 4-Eyes).
 */
export function canCmsAccess(
  actor: CmsAccessActor | null | undefined,
  action: CmsAction,
  resource: CmsResource,
  subject?: CmsAccessSubject,
): boolean {
  const role = actor?.role;
  if (!hasPolicyRole(role, resource, action)) {
    return false;
  }

  if (action === CmsAction.REVIEW && subject) {
    return !isOwner(actor, subject);
  }

  if (!OWNERSHIP_SCOPED_RESOURCES.has(resource) || !subject) {
    return true;
  }

  if (action === CmsAction.EDIT) {
    return isOwner(actor, subject);
  }

  if (action === CmsAction.DELETE) {
    return role === USER_ROLE.SUPERADMIN || isOwner(actor, subject);
  }

  return true;
}

export function canAccessCmsPageByPolicy(
  page: string,
  role?: string | null,
): boolean {
  if (!role || !ROLE_STAFF.includes(role)) {
    return false;
  }
  const rule = CMS_PAGE_POLICY[page as NavigationPageKey];
  if (!rule) {
    return true;
  }
  return hasPolicyRole(role, rule.resource, rule.action);
}

export function getDefaultOwnershipScope(
  actor?: CmsAccessActor | null,
): CmsOwnershipScope {
  return actor?.role === USER_ROLE.SUPERADMIN
    ? CmsOwnershipScope.ALL
    : CmsOwnershipScope.MINE;
}

const RESOURCE_VI_LABELS: Partial<Record<CmsResource, string>> = {
  [CmsResource.ARTICLE]: 'bài viết',
  [CmsResource.LESSON]: 'bài học',
};

export function getReadOnlyBannerMessage(
  actor: CmsAccessActor | null | undefined,
  resource: CmsResource,
): string {
  const label = RESOURCE_VI_LABELS[resource] ?? 'nội dung';
  if (actor?.role === USER_ROLE.SUPERADMIN) {
    return `Tài khoản Quản trị hệ thống không trực tiếp tạo hoặc chỉnh sửa ${label} — chỉ xem và thực hiện thao tác quản trị (lưu trữ / xóa khẩn cấp).`;
  }
  return `Nội dung ${label} này thuộc tác giả khác — bạn đang xem ở chế độ chỉ đọc. Chỉ tác giả gốc mới được chỉnh sửa.`;
}
