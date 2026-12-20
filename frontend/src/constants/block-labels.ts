export const CMS_BLOCK_TYPE_LABELS: Readonly<Record<string, string>> = {
  TEXT: 'Văn bản',
  HEADING: 'Tiêu đề mục',
  IMAGE: 'Hình ảnh & Tư liệu',
  VIDEO: 'Video tương tác',
  RESOURCE_LINK: 'Tài liệu tham khảo',
  TIMELINE: 'Mốc thời gian',
  MAP: 'Bản đồ lịch sử',
  CHARACTER: 'Hồ sơ lịch sử',
  COMPARISON_TABLE: 'Bảng so sánh',
  QUIZ: 'Ôn tập trắc nghiệm',
  FAQ: 'Hỏi – Đáp nhanh',
  SECTION_ROW: 'Khối chia cột',
  CALLOUT: 'Hộp ghi chú',
  QUOTE: 'Trích dẫn',
  DIVIDER: 'Đường phân cách',
};

export function getBlockLabel(
  type: string,
  fallback = 'Khối nội dung',
): string {
  return CMS_BLOCK_TYPE_LABELS[type] ?? fallback;
}
