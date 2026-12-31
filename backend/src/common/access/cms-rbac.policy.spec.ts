import { UserRole } from '@prisma/client';
import {
  CmsAction,
  CmsResource,
  resolvePolicyRoles,
  roleAllowsPolicy,
} from './cms-rbac.policy';

describe('CMS_RBAC_POLICY (Single Source of Truth)', () => {
  it('Category, Tag & Topic: chỉ Quản lý nội dung (ADMIN) được tạo/sửa/xóa; MODERATOR & SUPERADMIN chỉ đọc', () => {
    for (const resource of [
      CmsResource.CATEGORY,
      CmsResource.TAG,
      CmsResource.TOPIC,
    ]) {
      expect(
        roleAllowsPolicy(UserRole.MODERATOR, resource, CmsAction.READ),
      ).toBe(true);
      expect(
        roleAllowsPolicy(UserRole.SUPERADMIN, resource, CmsAction.READ),
      ).toBe(true);
      for (const action of [
        CmsAction.CREATE,
        CmsAction.UPDATE,
        CmsAction.DELETE,
      ]) {
        expect(roleAllowsPolicy(UserRole.MODERATOR, resource, action)).toBe(
          false,
        );
        expect(roleAllowsPolicy(UserRole.ADMIN, resource, action)).toBe(true);
        expect(roleAllowsPolicy(UserRole.SUPERADMIN, resource, action)).toBe(
          false,
        );
      }
    }
  });

  it('Bài viết, Bài học, Dòng thời gian, Quiz & Câu hỏi: chỉ Biên tập viên & Quản lý nội dung được tạo/sửa (SuperAdmin bị tách bạch)', () => {
    for (const resource of [
      CmsResource.ARTICLE,
      CmsResource.LESSON,
      CmsResource.TIMELINE,
      CmsResource.QUIZ,
      CmsResource.QUESTION,
    ]) {
      expect(
        roleAllowsPolicy(UserRole.MODERATOR, resource, CmsAction.CREATE),
      ).toBe(true);
      expect(roleAllowsPolicy(UserRole.ADMIN, resource, CmsAction.CREATE)).toBe(
        true,
      );
      expect(
        roleAllowsPolicy(UserRole.SUPERADMIN, resource, CmsAction.CREATE),
      ).toBe(false);
      expect(
        roleAllowsPolicy(UserRole.SUPERADMIN, resource, CmsAction.UPDATE),
      ).toBe(false);
      // SuperAdmin chỉ có quyền đọc giám sát, không tạo/sửa/xóa nội dung biên tập
      expect(
        roleAllowsPolicy(UserRole.SUPERADMIN, resource, CmsAction.READ),
      ).toBe(true);
      expect(
        roleAllowsPolicy(UserRole.SUPERADMIN, resource, CmsAction.DELETE),
      ).toBe(false);
    }
  });

  it('Kiểm duyệt & Lưu trữ & Lịch sử phiên bản: chỉ Quản lý nội dung / Biên tập viên (tách bạch SUPERADMIN)', () => {
    expect(resolvePolicyRoles(CmsResource.ARTICLE, CmsAction.REVIEW)).toEqual([
      UserRole.ADMIN,
    ]);
    expect(resolvePolicyRoles(CmsResource.LESSON, CmsAction.REVIEW)).toEqual([
      UserRole.ADMIN,
    ]);
    expect(resolvePolicyRoles(CmsResource.ARTICLE, CmsAction.ARCHIVE)).toEqual([
      UserRole.ADMIN,
    ]);
    expect(resolvePolicyRoles(CmsResource.LESSON, CmsAction.ARCHIVE)).toEqual([
      UserRole.ADMIN,
    ]);
    expect(resolvePolicyRoles(CmsResource.TIMELINE, CmsAction.ARCHIVE)).toEqual(
      [UserRole.ADMIN],
    );
    expect(resolvePolicyRoles(CmsResource.QUIZ, CmsAction.ARCHIVE)).toEqual([
      UserRole.ADMIN,
    ]);
    expect(
      roleAllowsPolicy(UserRole.MODERATOR, CmsResource.QUIZ, CmsAction.ARCHIVE),
    ).toBe(false);
    expect(
      roleAllowsPolicy(
        UserRole.SUPERADMIN,
        CmsResource.QUIZ,
        CmsAction.ARCHIVE,
      ),
    ).toBe(false);
    expect(resolvePolicyRoles(CmsResource.REVISION, CmsAction.READ)).toEqual([
      UserRole.MODERATOR,
      UserRole.ADMIN,
    ]);
    expect(resolvePolicyRoles(CmsResource.REVISION, CmsAction.REVIEW)).toEqual([
      UserRole.ADMIN,
    ]);
    expect(
      resolvePolicyRoles(CmsResource.REVIEW_QUEUE, CmsAction.READ),
    ).toEqual([UserRole.ADMIN]);
  });

  it('Tài khoản & Ghim bài nổi bật: chỉ Quản trị hệ thống (SUPERADMIN)', () => {
    expect(resolvePolicyRoles(CmsResource.USER, CmsAction.CREATE)).toEqual([
      UserRole.SUPERADMIN,
    ]);
    expect(resolvePolicyRoles(CmsResource.ARTICLE, CmsAction.FEATURE)).toEqual([
      UserRole.SUPERADMIN,
    ]);
  });
});
