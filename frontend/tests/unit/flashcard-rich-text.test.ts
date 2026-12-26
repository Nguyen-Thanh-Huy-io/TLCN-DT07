import { describe, expect, it } from 'vitest';
import { MAX_CARD_SIDE_LENGTH } from '@/features/flashcards/constants/flashcard.constants';
import {
  appendFlashcardImageMarkdown,
  applyFlashcardTextFormat,
  FlashcardBlockKind,
  FlashcardFormatAction,
  FlashcardInlineKind,
  parseFlashcardRichSegments,
} from '@/features/flashcards/utils/flashcard-rich-text.util';

describe('flashcard-rich-text.util', () => {
  it('bọc đoạn chọn bằng in đậm (**...**) và in nghiêng (*...*)', () => {
    const bold = applyFlashcardTextFormat('Ngô Quyền', 0, 9, FlashcardFormatAction.BOLD);
    expect(bold.nextValue).toBe('**Ngô Quyền**');
    expect(bold.nextStart).toBe(2);
    expect(bold.nextEnd).toBe(11);

    const italic = applyFlashcardTextFormat('Năm 938', 4, 7, FlashcardFormatAction.ITALIC);
    expect(italic.nextValue).toBe('Năm *938*');
  });

  it('thêm và gỡ gạch đầu dòng cho nhiều dòng đang chọn', () => {
    const added = applyFlashcardTextFormat(
      'Ý một\nÝ hai',
      0,
      11,
      FlashcardFormatAction.BULLET,
    );
    expect(added.nextValue).toBe('• Ý một\n• Ý hai');

    const removed = applyFlashcardTextFormat(
      added.nextValue,
      0,
      added.nextValue.length,
      FlashcardFormatAction.BULLET,
    );
    expect(removed.nextValue).toBe('Ý một\nÝ hai');
  });

  it('chuyển đổi IN HOA / chữ thường theo tiếng Việt', () => {
    const upper = applyFlashcardTextFormat(
      'điện biên phủ',
      0,
      13,
      FlashcardFormatAction.UPPERCASE,
    );
    expect(upper.nextValue).toBe('ĐIỆN BIÊN PHỦ');

    const lower = applyFlashcardTextFormat(
      upper.nextValue,
      0,
      upper.nextValue.length,
      FlashcardFormatAction.UPPERCASE,
    );
    expect(lower.nextValue).toBe('điện biên phủ');
  });

  it('giữ nguyên nội dung khi vượt giới hạn MAX_CARD_SIDE_LENGTH (4000)', () => {
    const maxText = 'a'.repeat(MAX_CARD_SIDE_LENGTH);
    const formatted = applyFlashcardTextFormat(maxText, 0, 5, FlashcardFormatAction.BOLD);
    expect(formatted.nextValue).toBe(maxText);
    expect(appendFlashcardImageMarkdown(maxText, 'https://example.com/a.png')).toBe(maxText);
  });

  it('appendFlashcardImageMarkdown chấp nhận URL an toàn và từ chối scheme nguy hiểm', () => {
    const safe = appendFlashcardImageMarkdown('Mốc 1954', 'https://cdn.hisgo.io.vn/dbp.png', 'Điện Biên Phủ');
    expect(safe).toBe('Mốc 1954\n![Điện Biên Phủ](https://cdn.hisgo.io.vn/dbp.png)');

    expect(appendFlashcardImageMarkdown('Mốc', 'javascript:alert(1)')).toBe('Mốc');
    expect(appendFlashcardImageMarkdown('Mốc', 'data:image/svg+xml,<svg/>')).toBe('Mốc');
  });

  it('parseFlashcardRichSegments phân tích đúng text/bold/italic/image và chặn URL nguy hiểm', () => {
    const raw = [
      '**Ngô Quyền** đánh tan *Nam Hán* năm 938',
      '![Lược đồ](https://upload.wikimedia.org/bach-dang.png)',
      '![XSS](javascript:alert(1))',
    ].join('\n');

    const blocks = parseFlashcardRichSegments(raw);
    expect(blocks).toEqual([
      {
        kind: FlashcardBlockKind.LINE,
        segments: [
          { kind: FlashcardInlineKind.BOLD, text: 'Ngô Quyền' },
          { kind: FlashcardInlineKind.TEXT, text: ' đánh tan ' },
          { kind: FlashcardInlineKind.ITALIC, text: 'Nam Hán' },
          { kind: FlashcardInlineKind.TEXT, text: ' năm 938' },
        ],
      },
      {
        kind: FlashcardBlockKind.IMAGE,
        alt: 'Lược đồ',
        url: 'https://upload.wikimedia.org/bach-dang.png',
      },
    ]);
  });
});
