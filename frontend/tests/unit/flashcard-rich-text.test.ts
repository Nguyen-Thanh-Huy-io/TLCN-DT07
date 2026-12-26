import { describe, expect, it } from 'vitest';
import { MAX_CARD_SIDE_LENGTH } from '@/features/flashcards/constants/flashcard.constants';
import {
  appendFlashcardImageMarkdown,
  applyFlashcardTextFormat,
  composeFlashcardContent,
  editorHtmlToFlashcardText,
  FlashcardBlockKind,
  FlashcardFormatAction,
  FlashcardInlineKind,
  flashcardTextToEditorHtml,
  parseFlashcardRichSegments,
  splitFlashcardTextAndImages,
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

  it('tách riêng chữ và ảnh (phục hồi cả ảnh bị bọc **...** ở editor cũ)', () => {
    const raw = [
      '**Chiến thắng** *năm 938*',
      '**![images](http://localhost:5000/uploads/bach-dang.jpg)**',
      '![XSS](javascript:alert(1))',
    ].join('\n');

    const { textContent, images } = splitFlashcardTextAndImages(raw);
    expect(textContent).toBe('**Chiến thắng** *năm 938*');
    expect(images).toEqual([
      { alt: 'images', url: 'http://localhost:5000/uploads/bach-dang.jpg' },
    ]);

    const parsed = parseFlashcardRichSegments(raw);
    expect(parsed.some((b) => b.kind === FlashcardBlockKind.IMAGE && b.url.endsWith('bach-dang.jpg'))).toBe(true);
  });

  it('composeFlashcardContent ghép an toàn và không cắt ngang URL ảnh', () => {
    const composed = composeFlashcardContent('Ý chính', [
      { alt: 'Minh họa', url: 'https://cdn.hisgo.io.vn/map.png' },
    ]);
    expect(composed).toBe('Ý chính\n![Minh họa](https://cdn.hisgo.io.vn/map.png)');

    const tiny = composeFlashcardContent('abc', [
      { alt: 'Minh họa', url: 'https://cdn.hisgo.io.vn/very-long-image.png' },
    ], 15);
    expect(tiny).toBe('abc');
  });

  it('chuyển đổi 2 chiều flashcard text <-> HTML TipTap và escape XSS', () => {
    const html = flashcardTextToEditorHtml(
      '**Ngô Quyền** <script>alert(1)</script>\n• Ý một\n• *Ý hai*',
    );
    expect(html).toContain('<strong>Ngô Quyền</strong>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).toContain('<ul><li><p>Ý một</p></li><li><p><em>Ý hai</em></p></li></ul>');

    const roundTrip = editorHtmlToFlashcardText(
      '<p><strong>Ngô Quyền</strong></p><ul><li><p>Ý một</p></li><li><p><em>Ý hai</em></p></li></ul>',
    );
    expect(roundTrip).toBe('**Ngô Quyền**\n• Ý một\n• *Ý hai*');
  });

  it('giữ nguyên thụt đầu dòng Tab (nbsp) và bullet lồng cấp qua round-trip HTML <-> text', () => {
    const indentedHtml =
      '<p>\u00A0\u00A0\u00A0\u00A0Mở đầu</p><ul><li><p>Cha</p><ul><li><p>Con</p></li></ul></li></ul>';
    const serialized = editorHtmlToFlashcardText(indentedHtml);
    expect(serialized).toBe('\u00A0\u00A0\u00A0\u00A0Mở đầu\n• Cha\n\u00A0\u00A0• Con');

    const rebuiltHtml = flashcardTextToEditorHtml(serialized);
    expect(rebuiltHtml).toContain('<p>\u00A0\u00A0\u00A0\u00A0Mở đầu</p>');
    expect(rebuiltHtml).toContain('<ul><li><p>Cha</p><ul><li><p>Con</p></li></ul></li></ul>');
  });
});
