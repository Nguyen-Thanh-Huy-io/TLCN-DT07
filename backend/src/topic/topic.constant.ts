/**
 * Hằng số cấu hình phân cấp cho Chủ đề lịch sử (Topic Hierarchy Constants)
 * Tuân thủ quy tắc Không Magic String
 */

export const TOPIC_HIERARCHY_CONFIG = {
  /**
   * Giới hạn độ sâu phân cấp an toàn của chủ đề (hỗ trợ đệ quy N cấp, chống vòng lặp sâu bất thường)
   */
  MAX_DEPTH: 20,

  /**
   * Thời gian lưu cache Redis cho Topic (giây)
   */
  CACHE_TTL: 300,

  /**
   * Tiền tố Cache Redis
   */
  CACHE_PREFIX: 'topic:list',
  CACHE_DETAIL_PREFIX: 'topic:detail',
  CACHE_TREE_PREFIX: 'topic:tree',
} as const;

export const TOPIC_ERROR_CODES = {
  HAS_DEPENDENTS: 'TOPIC_HAS_DEPENDENTS',
} as const;

export const TOPIC_ERROR_MESSAGES = {
  NOT_FOUND: 'Chủ đề lịch sử không tồn tại',
  PARENT_NOT_FOUND: 'Chủ đề cha được chỉ định không tồn tại',
  SELF_PARENT: 'Một chủ đề không thể làm chủ đề cha của chính nó',
  MAX_DEPTH_EXCEEDED: 'Vượt quá giới hạn phân cấp an toàn tối đa (20 cấp)',
  CYCLE_DETECTED:
    'Phát hiện chu trình lặp: Chủ đề cha được chọn là chủ đề con/cháu của chủ đề hiện tại',
  CHILD_NOT_BELONG_TO_PARENT: 'Chủ đề con không thuộc về chủ đề cha này',
  CHILD_IDS_REQUIRED: 'Danh sách mã chủ đề con (childIds) không được để trống',
  REORDER_EMPTY: 'Danh sách sắp xếp lại thứ tự (items) không được để trống',
  CANNOT_DELETE_PUBLISHED:
    'Không thể xóa chủ đề đang xuất bản. Hãy chuyển sang Lưu trữ hoặc Nháp trước.',
  ARCHIVE_HAS_PUBLISHED_DEPENDENTS: (parts: string[]) =>
    `Không thể lưu trữ chủ đề đang có ${parts.join(', ')} đang xuất bản. Hãy chuyển hoặc lưu trữ nội dung con trước.`,
  HAS_DEPENDENTS: (
    children: number,
    lessons: number,
    timelines = 0,
    articles = 0,
  ) =>
    `Không xoá được: chủ đề còn ${children} chủ đề con, ${lessons} bài học, ${timelines} dòng thời gian và ${articles} bài viết. Hãy chuyển hoặc xoá chúng trước.`,
} as const;

export const TOPIC_SUCCESS_MESSAGES = {
  REORDER_SUCCESS: 'Đã cập nhật thứ tự hiển thị các chủ đề thành công',
} as const;
