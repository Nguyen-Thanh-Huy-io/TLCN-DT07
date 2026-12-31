import { ForbiddenException } from '@nestjs/common';
import { ContentStatus, UserRole } from '@prisma/client';
import {
  assertCanCreateManagedContent,
  assertCanReadManagedContent,
  assertCanWriteManagedContent,
  buildManagedContentVisibilityWhere,
  canArchiveOwnedContent,
  isArchiveStatusOnlyPatch,
  isOwnershipEnforcedModel,
} from './content-ownership.policy';

const OWNER_ID = 'editor-1';
const OTHER_EDITOR = { userId: 'editor-2', role: UserRole.MODERATOR };
const OWNER_EDITOR = { userId: OWNER_ID, role: UserRole.MODERATOR };
const OTHER_REVIEWER = { userId: 'reviewer-1', role: UserRole.ADMIN };
const SUPERADMIN = { userId: 'superadmin-1', role: UserRole.SUPERADMIN };

describe('ContentOwnershipPolicy', () => {
  it('chỉ áp dụng cách ly quyền sở hữu cho lesson và article', () => {
    expect(isOwnershipEnforcedModel('lesson')).toBe(true);
    expect(isOwnershipEnforcedModel('article')).toBe(true);
    expect(isOwnershipEnforcedModel('topic')).toBe(false);
    expect(isOwnershipEnforcedModel('learningPath')).toBe(false);
  });

  describe('assertCanReadManagedContent', () => {
    it('chặn Editor khác và Reviewer khác xem bản nháp DRAFT riêng tư', () => {
      const draft = { status: ContentStatus.DRAFT, createdBy: OWNER_ID };
      expect(() =>
        assertCanReadManagedContent(draft, OWNER_EDITOR),
      ).not.toThrow();
      expect(() =>
        assertCanReadManagedContent(draft, SUPERADMIN),
      ).not.toThrow();
      expect(() => assertCanReadManagedContent(draft, OTHER_EDITOR)).toThrow(
        ForbiddenException,
      );
      expect(() => assertCanReadManagedContent(draft, OTHER_REVIEWER)).toThrow(
        ForbiddenException,
      );
    });

    it('cho phép Reviewer xem PENDING_REVIEW/REJECTED/ARCHIVED của người khác nhưng chặn Editor khác', () => {
      for (const status of [
        ContentStatus.PENDING_REVIEW,
        ContentStatus.REJECTED,
        ContentStatus.ARCHIVED,
      ]) {
        const record = { status, createdBy: OWNER_ID };
        expect(() =>
          assertCanReadManagedContent(record, OTHER_REVIEWER),
        ).not.toThrow();
        expect(() => assertCanReadManagedContent(record, OTHER_EDITOR)).toThrow(
          ForbiddenException,
        );
      }
    });

    it('cho phép mọi nhân sự xem bài đã PUBLISHED', () => {
      const pub = { status: ContentStatus.PUBLISHED, createdBy: OWNER_ID };
      expect(() =>
        assertCanReadManagedContent(pub, OTHER_EDITOR),
      ).not.toThrow();
      expect(() =>
        assertCanReadManagedContent(pub, OTHER_REVIEWER),
      ).not.toThrow();
    });
  });

  describe('assertCanWriteManagedContent', () => {
    it('chặn Editor khác và Reviewer khác sửa hoặc xóa bài không phải của mình', () => {
      const pub = { status: ContentStatus.PUBLISHED, createdBy: OWNER_ID };
      expect(() =>
        assertCanWriteManagedContent(pub, OTHER_EDITOR, {
          method: 'PATCH',
          body: { title: 'Sửa ké' },
        }),
      ).toThrow(ForbiddenException);
      expect(() =>
        assertCanWriteManagedContent(pub, OTHER_REVIEWER, {
          method: 'PATCH',
          body: { title: 'Sửa ké' },
        }),
      ).toThrow(ForbiddenException);
      expect(() =>
        assertCanWriteManagedContent(pub, OTHER_REVIEWER, {
          method: 'DELETE',
        }),
      ).toThrow(ForbiddenException);
    });

    it('cho phép Reviewer lưu trữ (PUBLISHED → ARCHIVED) hoặc xuất bản lại (ARCHIVED → PUBLISHED) kèm archiveReason tùy chọn trên bài của MODERATOR/USER/legacy và chặn ARCHIVED → DRAFT cũng như bài của ADMIN/SUPERADMIN khác', () => {
      expect(
        isArchiveStatusOnlyPatch(
          'PATCH',
          { status: ContentStatus.ARCHIVED },
          ContentStatus.PUBLISHED,
        ),
      ).toBe(true);
      expect(
        isArchiveStatusOnlyPatch(
          'PATCH',
          {
            status: ContentStatus.ARCHIVED,
            archiveReason: 'Nội dung lỗi thời',
          },
          ContentStatus.PUBLISHED,
        ),
      ).toBe(true);
      expect(
        isArchiveStatusOnlyPatch(
          'PATCH',
          { status: ContentStatus.ARCHIVED, archiveReason: undefined },
          ContentStatus.PUBLISHED,
        ),
      ).toBe(true);
      expect(
        isArchiveStatusOnlyPatch(
          'PATCH',
          { status: ContentStatus.ARCHIVED, archiveReason: 123 },
          ContentStatus.PUBLISHED,
        ),
      ).toBe(false);
      expect(
        isArchiveStatusOnlyPatch(
          'PATCH',
          { status: ContentStatus.PUBLISHED },
          ContentStatus.ARCHIVED,
        ),
      ).toBe(true);
      expect(
        isArchiveStatusOnlyPatch(
          'PATCH',
          { status: ContentStatus.DRAFT },
          ContentStatus.ARCHIVED,
        ),
      ).toBe(false);
      expect(
        isArchiveStatusOnlyPatch(
          'PATCH',
          { archiveReason: 'Thiếu status' },
          ContentStatus.PUBLISHED,
        ),
      ).toBe(false);
      expect(
        canArchiveOwnedContent(OTHER_REVIEWER, OWNER_ID, UserRole.MODERATOR),
      ).toBe(true);
      expect(
        canArchiveOwnedContent(OTHER_REVIEWER, OWNER_ID, UserRole.USER),
      ).toBe(true);
      expect(canArchiveOwnedContent(OTHER_REVIEWER, null, null)).toBe(true);
      expect(
        canArchiveOwnedContent(
          OTHER_REVIEWER,
          OTHER_REVIEWER.userId,
          UserRole.ADMIN,
        ),
      ).toBe(true);
      expect(
        canArchiveOwnedContent(OTHER_REVIEWER, 'admin-2', UserRole.ADMIN),
      ).toBe(false);
      expect(
        canArchiveOwnedContent(
          OTHER_REVIEWER,
          SUPERADMIN.userId,
          UserRole.SUPERADMIN,
        ),
      ).toBe(false);
      expect(
        canArchiveOwnedContent(SUPERADMIN, 'admin-2', UserRole.ADMIN),
      ).toBe(false);
      expect(() =>
        assertCanWriteManagedContent(
          { status: ContentStatus.PUBLISHED, createdBy: OWNER_ID },
          OTHER_REVIEWER,
          {
            method: 'PATCH',
            body: {
              status: ContentStatus.ARCHIVED,
              archiveReason: 'Cần rà soát lại dữ kiện',
            },
            ownerRole: UserRole.MODERATOR,
          },
        ),
      ).not.toThrow();
      expect(() =>
        assertCanWriteManagedContent(
          { status: ContentStatus.ARCHIVED, createdBy: OWNER_ID },
          OTHER_REVIEWER,
          {
            method: 'PATCH',
            body: { status: ContentStatus.PUBLISHED },
            ownerRole: UserRole.MODERATOR,
          },
        ),
      ).not.toThrow();
      expect(() =>
        assertCanWriteManagedContent(
          { status: ContentStatus.ARCHIVED, createdBy: OWNER_ID },
          OTHER_REVIEWER,
          {
            method: 'PATCH',
            body: { status: ContentStatus.DRAFT },
            ownerRole: UserRole.MODERATOR,
          },
        ),
      ).toThrow(ForbiddenException);
      expect(() =>
        assertCanWriteManagedContent(
          { status: ContentStatus.PUBLISHED, createdBy: 'admin-2' },
          OTHER_REVIEWER,
          {
            method: 'PATCH',
            body: { status: ContentStatus.ARCHIVED },
            ownerRole: UserRole.ADMIN,
          },
        ),
      ).toThrow(ForbiddenException);
      expect(() =>
        assertCanWriteManagedContent(
          { status: ContentStatus.PUBLISHED, createdBy: SUPERADMIN.userId },
          OTHER_REVIEWER,
          {
            method: 'PATCH',
            body: { status: ContentStatus.ARCHIVED },
            ownerRole: UserRole.SUPERADMIN,
          },
        ),
      ).toThrow(ForbiddenException);
      // Kèm sửa tiêu đề khi lưu trữ vẫn bị chặn
      expect(() =>
        assertCanWriteManagedContent(
          { status: ContentStatus.PUBLISHED, createdBy: OWNER_ID },
          OTHER_REVIEWER,
          {
            method: 'PATCH',
            body: { status: ContentStatus.ARCHIVED, title: 'Đổi tên' },
            ownerRole: UserRole.MODERATOR,
          },
        ),
      ).toThrow(ForbiddenException);
    });

    it('tách bạch quyền Quản trị hệ thống: SUPERADMIN không tạo/sửa/lưu trữ/xóa bài biên tập', () => {
      const draft = { status: ContentStatus.DRAFT, createdBy: OWNER_ID };
      const published = {
        status: ContentStatus.PUBLISHED,
        createdBy: OWNER_ID,
      };
      expect(() => assertCanCreateManagedContent(OWNER_EDITOR)).not.toThrow();
      expect(() => assertCanCreateManagedContent(OTHER_REVIEWER)).not.toThrow();
      expect(() => assertCanCreateManagedContent(SUPERADMIN)).toThrow(
        ForbiddenException,
      );
      expect(() =>
        assertCanWriteManagedContent(draft, OWNER_EDITOR, {
          method: 'PATCH',
          body: { title: 'Cập nhật' },
        }),
      ).not.toThrow();
      expect(() =>
        assertCanWriteManagedContent(published, SUPERADMIN, {
          method: 'PATCH',
          body: { title: 'SuperAdmin sửa nội dung' },
        }),
      ).toThrow(ForbiddenException);
      expect(() =>
        assertCanWriteManagedContent(published, SUPERADMIN, {
          method: 'PATCH',
          body: { status: ContentStatus.ARCHIVED },
        }),
      ).toThrow(ForbiddenException);
      expect(() =>
        assertCanWriteManagedContent(draft, SUPERADMIN, {
          method: 'DELETE',
        }),
      ).toThrow(ForbiddenException);
    });
  });

  describe('buildManagedContentVisibilityWhere', () => {
    it('lọc đúng tầm nhìn mặc định theo vai trò và chế độ mineOnly', () => {
      expect(buildManagedContentVisibilityWhere(OWNER_EDITOR)).toEqual({
        OR: [{ createdBy: OWNER_ID }, { status: ContentStatus.PUBLISHED }],
      });
      expect(buildManagedContentVisibilityWhere(OTHER_REVIEWER)).toEqual({
        OR: [
          { createdBy: OTHER_REVIEWER.userId },
          { status: { not: ContentStatus.DRAFT } },
        ],
      });
      expect(buildManagedContentVisibilityWhere(SUPERADMIN)).toBeUndefined();
      expect(buildManagedContentVisibilityWhere(SUPERADMIN, true)).toEqual({
        createdBy: SUPERADMIN.userId,
      });
    });
  });
});
