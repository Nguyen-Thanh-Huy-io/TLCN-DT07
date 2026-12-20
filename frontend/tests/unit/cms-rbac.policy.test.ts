import { describe, expect, it } from 'vitest';
import { NavigationPageKey } from '@/constants/routes';
import { USER_ROLE } from '@/services/auth/public-auth.service';
import {
  canAccessCmsPageByPolicy,
  canCmsAccess,
  CmsAction,
  CmsOwnershipScope,
  CmsResource,
  getDefaultOwnershipScope,
} from '@/services/auth/cms-rbac.policy';

const EDITOR_1 = { id: 'editor-1', role: USER_ROLE.MODERATOR };
const EDITOR_2 = { id: 'editor-2', role: USER_ROLE.MODERATOR };
const CONTENT_MGR = { id: 'cm-1', role: USER_ROLE.ADMIN };
const SUPERADMIN = { id: 'sa-1', role: USER_ROLE.SUPERADMIN };

describe('Frontend CMS_RBAC_POLICY (Single Source of Truth)', () => {
  it('tách bạch quyền tạo/sửa của Quản trị hệ thống nhưng giữ quyền giám sát, ghim nổi bật và lưu trữ/xóa khẩn cấp', () => {
    expect(canCmsAccess(SUPERADMIN, CmsAction.CREATE, CmsResource.ARTICLE)).toBe(false);
    expect(canCmsAccess(SUPERADMIN, CmsAction.CREATE, CmsResource.LESSON)).toBe(false);
    expect(canCmsAccess(SUPERADMIN, CmsAction.CREATE, CmsResource.QUIZ)).toBe(false);
    expect(canCmsAccess(SUPERADMIN, CmsAction.EDIT, CmsResource.ARTICLE, { createdBy: 'sa-1' })).toBe(false);
    expect(canCmsAccess(SUPERADMIN, CmsAction.DELETE, CmsResource.ARTICLE, { createdBy: 'editor-1' })).toBe(true);
    expect(canCmsAccess(SUPERADMIN, CmsAction.ARCHIVE, CmsResource.ARTICLE)).toBe(true);
    expect(canCmsAccess(SUPERADMIN, CmsAction.FEATURE, CmsResource.ARTICLE)).toBe(true);
    expect(getDefaultOwnershipScope(SUPERADMIN)).toBe(CmsOwnershipScope.ALL);
  });

  it('cách ly quyền sở hữu tác giả & nguyên tắc duyệt 4-eyes', () => {
    const articleOfEditor1 = { createdBy: 'editor-1' };
    expect(canCmsAccess(EDITOR_1, CmsAction.EDIT, CmsResource.ARTICLE, articleOfEditor1)).toBe(true);
    expect(canCmsAccess(EDITOR_2, CmsAction.EDIT, CmsResource.ARTICLE, articleOfEditor1)).toBe(false);
    expect(canCmsAccess(EDITOR_2, CmsAction.DELETE, CmsResource.ARTICLE, articleOfEditor1)).toBe(false);
    expect(canCmsAccess(CONTENT_MGR, CmsAction.EDIT, CmsResource.ARTICLE, articleOfEditor1)).toBe(false);
    expect(canCmsAccess(CONTENT_MGR, CmsAction.REVIEW, CmsResource.ARTICLE, articleOfEditor1)).toBe(true);
    expect(canCmsAccess(CONTENT_MGR, CmsAction.REVIEW, CmsResource.ARTICLE, { createdBy: 'cm-1' })).toBe(false);
    expect(getDefaultOwnershipScope(EDITOR_1)).toBe(CmsOwnershipScope.MINE);
    expect(getDefaultOwnershipScope(CONTENT_MGR)).toBe(CmsOwnershipScope.MINE);
  });

  it('đồng bộ quyền truy cập trang CMS / Sidebar theo CMS_PAGE_POLICY', () => {
    expect(canAccessCmsPageByPolicy(NavigationPageKey.REVIEW, USER_ROLE.ADMIN)).toBe(true);
    expect(canAccessCmsPageByPolicy(NavigationPageKey.REVIEW, USER_ROLE.MODERATOR)).toBe(false);
    expect(canAccessCmsPageByPolicy(NavigationPageKey.REVIEW, USER_ROLE.SUPERADMIN)).toBe(false);

    expect(canAccessCmsPageByPolicy(NavigationPageKey.CATEGORIES, USER_ROLE.MODERATOR)).toBe(false);
    expect(canAccessCmsPageByPolicy(NavigationPageKey.CATEGORIES, USER_ROLE.ADMIN)).toBe(true);
    expect(canAccessCmsPageByPolicy(NavigationPageKey.CATEGORIES, USER_ROLE.SUPERADMIN)).toBe(true);

    expect(canAccessCmsPageByPolicy(NavigationPageKey.USERS, USER_ROLE.SUPERADMIN)).toBe(true);
    expect(canAccessCmsPageByPolicy(NavigationPageKey.USERS, USER_ROLE.ADMIN)).toBe(false);
  });
});
