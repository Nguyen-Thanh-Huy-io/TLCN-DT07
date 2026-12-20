import { ContentStatus, UserRole } from '@prisma/client';

/**
 * Vai trò trong hệ thống (giữ nguyên enum UserRole sẵn có):
 *  - USER        Học viên: đăng ký lộ trình, đọc bài, làm quiz.
 *  - MODERATOR   Biên tập viên: soạn/sửa nội dung của mình, dùng Category/Tag có sẵn, gửi duyệt.
 *  - ADMIN       Quản lý nội dung: soạn/sửa bài của mình, quản lý Category/Tag/Topic, duyệt & xuất bản (4-eyes).
 *  - SUPERADMIN  Quản trị hệ thống: quản lý tài khoản/role, Category/Tag/Topic, ghim nổi bật, lưu trữ/xóa khẩn cấp
 *                (tách bạch nghiệp vụ — không trực tiếp tạo/sửa bài học, bài viết, quiz hay duyệt bài).
 */
export const ROLE_GROUPS = {
  STAFF: [UserRole.MODERATOR, UserRole.ADMIN, UserRole.SUPERADMIN],
  CONTENT_AUTHORS: [UserRole.MODERATOR, UserRole.ADMIN],
  CONTENT_REVIEWERS: [UserRole.ADMIN],
  TAXONOMY_MANAGERS: [UserRole.ADMIN, UserRole.SUPERADMIN],
  REVIEWERS: [UserRole.ADMIN, UserRole.SUPERADMIN],
  SUPERADMIN: [UserRole.SUPERADMIN],
} as const;

export const ROLES_METADATA_KEY = 'access:roles';
export const CONTENT_RESOURCE_METADATA_KEY = 'access:content-resource';

/** Trạng thái biên tập viên được tự đặt cho nội dung. */
export const EDITOR_ALLOWED_STATUSES: ReadonlyArray<string> = [
  ContentStatus.DRAFT,
  ContentStatus.PENDING_REVIEW,
];

/** Nội dung ở các trạng thái này đã/đang công khai: biên tập viên không được sửa hay xóa. */
export const LOCKED_FOR_EDITORS: ReadonlyArray<string> = [
  ContentStatus.PUBLISHED,
  ContentStatus.ARCHIVED,
];

export const ACCESS_MESSAGES = {
  FORBIDDEN_ROLE: 'Tài khoản của bạn không có quyền thực hiện thao tác này.',
  EDITOR_CANNOT_PUBLISH:
    'Biên tập viên chỉ được lưu nháp hoặc gửi duyệt — việc xuất bản do người duyệt thực hiện.',
  EDITOR_LOCKED:
    'Nội dung đã xuất bản/lưu trữ: cần người duyệt chuyển về bản nháp trước khi biên tập viên chỉnh sửa.',
  LESSON_PUBLISH_VIA_REVIEW:
    'Xuất bản hoặc từ chối bài học phải thực hiện qua chức năng Duyệt bài.',
  EDITORIAL_PUBLISH_VIA_REVIEW:
    'Xuất bản hoặc từ chối bài học/bài viết phải thực hiện qua chức năng Duyệt bài.',
  CANNOT_REVIEW_OWN: 'Bạn không thể tự duyệt bài học do chính mình biên soạn.',
  NOT_IN_REVIEW: 'Chỉ duyệt được bài học đang ở trạng thái chờ duyệt.',
  ARCHIVE_ONLY_PUBLISHED:
    'Chỉ lưu trữ được nội dung đang xuất bản (bản nháp thì xoá hoặc giữ nháp).',
  ARCHIVED_RESTORE_TO_DRAFT:
    'Nội dung đang lưu trữ chỉ khôi phục được về bản nháp, rồi mới gửi duyệt / xuất bản lại.',
  NOT_CONTENT_OWNER:
    'Chỉ tác giả tạo nội dung mới được chỉnh sửa hoặc xóa bài này.',
  SUPERADMIN_NO_EDITORIAL_WRITE:
    'Tài khoản Quản trị hệ thống không trực tiếp tạo hoặc chỉnh sửa nội dung biên tập — chỉ Quản lý nội dung và Biên tập viên thực hiện.',
  PRIVATE_DRAFT_FORBIDDEN:
    'Nội dung này đang ở trạng thái riêng tư của tác giả khác, bạn không có quyền xem.',
} as const;
