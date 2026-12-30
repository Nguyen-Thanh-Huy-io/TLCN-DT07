'use client';

import React, { useMemo } from 'react';
import {
  DocumentPreviewKind,
  registerContentDocumentPreview,
  registerLessonInteractiveIslands,
} from '@/components/common/CmsFeatureSlots';
import { ContentDocumentPreviewRenderer } from '@/features/lessons/components/ContentDocumentPreviewRenderer';
import { LessonInteractiveIslands } from '@/features/public-curriculum/components/hub/LessonQuizIslands';
import { RevisionDiff } from '@/features/revisions/RevisionDiff';
import type {
  RevisionChange,
  RevisionLabels,
} from '@/services/entities/content-revision.service';
import {
  PublicRevisionContentKind,
  type PublicRevisionDocumentSnapshot,
} from '@/services/public/public-content.service';

// Đăng ký DI slot phía public để trình xem toàn bài và RevisionBlockVisualCompare
// đều render đầy đủ mọi khối tương tác (ảnh, video, âm thanh, bản đồ, bảng, quiz...).
registerContentDocumentPreview(ContentDocumentPreviewRenderer);
registerLessonInteractiveIslands(LessonInteractiveIslands);

const PUBLIC_HIDDEN_CHANGE_KEYS: ReadonlySet<string> = new Set([
  'displayOrder',
  'orderIndex',
  'slug',
  'isFeatured',
  'status',
]);

function mapSnapshotToPreviewRecord(
  contentKind: PublicRevisionContentKind,
  doc: PublicRevisionDocumentSnapshot,
): Record<string, unknown> {
  if (contentKind === PublicRevisionContentKind.LESSON) {
    return {
      title: doc.title,
      description: doc.summary,
      thumbnailUrl: doc.coverImageUrl,
      content: doc.blocks,
      sourceReferenceNote: doc.sources.join('\n'),
    };
  }
  return {
    title: doc.title,
    summary: doc.summary,
    dateText: doc.dateText,
    coverImageUrl: doc.coverImageUrl,
    contentBlocks: doc.blocks,
    metadata: { sources: doc.sources },
  };
}

export interface RevisionDocumentViewerProps {
  document: PublicRevisionDocumentSnapshot;
  previousDocument: PublicRevisionDocumentSnapshot | null;
  showChanges: boolean;
  changes?: RevisionChange[];
  labels?: RevisionLabels;
  contentKind?: PublicRevisionContentKind;
}

/**
 * Hiển thị lịch sử phiên bản công khai:
 * - Bật `showChanges` (khi có bản trước): render `RevisionDiff` đầy đủ 2 khu (Thông tin + Nội dung)
 *   với toàn bộ 15 loại khối trực quan và ẩn các khóa kỹ thuật nội bộ.
 * - Tắt `showChanges` (hoặc v1): render toàn bài qua `ContentDocumentPreviewRenderer`.
 */
export function RevisionDocumentViewer({
  document: doc,
  previousDocument: prev,
  showChanges,
  changes = [],
  labels = {},
  contentKind = PublicRevisionContentKind.ARTICLE,
}: RevisionDocumentViewerProps) {
  const diffEnabled = showChanges && Boolean(prev);

  const publicChanges = useMemo(
    () => changes.filter((change) => !PUBLIC_HIDDEN_CHANGE_KEYS.has(change.key)),
    [changes],
  );

  const previewRecord = useMemo(
    () => mapSnapshotToPreviewRecord(contentKind, doc),
    [contentKind, doc],
  );

  if (diffEnabled) {
    return <RevisionDiff changes={publicChanges} labels={labels} />;
  }

  const previewKind =
    contentKind === PublicRevisionContentKind.LESSON
      ? DocumentPreviewKind.LESSON
      : DocumentPreviewKind.ARTICLE;

  return (
    <ContentDocumentPreviewRenderer
      kind={previewKind}
      record={previewRecord}
      labels={labels}
      compact
    />
  );
}
