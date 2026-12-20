import { describe, expect, it } from 'vitest';
import {
  LessonBlockRegistry,
  renderSafeRichTextHtml,
} from '@/features/lessons/plugins/block-plugin.registry';
import {
  FAQ_DEFAULT_TITLE,
  FAQ_INITIAL_VISIBLE_DEFAULT,
  getBlockLabel,
} from '@/features/lessons/constants/lesson.constants';
import {
  type FaqBlockData,
  type RowSectionBlockData,
} from '@/features/lessons/types/block-builder.types';
import { LessonBlockType } from '@/features/lessons/types/editor.types';
import {
  INTERACTIVE_FAQ_PLACEHOLDER_ATTR,
  getValidFaqItems,
  isInteractiveFaqBlock,
  resolveFaqInitialVisibleCount,
  toggleFaqOpenIds,
} from '@/features/lessons/utils/faq-block.strategy';
import { collectInteractiveBlocks } from '@/features/lessons/utils/interactive-media.strategy';
import { buildLessonTocAndHtml } from '@/features/lessons/utils/lesson-toc.util';

describe('FAQ Accordion Block (Top Questions)', () => {
  it('tạo khối mặc định đúng cấu hình và nhãn tiếng Việt tự nhiên', () => {
    const block = LessonBlockRegistry.createDefaultBlock(LessonBlockType.FAQ) as FaqBlockData;
    expect(block.type).toBe(LessonBlockType.FAQ);
    expect(block.title).toBe(FAQ_DEFAULT_TITLE);
    expect(block.allowMultipleOpen).toBe(false);
    expect(block.initialVisibleCount).toBe(FAQ_INITIAL_VISIBLE_DEFAULT);
    expect(block.items).toHaveLength(1);
    expect(getBlockLabel(LessonBlockType.FAQ)).toBe('Hỏi – Đáp nhanh');
  });

  it('lọc câu hỏi hợp lệ, chuẩn hóa số câu hiện ban đầu và chiến lược mở 1/nhiều câu', () => {
    const valid = getValidFaqItems({
      items: [
        { id: 'q1', question: '  Chiến thắng Bạch Đằng diễn ra năm nào? ', answer: 'Năm 938.' },
        { id: 'q2', question: '   ', answer: 'Bỏ qua' },
        { id: 'q3', question: 'Ai chỉ huy trận đánh?', answer: 'Ngô Quyền.' },
      ],
    });
    expect(valid.map((item) => item.id)).toEqual(['q1', 'q3']);

    expect(resolveFaqInitialVisibleCount(undefined)).toBe(4);
    expect(resolveFaqInitialVisibleCount(-2)).toBe(4);
    expect(resolveFaqInitialVisibleCount(0)).toBe(0);
    expect(resolveFaqInitialVisibleCount(6)).toBe(6);

    // Độc quyền 1 câu (mặc định)
    const openOne = toggleFaqOpenIds(new Set(), 'q1', false);
    expect([...openOne]).toEqual(['q1']);
    const switchOne = toggleFaqOpenIds(openOne, 'q3', false);
    expect([...switchOne]).toEqual(['q3']);
    const closeOne = toggleFaqOpenIds(switchOne, 'q3', false);
    expect(closeOne.size).toBe(0);

    // Mở nhiều câu cùng lúc
    const multi1 = toggleFaqOpenIds(new Set(['q1']), 'q3', true);
    expect([...multi1]).toEqual(['q1', 'q3']);
    const multi2 = toggleFaqOpenIds(multi1, 'q1', true);
    expect([...multi2]).toEqual(['q3']);
  });

  it('biên dịch HTML có data-interactive-faq, thoát XSS và hỗ trợ TOC', () => {
    const emptyBlock: FaqBlockData = {
      id: 'faq-empty',
      type: LessonBlockType.FAQ,
      items: [{ id: 'a', question: '', answer: 'Không có câu hỏi' }],
    };
    expect(isInteractiveFaqBlock(emptyBlock)).toBe(false);
    expect(LessonBlockRegistry.blockToHtml(emptyBlock)).toBe('');

    const faqBlock: FaqBlockData = {
      id: 'faq-1',
      type: LessonBlockType.FAQ,
      title: 'Câu hỏi ôn tập <script>alert(1)</script>',
      items: [
        {
          id: 'f1',
          question: 'Ý nghĩa lịch sử 938?',
          answer: 'Chấm dứt 1000 năm Bắc thuộc.<script>bad()</script>',
        },
      ],
    };
    expect(isInteractiveFaqBlock(faqBlock)).toBe(true);
    const html = LessonBlockRegistry.blockToHtml(faqBlock);
    expect(html).toContain(`${INTERACTIVE_FAQ_PLACEHOLDER_ATTR}="faq-1"`);
    expect(html).toContain('<details class="hisgo-faq-fallback-item">');
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');

    const compiled = buildLessonTocAndHtml([faqBlock]);
    expect(compiled.tocItems).toHaveLength(1);
    expect(compiled.tocItems[0].text).toContain('Câu hỏi ôn tập');
  });

  it('collectInteractiveBlocks thu thập khối FAQ cả ở root lẫn lồng trong SECTION_ROW', () => {
    const nestedFaq: FaqBlockData = {
      id: 'faq-nested',
      type: LessonBlockType.FAQ,
      title: 'Hỏi nhanh',
      items: [{ id: 'nf1', question: 'Tại sao?', answer: 'Vì thời cơ chín muồi.' }],
    };
    const row: RowSectionBlockData = {
      id: 'row-faq',
      type: LessonBlockType.SECTION_ROW,
      columnCount: 2,
      columns: [
        { id: 'c1', widthPercent: 35, blocks: [nestedFaq] },
        { id: 'c2', widthPercent: 65, blocks: [] },
      ],
    };

    const collected = collectInteractiveBlocks([row]);
    expect(collected.map((item) => item.id)).toEqual(['faq-nested']);
  });

  it('renderSafeRichTextHtml hỗ trợ hyperlink, in đậm, giữ xuống dòng văn bản thuần và lọc XSS ở cả 5 khối', () => {
    const rich = renderSafeRichTextHtml(
      '<p>Xem <a href="https://hisgo.io.vn/bai-viet/bach-dang"><strong>trận Bạch Đằng</strong></a></p><script>alert(1)</script><p><a href="javascript:alert(2)">xấu</a></p>',
    );
    expect(rich).toContain('href="https://hisgo.io.vn/bai-viet/bach-dang"');
    expect(rich).toContain('<strong>trận Bạch Đằng</strong>');
    expect(rich).not.toContain('<script>');
    expect(rich).not.toContain('javascript:');

    const plain = renderSafeRichTextHtml('Dòng 1\nDòng 2');
    expect(plain).toBe('Dòng 1<br />Dòng 2');

    expect(
      LessonBlockRegistry.blockToHtml({
        id: 'ch-1',
        type: LessonBlockType.CHARACTER,
        name: 'Ngô Quyền',
        years: '898–944',
        summary: '<p>Xem <a href="https://hisgo.io.vn">chi tiết</a></p>',
      }),
    ).toContain('hisgo-rich-inline');
    expect(
      LessonBlockRegistry.blockToHtml({
        id: 'map-1',
        type: LessonBlockType.MAP,
        locationName: 'Bạch Đằng',
        description: '<p><strong>Cửa sông</strong> chiến lược</p>',
      }),
    ).toContain('<strong>Cửa sông</strong>');
    expect(
      LessonBlockRegistry.blockToHtml({
        id: 'qt-1',
        type: LessonBlockType.QUOTE,
        quoteText: '<p><em>Không có gì quý hơn độc lập, tự do.</em></p>',
        author: 'Hồ Chí Minh',
      }),
    ).toContain('<em>Không có gì quý hơn độc lập, tự do.</em>');
    expect(
      LessonBlockRegistry.blockToHtml({
        id: 'tl-rich',
        type: LessonBlockType.TIMELINE,
        title: 'Mốc',
        subtitle: '',
        nodes: [
          {
            id: 'n1',
            year: '1954',
            title: 'Điện Biên Phủ',
            description: '<p>Chiến dịch <a href="https://hisgo.io.vn">lịch sử</a></p>',
          },
        ],
      }),
    ).toContain('href="https://hisgo.io.vn"');
  });
});
