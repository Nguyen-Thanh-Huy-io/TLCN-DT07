import { UserRole } from '@prisma/client';
import { ROLE_GROUPS } from './access.constant';

export enum CmsResource {
  USER = 'USER',
  CATEGORY = 'CATEGORY',
  TAG = 'TAG',
  TOPIC = 'TOPIC',
  ARTICLE = 'ARTICLE',
  LESSON = 'LESSON',
  TIMELINE = 'TIMELINE',
  QUIZ = 'QUIZ',
  QUESTION = 'QUESTION',
  REVISION = 'REVISION',
  REVIEW_QUEUE = 'REVIEW_QUEUE',
}

export enum CmsAction {
  READ = 'READ',
  CREATE = 'CREATE',
  UPDATE = 'UPDATE',
  DELETE = 'DELETE',
  ARCHIVE = 'ARCHIVE',
  REVIEW = 'REVIEW',
  FEATURE = 'FEATURE',
}

/**
 * Bảng Ma trận RBAC tập trung duy nhất cho toàn bộ CMS Backend (Single Source of Truth).
 * Khi cần điều chỉnh phân quyền vai trò, chỉ sửa đúng bảng này — mọi Controller dùng `@RequirePolicy`
 * và `ContentOwnershipPolicy` sẽ tự đồng bộ theo nguyên tắc OCP.
 */
export const CMS_RBAC_POLICY: Record<
  CmsResource,
  Partial<Record<CmsAction, readonly UserRole[]>>
> = {
  [CmsResource.USER]: {
    [CmsAction.READ]: ROLE_GROUPS.SUPERADMIN,
    [CmsAction.CREATE]: ROLE_GROUPS.SUPERADMIN,
    [CmsAction.UPDATE]: ROLE_GROUPS.SUPERADMIN,
    [CmsAction.DELETE]: ROLE_GROUPS.SUPERADMIN,
  },
  [CmsResource.CATEGORY]: {
    [CmsAction.READ]: ROLE_GROUPS.STAFF,
    [CmsAction.CREATE]: ROLE_GROUPS.CONTENT_REVIEWERS,
    [CmsAction.UPDATE]: ROLE_GROUPS.CONTENT_REVIEWERS,
    [CmsAction.DELETE]: ROLE_GROUPS.CONTENT_REVIEWERS,
  },
  [CmsResource.TAG]: {
    [CmsAction.READ]: ROLE_GROUPS.STAFF,
    [CmsAction.CREATE]: ROLE_GROUPS.CONTENT_REVIEWERS,
    [CmsAction.UPDATE]: ROLE_GROUPS.CONTENT_REVIEWERS,
    [CmsAction.DELETE]: ROLE_GROUPS.CONTENT_REVIEWERS,
  },
  [CmsResource.TOPIC]: {
    [CmsAction.READ]: ROLE_GROUPS.STAFF,
    [CmsAction.CREATE]: ROLE_GROUPS.CONTENT_REVIEWERS,
    [CmsAction.UPDATE]: ROLE_GROUPS.CONTENT_REVIEWERS,
    [CmsAction.DELETE]: ROLE_GROUPS.CONTENT_REVIEWERS,
  },
  [CmsResource.ARTICLE]: {
    [CmsAction.READ]: ROLE_GROUPS.STAFF,
    [CmsAction.CREATE]: ROLE_GROUPS.CONTENT_AUTHORS,
    [CmsAction.UPDATE]: ROLE_GROUPS.CONTENT_AUTHORS,
    [CmsAction.DELETE]: ROLE_GROUPS.CONTENT_AUTHORS,
    [CmsAction.ARCHIVE]: ROLE_GROUPS.CONTENT_REVIEWERS,
    [CmsAction.REVIEW]: ROLE_GROUPS.CONTENT_REVIEWERS,
    [CmsAction.FEATURE]: ROLE_GROUPS.SUPERADMIN,
  },
  [CmsResource.LESSON]: {
    [CmsAction.READ]: ROLE_GROUPS.STAFF,
    [CmsAction.CREATE]: ROLE_GROUPS.CONTENT_AUTHORS,
    [CmsAction.UPDATE]: ROLE_GROUPS.CONTENT_AUTHORS,
    [CmsAction.DELETE]: ROLE_GROUPS.CONTENT_AUTHORS,
    [CmsAction.ARCHIVE]: ROLE_GROUPS.CONTENT_REVIEWERS,
    [CmsAction.REVIEW]: ROLE_GROUPS.CONTENT_REVIEWERS,
  },
  [CmsResource.TIMELINE]: {
    [CmsAction.READ]: ROLE_GROUPS.STAFF,
    [CmsAction.CREATE]: ROLE_GROUPS.CONTENT_AUTHORS,
    [CmsAction.UPDATE]: ROLE_GROUPS.CONTENT_AUTHORS,
    [CmsAction.DELETE]: ROLE_GROUPS.CONTENT_AUTHORS,
    [CmsAction.ARCHIVE]: ROLE_GROUPS.CONTENT_REVIEWERS,
    [CmsAction.REVIEW]: ROLE_GROUPS.CONTENT_REVIEWERS,
  },
  [CmsResource.QUIZ]: {
    [CmsAction.READ]: ROLE_GROUPS.STAFF,
    [CmsAction.CREATE]: ROLE_GROUPS.CONTENT_AUTHORS,
    [CmsAction.UPDATE]: ROLE_GROUPS.CONTENT_AUTHORS,
    [CmsAction.DELETE]: ROLE_GROUPS.CONTENT_AUTHORS,
    [CmsAction.ARCHIVE]: ROLE_GROUPS.CONTENT_REVIEWERS,
  },
  [CmsResource.QUESTION]: {
    [CmsAction.READ]: ROLE_GROUPS.STAFF,
    [CmsAction.CREATE]: ROLE_GROUPS.CONTENT_AUTHORS,
    [CmsAction.UPDATE]: ROLE_GROUPS.CONTENT_AUTHORS,
    [CmsAction.DELETE]: ROLE_GROUPS.CONTENT_AUTHORS,
  },
  [CmsResource.REVISION]: {
    [CmsAction.READ]: ROLE_GROUPS.CONTENT_AUTHORS,
    [CmsAction.REVIEW]: ROLE_GROUPS.CONTENT_REVIEWERS,
  },
  [CmsResource.REVIEW_QUEUE]: {
    [CmsAction.READ]: ROLE_GROUPS.CONTENT_REVIEWERS,
  },
};

export function resolvePolicyRoles(
  resource: CmsResource,
  action: CmsAction,
): readonly UserRole[] {
  return CMS_RBAC_POLICY[resource]?.[action] ?? [];
}

export function roleAllowsPolicy(
  role: string | null | undefined,
  resource: CmsResource,
  action: CmsAction,
): boolean {
  if (!role) return false;
  return (resolvePolicyRoles(resource, action) as readonly string[]).includes(
    role,
  );
}
