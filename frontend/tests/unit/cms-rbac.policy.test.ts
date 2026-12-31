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
  it('tách bạch quyền tạo/sửa/lưu trữ/xóa của Quản trị hệ thống, giữ quyền giám sát và ghim nổi bật', () => {
    expect(canCmsAccess(SUPERADMIN, CmsAction.CREATE, CmsResource.ARTICLE)).toBe(false);
    expect(canCmsAccess(SUPERADMIN, CmsAction.CREATE, CmsResource.LESSON)).toBe(false);
    expect(canCmsAccess(SUPERADMIN, CmsAction.CREATE, CmsResource.QUIZ)).toBe(false);
    expect(canCmsAccess(SUPERADMIN, CmsAction.EDIT, CmsResource.ARTICLE, { createdBy: 'sa-1' })).toBe(false);
    expect(canCmsAccess(SUPERADMIN, CmsAction.DELETE, CmsResource.ARTICLE, { createdBy: 'editor-1' })).toBe(false);
    expect(canCmsAccess(SUPERADMIN, CmsAction.ARCHIVE, CmsResource.ARTICLE)).toBe(false);
    expect(canCmsAccess(SUPERADMIN, CmsAction.FEATURE, CmsResource.ARTICLE)).toBe(true);
    expect(canCmsAccess(SUPERADMIN, CmsAction.CREATE, CmsResource.TOPIC)).toBe(false);
    expect(canCmsAccess(EDITOR_1, CmsAction.CREATE, CmsResource.TOPIC)).toBe(false);
    expect(canCmsAccess(CONTENT_MGR, CmsAction.CREATE, CmsResource.TOPIC)).toBe(true);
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
    expect(canAccessCmsPageByPolicy(NavigationPageKey.CATEGORIES, USER_ROLE.SUPERADMIN)).toBe(false);

    expect(canAccessCmsPageByPolicy(NavigationPageKey.TAGS, USER_ROLE.SUPERADMIN)).toBe(false);
    expect(canAccessCmsPageByPolicy(NavigationPageKey.TAGS, USER_ROLE.ADMIN)).toBe(true);

    expect(canAccessCmsPageByPolicy(NavigationPageKey.AUTHORS, USER_ROLE.MODERATOR)).toBe(false);
    expect(canAccessCmsPageByPolicy(NavigationPageKey.AUTHORS, USER_ROLE.ADMIN)).toBe(true);
    expect(canAccessCmsPageByPolicy(NavigationPageKey.AUTHORS, USER_ROLE.SUPERADMIN)).toBe(true);
    expect(canCmsAccess(EDITOR_1, CmsAction.READ, CmsResource.AUTHOR_DIRECTORY)).toBe(false);
    expect(canCmsAccess(CONTENT_MGR, CmsAction.READ, CmsResource.AUTHOR_DIRECTORY)).toBe(true);
    expect(canCmsAccess(SUPERADMIN, CmsAction.READ, CmsResource.AUTHOR_DIRECTORY)).toBe(true);

    expect(canAccessCmsPageByPolicy(NavigationPageKey.ARTICLES, USER_ROLE.MODERATOR)).toBe(true);
    expect(canAccessCmsPageByPolicy(NavigationPageKey.ARTICLES, USER_ROLE.ADMIN)).toBe(true);
    expect(canAccessCmsPageByPolicy(NavigationPageKey.ARTICLES, USER_ROLE.SUPERADMIN)).toBe(false);

    expect(canAccessCmsPageByPolicy(NavigationPageKey.TIMELINES, USER_ROLE.MODERATOR)).toBe(true);
    expect(canAccessCmsPageByPolicy(NavigationPageKey.TIMELINES, USER_ROLE.ADMIN)).toBe(true);
    expect(canAccessCmsPageByPolicy(NavigationPageKey.TIMELINES, USER_ROLE.SUPERADMIN)).toBe(false);

    expect(canAccessCmsPageByPolicy(NavigationPageKey.CURRICULUM, USER_ROLE.SUPERADMIN)).toBe(false);
    expect(canAccessCmsPageByPolicy(NavigationPageKey.CURRICULUM, USER_ROLE.ADMIN)).toBe(true);
    expect(canAccessCmsPageByPolicy(NavigationPageKey.CURRICULUM, USER_ROLE.MODERATOR)).toBe(true);

    expect(canAccessCmsPageByPolicy(NavigationPageKey.QUIZZES, USER_ROLE.SUPERADMIN)).toBe(false);
    expect(canAccessCmsPageByPolicy(NavigationPageKey.QUIZZES, USER_ROLE.ADMIN)).toBe(true);
    expect(canAccessCmsPageByPolicy(NavigationPageKey.QUIZZES, USER_ROLE.MODERATOR)).toBe(true);

    expect(canAccessCmsPageByPolicy(NavigationPageKey.USERS, USER_ROLE.SUPERADMIN)).toBe(true);
    expect(canAccessCmsPageByPolicy(NavigationPageKey.USERS, USER_ROLE.ADMIN)).toBe(false);

    expect(canAccessCmsPageByPolicy(NavigationPageKey.BLOGS, USER_ROLE.ADMIN)).toBe(true);
    expect(canAccessCmsPageByPolicy(NavigationPageKey.BLOGS, USER_ROLE.SUPERADMIN)).toBe(false);
    expect(canAccessCmsPageByPolicy(NavigationPageKey.BLOGS, USER_ROLE.MODERATOR)).toBe(false);
    expect(canAccessCmsPageByPolicy(NavigationPageKey.BLOGS, USER_ROLE.USER)).toBe(false);
  });

  it('mở quyền Timeline cho Editor/Admin theo quyền sở hữu và tách bạch SuperAdmin chỉ đọc giám sát', () => {
    const timelineOfEditor1 = { createdBy: 'editor-1', createdByRole: USER_ROLE.MODERATOR };
    const timelineOfAdmin1 = { createdBy: 'cm-1', createdByRole: USER_ROLE.ADMIN };

    expect(canCmsAccess(EDITOR_1, CmsAction.CREATE, CmsResource.TIMELINE)).toBe(true);
    expect(canCmsAccess(EDITOR_1, CmsAction.EDIT, CmsResource.TIMELINE, timelineOfEditor1)).toBe(true);
    expect(canCmsAccess(EDITOR_1, CmsAction.DELETE, CmsResource.TIMELINE, timelineOfEditor1)).toBe(true);
    expect(canCmsAccess(EDITOR_2, CmsAction.EDIT, CmsResource.TIMELINE, timelineOfEditor1)).toBe(false);
    expect(canCmsAccess(EDITOR_2, CmsAction.DELETE, CmsResource.TIMELINE, timelineOfEditor1)).toBe(false);
    expect(canCmsAccess(EDITOR_1, CmsAction.ARCHIVE, CmsResource.TIMELINE, timelineOfEditor1)).toBe(false);
    expect(canCmsAccess(EDITOR_1, CmsAction.REVIEW, CmsResource.TIMELINE, timelineOfEditor1)).toBe(false);

    expect(canCmsAccess(CONTENT_MGR, CmsAction.CREATE, CmsResource.TIMELINE)).toBe(true);
    expect(canCmsAccess(CONTENT_MGR, CmsAction.EDIT, CmsResource.TIMELINE, timelineOfAdmin1)).toBe(true);
    expect(canCmsAccess(CONTENT_MGR, CmsAction.EDIT, CmsResource.TIMELINE, timelineOfEditor1)).toBe(false);
    expect(canCmsAccess(CONTENT_MGR, CmsAction.REVIEW, CmsResource.TIMELINE, timelineOfEditor1)).toBe(true);
    expect(canCmsAccess(CONTENT_MGR, CmsAction.REVIEW, CmsResource.TIMELINE, timelineOfAdmin1)).toBe(false);

    expect(canCmsAccess(SUPERADMIN, CmsAction.CREATE, CmsResource.TIMELINE)).toBe(false);
    expect(canCmsAccess(SUPERADMIN, CmsAction.EDIT, CmsResource.TIMELINE, timelineOfEditor1)).toBe(false);
    expect(canCmsAccess(SUPERADMIN, CmsAction.DELETE, CmsResource.TIMELINE, timelineOfEditor1)).toBe(false);
    expect(canCmsAccess(SUPERADMIN, CmsAction.ARCHIVE, CmsResource.TIMELINE, timelineOfAdmin1)).toBe(false);
  });

  it('áp dụng phân cấp quyền Lưu trữ: Admin lưu trữ được Editor/legacy/chính mình nhưng không lưu trữ Admin khác hoặc SuperAdmin', () => {
    const editorArticle = { createdBy: 'editor-1', createdByRole: USER_ROLE.MODERATOR };
    const legacyArticle = { createdBy: 'editor-1', createdByRole: null };
    const ownAdminArticle = { createdBy: 'cm-1', createdByRole: USER_ROLE.ADMIN };
    const otherAdminArticle = { createdBy: 'cm-2', createdByRole: USER_ROLE.ADMIN };
    const superAdminArticle = { createdBy: 'sa-1', createdByRole: USER_ROLE.SUPERADMIN };

    expect(canCmsAccess(CONTENT_MGR, CmsAction.ARCHIVE, CmsResource.ARTICLE, editorArticle)).toBe(true);
    expect(canCmsAccess(CONTENT_MGR, CmsAction.ARCHIVE, CmsResource.ARTICLE, legacyArticle)).toBe(true);
    expect(canCmsAccess(CONTENT_MGR, CmsAction.ARCHIVE, CmsResource.ARTICLE, ownAdminArticle)).toBe(true);
    expect(canCmsAccess(CONTENT_MGR, CmsAction.ARCHIVE, CmsResource.ARTICLE, otherAdminArticle)).toBe(false);
    expect(canCmsAccess(CONTENT_MGR, CmsAction.ARCHIVE, CmsResource.ARTICLE, superAdminArticle)).toBe(false);

    expect(canCmsAccess(SUPERADMIN, CmsAction.ARCHIVE, CmsResource.ARTICLE, otherAdminArticle)).toBe(false);
    expect(canCmsAccess(SUPERADMIN, CmsAction.ARCHIVE, CmsResource.ARTICLE, editorArticle)).toBe(false);
    expect(canCmsAccess(EDITOR_1, CmsAction.ARCHIVE, CmsResource.ARTICLE, editorArticle)).toBe(false);

    expect(canCmsAccess(CONTENT_MGR, CmsAction.ARCHIVE, CmsResource.LESSON, otherAdminArticle)).toBe(false);
    expect(canCmsAccess(CONTENT_MGR, CmsAction.ARCHIVE, CmsResource.TIMELINE, otherAdminArticle)).toBe(false);
    expect(canCmsAccess(CONTENT_MGR, CmsAction.ARCHIVE, CmsResource.TIMELINE, editorArticle)).toBe(true);

    const userQuiz = { createdBy: 'user-1', createdByRole: USER_ROLE.USER };
    expect(canCmsAccess(CONTENT_MGR, CmsAction.ARCHIVE, CmsResource.QUIZ, editorArticle)).toBe(true);
    expect(canCmsAccess(CONTENT_MGR, CmsAction.ARCHIVE, CmsResource.QUIZ, userQuiz)).toBe(true);
    expect(canCmsAccess(CONTENT_MGR, CmsAction.ARCHIVE, CmsResource.QUIZ, legacyArticle)).toBe(true);
    expect(canCmsAccess(CONTENT_MGR, CmsAction.ARCHIVE, CmsResource.QUIZ, ownAdminArticle)).toBe(true);
    expect(canCmsAccess(CONTENT_MGR, CmsAction.ARCHIVE, CmsResource.QUIZ, otherAdminArticle)).toBe(false);
    expect(canCmsAccess(CONTENT_MGR, CmsAction.ARCHIVE, CmsResource.QUIZ, superAdminArticle)).toBe(false);
    expect(canCmsAccess(SUPERADMIN, CmsAction.ARCHIVE, CmsResource.QUIZ, editorArticle)).toBe(false);
    expect(canCmsAccess(EDITOR_1, CmsAction.ARCHIVE, CmsResource.QUIZ, editorArticle)).toBe(false);
  });
});
