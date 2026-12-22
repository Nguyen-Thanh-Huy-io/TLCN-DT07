import { describe, expect, it } from 'vitest';
import {
  BULLET_LIST_STYLE_OPTIONS,
  BlockTypographyExtension,
  InlineTypographyMark,
  LIST_NODE_TYPES,
  ListStyleType,
  ORDERED_LIST_STYLE_OPTIONS,
} from '@/features/lessons/extensions/typography.extension';

describe('BlockTypographyExtension & InlineTypographyMark', () => {
  it('khai báo đầy đủ cấu hình tùy chọn danh sách bullet & ordered', () => {
    expect(BULLET_LIST_STYLE_OPTIONS.map((o) => o.value)).toEqual([
      ListStyleType.DISC,
      ListStyleType.CIRCLE,
      ListStyleType.SQUARE,
    ]);
    expect(ORDERED_LIST_STYLE_OPTIONS.map((o) => o.value)).toEqual([
      ListStyleType.DECIMAL,
      ListStyleType.LOWER_ALPHA,
      ListStyleType.UPPER_ROMAN,
    ]);
  });

  it('BlockTypographyExtension parseHTML & renderHTML đúng cho textAlign, lineHeight, dropCap, leadParagraph, textColumns và listStyleType', () => {
    const addGlobalAttributes = BlockTypographyExtension.config.addGlobalAttributes;
    expect(addGlobalAttributes).toBeDefined();

    const groups = addGlobalAttributes!.call({
      name: BlockTypographyExtension.name,
      options: {},
      storage: {},
      parent: undefined,
    } as never);

    expect(groups).toHaveLength(2);
    const blockAttrs = groups[0].attributes as Record<
      string,
      {
        default: unknown;
        parseHTML: (el: HTMLElement) => unknown;
        renderHTML: (attrs: Record<string, unknown>) => Record<string, unknown>;
      }
    >;

    const p = document.createElement('p');
    p.style.textAlign = 'justify';
    p.style.lineHeight = '1.8';
    p.setAttribute('data-drop-cap', 'true');
    p.setAttribute('data-lead-paragraph', 'true');
    p.setAttribute('data-text-columns', '2');

    expect(blockAttrs.textAlign.parseHTML(p)).toBe('justify');
    expect(blockAttrs.textAlign.renderHTML({ textAlign: 'left' })).toEqual({});
    expect(blockAttrs.textAlign.renderHTML({ textAlign: 'center' })).toEqual({
      style: 'text-align: center',
    });

    expect(blockAttrs.lineHeight.parseHTML(p)).toBe('1.8');
    expect(blockAttrs.lineHeight.renderHTML({ lineHeight: null })).toEqual({});
    expect(blockAttrs.lineHeight.renderHTML({ lineHeight: '1.8' })).toEqual({
      style: 'line-height: 1.8',
    });

    expect(blockAttrs.dropCap.parseHTML(p)).toBe(true);
    expect(blockAttrs.dropCap.renderHTML({ dropCap: false })).toEqual({});
    expect(blockAttrs.dropCap.renderHTML({ dropCap: true })).toEqual({
      'data-drop-cap': 'true',
      class: 'editorial-drop-cap',
    });

    expect(blockAttrs.leadParagraph.parseHTML(p)).toBe(true);
    expect(blockAttrs.leadParagraph.renderHTML({ leadParagraph: false })).toEqual({});
    expect(blockAttrs.leadParagraph.renderHTML({ leadParagraph: true })).toEqual({
      'data-lead-paragraph': 'true',
      class: 'editorial-lead-paragraph',
    });

    expect(blockAttrs.textColumns.parseHTML(p)).toBe(2);
    expect(blockAttrs.textColumns.renderHTML({ textColumns: 1 })).toEqual({});
    expect(blockAttrs.textColumns.renderHTML({ textColumns: 3 })).toEqual({
      'data-text-columns': '3',
      class: 'editorial-columns-3',
    });

    // Kiểm tra listStyleType trên bulletList / orderedList
    expect(groups[1].types).toEqual([LIST_NODE_TYPES.BULLET, LIST_NODE_TYPES.ORDERED]);
    const listAttrs = groups[1].attributes as typeof blockAttrs;
    const ul = document.createElement('ul');
    ul.setAttribute('data-list-style', 'square');
    expect(listAttrs.listStyleType.parseHTML(ul)).toBe('square');
    expect(listAttrs.listStyleType.renderHTML({ listStyleType: null })).toEqual({});
    expect(listAttrs.listStyleType.renderHTML({ listStyleType: 'square' })).toEqual({
      'data-list-style': 'square',
      style: 'list-style-type: square',
    });
  });

  it('InlineTypographyMark parseHTML & renderHTML đúng cho fontFamily, fontSize, color, backgroundColor', () => {
    const addAttributes = InlineTypographyMark.config.addAttributes;
    expect(addAttributes).toBeDefined();

    const attrs = addAttributes!.call({
      name: InlineTypographyMark.name,
      options: {},
      storage: {},
      parent: undefined,
    } as never) as Record<
      string,
      {
        parseHTML: (el: HTMLElement) => unknown;
        renderHTML: (attrs: Record<string, unknown>) => Record<string, unknown>;
      }
    >;

    const span = document.createElement('span');
    span.style.fontFamily = '"Merriweather"';
    span.style.fontSize = '18px';
    span.style.color = 'rgb(122, 31, 36)';
    span.style.backgroundColor = 'rgb(254, 243, 199)';

    expect(attrs.fontFamily.parseHTML(span)).toBe('Merriweather');
    expect(attrs.fontFamily.renderHTML({ fontFamily: 'Merriweather' })).toEqual({
      style: 'font-family: Merriweather',
    });
    expect(attrs.fontFamily.renderHTML({ fontFamily: null })).toEqual({});

    expect(attrs.fontSize.parseHTML(span)).toBe('18px');
    expect(attrs.fontSize.renderHTML({ fontSize: '18px' })).toEqual({
      style: 'font-size: 18px',
    });

    expect(attrs.color.parseHTML(span)).toBe('rgb(122, 31, 36)');
    expect(attrs.color.renderHTML({ color: '#7A1F24' })).toEqual({
      style: 'color: #7A1F24',
    });

    expect(attrs.backgroundColor.parseHTML(span)).toBe('rgb(254, 243, 199)');
    expect(
      attrs.backgroundColor.renderHTML({ backgroundColor: '#FEF3C7' }),
    ).toEqual({
      style: 'background-color: #FEF3C7; padding: 0 2px; border-radius: 2px',
    });

    const parsed = InlineTypographyMark.config.parseHTML!.call({} as never);
    expect(parsed).toEqual([{ tag: 'span[style]' }]);

    const rendered = InlineTypographyMark.config.renderHTML!.call(
      {} as never,
      { HTMLAttributes: { style: 'color: red' }, mark: {} as never },
    );
    expect(rendered).toEqual(['span', { style: 'color: red' }, 0]);
  });
});
