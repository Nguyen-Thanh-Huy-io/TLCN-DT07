import { ContentStatus, Prisma } from '@prisma/client';

/**
 * Quy tắc sắp xếp tất định (deterministic) cho Dòng thời gian khi một Chủ đề (Topic)
 * có nhiều Dòng thời gian (quan hệ 1:N): ưu tiên `displayOrder` tăng dần,
 * nếu cùng thứ tự thì lấy bản tạo trước (`createdAt` tăng dần).
 */
export const PRIMARY_TIMELINE_ORDER_BY: Prisma.TimelineOrderByWithRelationInput[] =
  [{ displayOrder: 'asc' }, { createdAt: 'asc' }];

/**
 * Select chuẩn để lấy dòng thời gian mặc định/chính (primary) đã xuất bản của một Topic
 * khi cần một `timelineSlug` đại diện (ví dụ: liên kết từ đề luyện tập, lịch sử học tập).
 */
export const PRIMARY_PUBLISHED_TIMELINE_SLUG_SELECT = {
  where: { status: ContentStatus.PUBLISHED },
  orderBy: PRIMARY_TIMELINE_ORDER_BY,
  take: 1,
  select: { slug: true },
} satisfies Prisma.Topic$timelinesArgs;

/**
 * Quy tắc sắp xếp tất định cho các liên kết bài viết ↔ mốc dòng thời gian theo dòng thời gian chính.
 */
export const PRIMARY_TIMELINE_NODE_LINK_ORDER_BY: Prisma.TimelineNodeArticleOrderByWithRelationInput[] =
  [
    { node: { timeline: { displayOrder: 'asc' } } },
    { node: { timeline: { createdAt: 'asc' } } },
  ];
