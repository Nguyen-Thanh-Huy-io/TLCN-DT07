import { FAQ_INITIAL_VISIBLE_DEFAULT } from '../constants/lesson.constants';
import type { FaqBlockData, FaqQuestionItem } from '../types/block-builder.types';

export const INTERACTIVE_FAQ_PLACEHOLDER_ATTR = 'data-interactive-faq';

/** Lọc các mục Hỏi – Đáp có nội dung câu hỏi hợp lệ. */
export function getValidFaqItems(block: Pick<FaqBlockData, 'items'>): FaqQuestionItem[] {
  if (!Array.isArray(block.items)) return [];
  return block.items.filter((item) => Boolean(item?.question?.trim()));
}

/** Chuẩn hóa số câu hỏi hiển thị ban đầu (0 = hiển thị tất cả). */
export function resolveFaqInitialVisibleCount(raw?: number): number {
  if (raw === 0) return 0;
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
    return Math.floor(raw);
  }
  return FAQ_INITIAL_VISIBLE_DEFAULT;
}

/** Strategy cập nhật tập ID câu hỏi đang mở (độc quyền 1 câu hoặc mở nhiều câu). */
export function toggleFaqOpenIds(
  current: ReadonlySet<string>,
  itemId: string,
  allowMultipleOpen: boolean,
): Set<string> {
  if (allowMultipleOpen) {
    const next = new Set(current);
    if (next.has(itemId)) {
      next.delete(itemId);
    } else {
      next.add(itemId);
    }
    return next;
  }
  if (current.has(itemId)) {
    return new Set();
  }
  return new Set([itemId]);
}

/** Khối FAQ cần hydrate interactive island khi có ít nhất 1 câu hỏi hợp lệ. */
export function isInteractiveFaqBlock(block: FaqBlockData): boolean {
  return getValidFaqItems(block).length > 0;
}
