import { RevisionFieldKind } from '@/constants/enums';
import type { RevisionContentType } from '@/services/entities/content-revision.service';

export enum RevisionDiffLayoutMode {
  SPLIT = 'split',
  UNIFIED = 'unified',
  FULL = 'full',
}

export enum RevisionEntryMark {
  ADD = 'add',
  DEL = 'del',
  EDIT = 'edit',
  MOVE = 'move',
  SAME = 'same',
}

export enum DiffPaneTone {
  OLD = 'old',
  NEW = 'new',
}

export const TIMELINE_CONTENT_TYPE: RevisionContentType = 'TIMELINE';

export interface RevisionFieldMeta {
  readonly key: string;
  readonly label: string;
  readonly kind: RevisionFieldKind;
  readonly ref?: 'topic' | 'category' | 'tag';
}

export const TIMELINE_MAP_FIELD_KEYS: ReadonlySet<string> = new Set([
  'mapPins',
  'territories',
  'routes',
]);

const ORDER_FIELD: RevisionFieldMeta = {
  key: 'displayOrder',
  label: 'Thứ tự hiển thị',
  kind: RevisionFieldKind.TEXT,
};

/**
 * Danh sách trường biên tập của từng loại nội dung — đồng bộ với REVISION_FIELDS phía backend
 * để khi bỏ chọn "Chỉ hiển thị nội dung thay đổi", người dùng thấy đầy đủ cả trường giữ nguyên.
 */
export const REVISION_FIELD_META: Record<
  RevisionContentType,
  readonly RevisionFieldMeta[]
> = {
  LESSON: [
    { key: 'title', label: 'Tiêu đề', kind: RevisionFieldKind.TEXT },
    { key: 'description', label: 'Mô tả ngắn', kind: RevisionFieldKind.LONGTEXT },
    { key: 'topicId', label: 'Chủ đề', kind: RevisionFieldKind.REF, ref: 'topic' },
    { key: 'content', label: 'Nội dung bài học', kind: RevisionFieldKind.BLOCKS },
    { key: 'difficulty', label: 'Độ khó', kind: RevisionFieldKind.TEXT },
    { key: 'thumbnailUrl', label: 'Ảnh đại diện', kind: RevisionFieldKind.IMAGE },
    { key: 'sourceReferenceNote', label: 'Ghi chú nguồn', kind: RevisionFieldKind.LONGTEXT },
    ORDER_FIELD,
  ],
  ARTICLE: [
    { key: 'title', label: 'Tiêu đề', kind: RevisionFieldKind.TEXT },
    { key: 'categoryId', label: 'Chuyên mục', kind: RevisionFieldKind.REF, ref: 'category' },
    { key: 'topicId', label: 'Chủ đề', kind: RevisionFieldKind.REF, ref: 'topic' },
    { key: 'tagIds', label: 'Tag', kind: RevisionFieldKind.REFS, ref: 'tag' },
    { key: 'summary', label: 'Tóm tắt', kind: RevisionFieldKind.LONGTEXT },
    { key: 'contentBlocks', label: 'Nội dung', kind: RevisionFieldKind.BLOCKS },
    { key: 'coverImageUrl', label: 'Ảnh bìa', kind: RevisionFieldKind.IMAGE },
    { key: 'coverCaption', label: 'Chú thích ảnh bìa', kind: RevisionFieldKind.TEXT },
    { key: 'dateText', label: 'Nhãn niên đại', kind: RevisionFieldKind.TEXT },
    { key: 'startYear', label: 'Năm bắt đầu', kind: RevisionFieldKind.TEXT },
    { key: 'endYear', label: 'Năm kết thúc', kind: RevisionFieldKind.TEXT },
    { key: 'metadata', label: 'Hồ sơ mở rộng', kind: RevisionFieldKind.OBJECT },
    ORDER_FIELD,
  ],
  TIMELINE: [
    { key: 'title', label: 'Tiêu đề', kind: RevisionFieldKind.TEXT },
    { key: 'topicId', label: 'Chủ đề', kind: RevisionFieldKind.REF, ref: 'topic' },
    { key: 'description', label: 'Mô tả', kind: RevisionFieldKind.LONGTEXT },
    { key: 'coverImageUrl', label: 'Ảnh bìa', kind: RevisionFieldKind.IMAGE },
    ORDER_FIELD,
    { key: 'nodes', label: 'Danh sách mốc', kind: RevisionFieldKind.BLOCKS },
    { key: 'mapPins', label: 'Ghim bản đồ', kind: RevisionFieldKind.BLOCKS },
    { key: 'territories', label: 'Ranh giới lãnh thổ', kind: RevisionFieldKind.BLOCKS },
    { key: 'routes', label: 'Tuyến đường bản đồ', kind: RevisionFieldKind.BLOCKS },
  ],
  TOPIC: [
    { key: 'name', label: 'Tên chủ đề', kind: RevisionFieldKind.TEXT },
    { key: 'eyebrow', label: 'Dòng nhỏ phía trên', kind: RevisionFieldKind.TEXT },
    { key: 'description', label: 'Mô tả', kind: RevisionFieldKind.LONGTEXT },
    { key: 'parentId', label: 'Chủ đề cha', kind: RevisionFieldKind.REF, ref: 'topic' },
    { key: 'icon', label: 'Biểu tượng', kind: RevisionFieldKind.TEXT },
    { key: 'coverImageUrl', label: 'Ảnh bìa', kind: RevisionFieldKind.IMAGE },
    { key: 'isSequential', label: 'Học tuần tự', kind: RevisionFieldKind.BOOL },
    { key: 'isFeatured', label: 'Nổi bật', kind: RevisionFieldKind.BOOL },
    ORDER_FIELD,
  ],
  LEARNING_PATH: [
    { key: 'title', label: 'Tên lộ trình', kind: RevisionFieldKind.TEXT },
    { key: 'description', label: 'Mô tả', kind: RevisionFieldKind.LONGTEXT },
    { key: 'coverImageUrl', label: 'Ảnh bìa', kind: RevisionFieldKind.IMAGE },
    { key: 'pathType', label: 'Kiểu lộ trình', kind: RevisionFieldKind.TEXT },
    { key: 'isSequential', label: 'Học tuần tự', kind: RevisionFieldKind.BOOL },
    ORDER_FIELD,
  ],
  CHAPTER: [
    { key: 'title', label: 'Tên chương', kind: RevisionFieldKind.TEXT },
    { key: 'description', label: 'Mô tả', kind: RevisionFieldKind.LONGTEXT },
    ORDER_FIELD,
  ],
};
