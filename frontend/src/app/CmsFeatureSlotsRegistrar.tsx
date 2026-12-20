'use client';

import {
  registerContentDocumentPreview,
  registerLessonInteractiveIslands,
  registerQuestionBankPicker,
} from '@/components/common/CmsFeatureSlots';
import { ContentDocumentPreviewRenderer } from '@/features/lessons/components/ContentDocumentPreviewRenderer';
import { QuestionBankPickerModal } from '@/features/quiz/components/QuestionBankPickerModal';
import { LessonInteractiveIslands } from '@/features/public-curriculum/components/hub/LessonQuizIslands';

registerQuestionBankPicker(QuestionBankPickerModal);
registerLessonInteractiveIslands(LessonInteractiveIslands);
registerContentDocumentPreview(ContentDocumentPreviewRenderer);

/**
 * Composition root phía Client cho các trang CMS Bài học / Bài viết:
 * gắn triển khai thực tế vào các slot DI của `features/lessons` mà không tạo phụ thuộc vòng.
 */
export function CmsFeatureSlotsRegistrar() {
  return null;
}
