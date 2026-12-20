import { describe, expect, it } from 'vitest';
import { BlogCalloutTone, StoryBlockTypeEnum } from '@/constants/enums';
import {
  BLOG_BLOCK_DEFINITIONS,
  isStoryBlockNonEmpty,
  renderBlogBlocksToHtml,
  serializeStoryBlock,
  type StoryBlock,
} from '@/features/blog/utils/blog-block.strategy';

describe('Blog Block Strategy (6 khối cơ bản + tương thích bài cũ + XSS)', () => {
  it('cung cấp đủ 6 loại khối cơ bản cho người học viết Blog', () => {
    expect(BLOG_BLOCK_DEFINITIONS.map((d) => d.type)).toEqual([
      StoryBlockTypeEnum.PARAGRAPH,
      StoryBlockTypeEnum.IMAGE,
      StoryBlockTypeEnum.QUOTE,
      StoryBlockTypeEnum.CALLOUT,
      StoryBlockTypeEnum.KEY_POINTS,
      StoryBlockTypeEnum.DIVIDER,
    ]);
  });

  it('kiểm tra isStoryBlockNonEmpty và serializeStoryBlock cho cả 6 loại khối', () => {
    const emptyQuote: StoryBlock = { id: 'q1', type: StoryBlockTypeEnum.QUOTE, quoteText: '   ' };
    expect(isStoryBlockNonEmpty(emptyQuote)).toBe(false);

    const validDivider: StoryBlock = { id: 'd1', type: StoryBlockTypeEnum.DIVIDER };
    expect(isStoryBlockNonEmpty(validDivider)).toBe(true);
    expect(serializeStoryBlock(validDivider)).toEqual({
      id: 'd1',
      type: StoryBlockTypeEnum.DIVIDER,
    });

    const keyPoints: StoryBlock = {
      id: 'kp1',
      type: StoryBlockTypeEnum.KEY_POINTS,
      heading: ' Các mốc 1945 ',
      items: [
        { id: 'i1', label: '19/8', text: 'Khởi nghĩa Hà Nội' },
        { id: 'i2', label: '', text: '   ' },
      ],
    };
    expect(isStoryBlockNonEmpty(keyPoints)).toBe(true);
    expect(serializeStoryBlock(keyPoints)).toEqual({
      id: 'kp1',
      type: StoryBlockTypeEnum.KEY_POINTS,
      heading: 'Các mốc 1945',
      items: [{ id: 'i1', label: '19/8', text: 'Khởi nghĩa Hà Nội' }],
    });
  });

  it('renderBlogBlocksToHtml render đủ 6 khối, bỏ qua metadata block và giữ tương thích khối cũ', () => {
    const html = renderBlogBlocksToHtml([
      { id: 'b1', type: StoryBlockTypeEnum.PARAGRAPH, heading: 'Mở đầu', text: 'Nội dung đoạn 1' },
      { id: 'b2', type: StoryBlockTypeEnum.IMAGE, imageUrl: 'https://cdn.hisgo.vn/a.jpg', caption: 'Ảnh tư liệu' },
      { id: 'b3', type: StoryBlockTypeEnum.QUOTE, quoteText: 'Không có gì quý hơn độc lập tự do', quoteAuthor: 'Hồ Chí Minh' },
      { id: 'b4', type: StoryBlockTypeEnum.CALLOUT, calloutTone: BlogCalloutTone.HIGHLIGHT, heading: 'Điểm nhấn', text: 'Năm 1945' },
      { id: 'b5', type: StoryBlockTypeEnum.KEY_POINTS, heading: 'Tóm tắt', items: [{ id: 'k1', label: '2/9', text: 'Tuyên ngôn' }] },
      { id: 'b6', type: StoryBlockTypeEnum.DIVIDER },
      { id: 'legacy', content: 'Khối cũ dùng field content' },
      { id: 'meta', type: 'meta', kind: 'metadata', tags: ['su-viet'] },
    ]);

    expect(html).toContain('<h3>Mở đầu</h3><p>Nội dung đoạn 1</p>');
    expect(html).toContain('<figure><img src="https://cdn.hisgo.vn/a.jpg"');
    expect(html).toContain('<blockquote>Không có gì quý hơn độc lập tự do');
    expect(html).toContain('— Hồ Chí Minh');
    expect(html).toContain('<aside');
    expect(html).toContain('Điểm nhấn');
    expect(html).toContain('<ul');
    expect(html).toContain('2/9:');
    expect(html).toContain('<hr');
    expect(html).toContain('Khối cũ dùng field content');
    expect(html).not.toContain('su-viet');
  });

  it('escape ký tự HTML độc hại chống XSS ở mọi khối mới', () => {
    const html = renderBlogBlocksToHtml([
      {
        id: 'xss-1',
        type: StoryBlockTypeEnum.QUOTE,
        quoteText: '<script>alert(1)</script>',
        quoteAuthor: '<img onerror=alert(2)>',
      },
      {
        id: 'xss-2',
        type: StoryBlockTypeEnum.CALLOUT,
        calloutTone: BlogCalloutTone.INSIGHT,
        heading: '<b>Bold</b>',
        text: '<script>steal()</script>',
      },
    ]);

    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).toContain('&lt;img onerror=alert(2)&gt;');
    expect(html).toContain('&lt;b&gt;Bold&lt;/b&gt;');
  });
});
