import { ContentStatus, PostType } from '@prisma/client';
import {
  ensureUniqueArtifactPath,
  formatArticleMarkdown,
  formatBlogPostMarkdown,
  formatLessonMarkdown,
  formatTimelineNodeDate,
  formatTimelineNodeMarkdown,
  resolveRootCategory,
} from './rag-export.formatter';
import {
  CategoryHierarchyNode,
  ExportableArticle,
  ExportableBlogPost,
  ExportableLesson,
  ExportableTimelineNode,
  RagDocumentKind,
} from './rag-export.types';

describe('RAG Exporter Formatter', () => {
  const categories = new Map<string, CategoryHierarchyNode>([
    [
      'cat-event',
      {
        id: 'cat-event',
        parentId: null,
        name: 'Sự kiện',
        slug: 'su-kien',
      },
    ],
    [
      'cat-battle',
      {
        id: 'cat-battle',
        parentId: 'cat-event',
        name: 'Trận đánh',
        slug: 'tran-danh',
      },
    ],
    [
      'cat-person',
      {
        id: 'cat-person',
        parentId: null,
        name: 'Nhân vật',
        slug: 'nhan-vat',
      },
    ],
  ]);

  it('kế thừa đúng chuyên mục gốc từ chuyên mục cha và gắn URL /bai-viet/ cho Article', () => {
    expect(resolveRootCategory(categories, 'cat-battle')?.slug).toBe('su-kien');

    const article: ExportableArticle = {
      id: 'art-1',
      title: 'Chiến thắng Bạch Đằng năm 938',
      slug: 'chien-thang-bach-dang-938',
      summary: 'Ngô Quyền đánh tan quân Nam Hán.',
      dateText: '938',
      startYear: 938,
      endYear: 938,
      status: ContentStatus.PUBLISHED,
      categoryId: 'cat-battle',
      topic: { name: 'Thời Ngô – Đinh – Tiền Lê', slug: 'ngo-dinh-tien-le' },
      articleTags: [{ tag: { name: 'Bạch Đằng' } }],
      metadata: {
        aliases: ['Trận Bạch Đằng 938', 'Đại thắng Bạch Đằng'],
        sources: ['Đại Việt sử ký toàn thư', 'Việt Nam sử lược'],
      },
      contentBlocks: [
        { type: 'HEADING', level: 2, text: 'Diễn biến chính' },
        {
          type: 'TEXT',
          content:
            '<p>Quân dân Đại Việt cắm <strong>cọc gỗ bịt sắt</strong>.</p>',
        },
        {
          type: 'QUOTE',
          quoteText: 'Nước Nam ta có anh hùng Ngô Quyền.',
          author: 'Sử thần',
        },
      ],
    };

    const result = formatArticleMarkdown(article, categories);
    expect(result.relativePath).toBe(
      'articles/su-kien--chien-thang-bach-dang-938.md',
    );
    expect(result.manifestEntry.kind).toBe(RagDocumentKind.ARTICLE);
    expect(result.manifestEntry.href).toBe(
      '/bai-viet/chien-thang-bach-dang-938',
    );
    expect(result.manifestEntry.aliases).toEqual([
      'Trận Bạch Đằng 938',
      'Đại thắng Bạch Đằng',
    ]);
    expect(result.manifestEntry.sources).toEqual([
      'Đại Việt sử ký toàn thư',
      'Việt Nam sử lược',
    ]);
    expect(result.markdown).toContain(
      'hisgoUrl: "/bai-viet/chien-thang-bach-dang-938"',
    );
    expect(result.markdown).toContain('categorySlug: "su-kien"');
    expect(result.markdown).toContain('## Diễn biến chính');
    expect(result.markdown).toContain('**cọc gỗ bịt sắt**');
  });

  it('xuất Lesson với Block SECTION_ROW và sourceReferenceNote sạch sẽ', () => {
    const lesson: ExportableLesson = {
      id: 'les-1',
      title: 'Kháng chiến chống Nguyên – Mông',
      slug: 'khang-chien-chong-nguyen-mong',
      description: 'Tổng quan ba lần thắng lợi thời Trần.',
      difficulty: 'MEDIUM',
      sourceReferenceNote: 'SGK Lịch sử 10 GDPT 2018',
      status: ContentStatus.PUBLISHED,
      topic: { name: 'Nhà Trần', slug: 'nha-tran' },
      lessonTags: [{ tag: { name: 'Hào khí Đông A' } }],
      content: [
        {
          type: 'SECTION_ROW',
          columns: [
            {
              blocks: [{ type: 'TEXT', content: '<p>Lần 1 năm 1258.</p>' }],
            },
          ],
        },
      ],
    };

    const result = formatLessonMarkdown(lesson);
    expect(result.relativePath).toBe(
      'lessons/bai-hoc--khang-chien-chong-nguyen-mong.md',
    );
    expect(result.manifestEntry.href).toBe(
      '/bai-hoc/khang-chien-chong-nguyen-mong',
    );
    expect(result.manifestEntry.sources).toEqual(['SGK Lịch sử 10 GDPT 2018']);
    expect(result.markdown).toContain('Lần 1 năm 1258.');
    expect(result.markdown).toContain('SGK Lịch sử 10 GDPT 2018');
  });

  it('xuất BlogPost trích xuất đúng block meta references & tags', () => {
    const post: ExportableBlogPost = {
      id: 'blog-1',
      title: 'Cổng La Mã cổ đại',
      slug: 'cong-la-ma-co-dai',
      excerpt: 'Kiến trúc quyền lực La Mã.',
      postType: PostType.LONG_FORM,
      status: ContentStatus.PUBLISHED,
      publishedAt: new Date('2026-11-05T08:00:00.000Z'),
      author: {
        username: 'suhoc',
        userProfile: { firstName: 'Minh', lastName: 'Anh' },
      },
      contentBlocks: [
        { type: 'heading', content: '<h2>Ý nghĩa biểu tượng</h2>' },
        { type: 'paragraph', content: '<p>Cổng thành thể hiện uy quyền.</p>' },
        {
          type: 'meta',
          kind: 'metadata',
          tags: ['La Mã', 'Kiến trúc'],
          references: [
            {
              title: 'The Roman Forum',
              source: 'UNESCO',
              url: '/tai-lieu/roman-forum',
            },
          ],
        },
      ],
    };

    const result = formatBlogPostMarkdown(post);
    expect(result.relativePath).toBe('blogs/blog--cong-la-ma-co-dai.md');
    expect(result.manifestEntry.href).toBe('/blog/cong-la-ma-co-dai');
    expect(result.manifestEntry.sources).toContain(
      'The Roman Forum — UNESCO — /tai-lieu/roman-forum',
    );
    expect(result.markdown).toContain('Minh Anh');
    expect(result.markdown).toContain('Cổng thành thể hiện uy quyền.');
  });

  it('xuất TimelineNode hỗ trợ năm TCN âm và nối link bài viết gắn mốc', () => {
    expect(
      formatTimelineNodeDate({
        dateText: null,
        year: -257,
        month: null,
        day: null,
        endYear: -179,
      }),
    ).toBe('257 TCN – 179 TCN');

    const node: ExportableTimelineNode = {
      id: 'node-12345678-abcd',
      title: 'Chiến thắng Bạch Đằng',
      description: 'Mốc mở đầu kỷ nguyên độc lập tự chủ.',
      dateText: 'Năm 938',
      year: 938,
      month: null,
      day: null,
      endYear: null,
      displayOrder: 2,
      timeline: {
        id: 'tl-1',
        title: 'Thời Ngô – Đinh – Tiền Lê',
        slug: 'ngo-dinh-tien-le',
        status: ContentStatus.PUBLISHED,
        topic: { name: 'Kỷ nguyên độc lập', slug: 'ky-nguyen-doc-lap' },
      },
      articles: [
        {
          article: {
            slug: 'chien-thang-bach-dang-938',
            title: 'Chiến thắng Bạch Đằng năm 938',
            status: ContentStatus.PUBLISHED,
            categoryId: 'cat-battle',
          },
        },
      ],
    };

    const result = formatTimelineNodeMarkdown(node, categories);
    expect(result.relativePath).toBe(
      'timelines/moc--ngo-dinh-tien-le--002-node-123.md',
    );
    expect(result.manifestEntry.href).toBe(
      '/bai-viet/chien-thang-bach-dang-938',
    );
    expect(result.markdown).toContain('/giai-doan/ngo-dinh-tien-le');
    expect(result.markdown).toContain('/dong-thoi-gian');
  });

  it('xử lý chống trùng tên file khi slug sau chuẩn hóa bị trùng', () => {
    const used = new Set<string>(['articles/bai-viet--test.md']);
    const deduped = ensureUniqueArtifactPath(
      {
        relativePath: 'articles/bai-viet--test.md',
        markdown: 'body',
        manifestEntry: {
          relativePath: 'articles/bai-viet--test.md',
          gcsDefaultPath: 'hisgo/articles/bai-viet--test.md',
          kind: RagDocumentKind.ARTICLE,
          sourceModel: 'Article',
          sourceId: '12345678-9999',
          slug: 'test',
          title: 'Test',
          subtitle: 'Test',
          href: '/bai-viet/test',
          sources: [],
          aliases: [],
        },
      },
      used,
    );

    expect(deduped.relativePath).toBe('articles/bai-viet--test-12345678.md');
    expect(deduped.manifestEntry.gcsDefaultPath).toBe(
      'hisgo/articles/bai-viet--test-12345678.md',
    );
  });

  it('xuất block FAQ với câu hỏi và câu trả lời HTML sạch sang Markdown', () => {
    const article: ExportableArticle = {
      id: 'art-faq',
      title: 'Văn hóa Ngườm',
      slug: 'van-hoa-nguom',
      summary: 'Kỹ nghệ mảnh tước sơ kỳ đá cũ.',
      dateText: '23000 TCN',
      startYear: -23000,
      endYear: -23000,
      status: ContentStatus.PUBLISHED,
      categoryId: 'cat-event',
      topic: { name: 'Thời tiền sử', slug: 'thoi-tien-su' },
      articleTags: [],
      metadata: {},
      contentBlocks: [
        {
          type: 'FAQ',
          title: 'Câu hỏi thường gặp',
          items: [
            {
              question: 'Văn hóa Ngườm thuộc thời kỳ nào?',
              answer:
                '<p>Thuộc <strong>sơ kỳ thời đại đồ đá cũ</strong> tại Thái Nguyên.</p>',
            },
            {
              question: 'Thiếu câu trả lời sẽ bị bỏ qua?',
              answer: '   ',
            },
          ],
        },
      ],
    };

    const result = formatArticleMarkdown(article, categories);
    expect(result.markdown).toContain('### Câu hỏi thường gặp');
    expect(result.markdown).toContain(
      '**Hỏi:** Văn hóa Ngườm thuộc thời kỳ nào?',
    );
    expect(result.markdown).toContain(
      '**Đáp:** Thuộc **sơ kỳ thời đại đồ đá cũ** tại Thái Nguyên.',
    );
    expect(result.markdown).not.toContain('Thiếu câu trả lời sẽ bị bỏ qua?');
  });

  it('xuất đầy đủ COMPARISON_TABLE nhiều cột (block.data) và decode HTML entity', () => {
    const article: ExportableArticle = {
      id: 'art-cmp-matrix',
      title: 'Bình Ngô đại cáo',
      slug: 'binh-ngo-dai-cao',
      summary: 'Áng thiên cổ hùng văn.',
      dateText: '1428',
      startYear: 1428,
      endYear: 1428,
      status: ContentStatus.PUBLISHED,
      categoryId: 'cat-event',
      topic: { name: 'Nhà Lê sơ', slug: 'nha-le-so' },
      articleTags: [],
      metadata: {},
      contentBlocks: [
        {
          type: 'COMPARISON_TABLE',
          title: 'So sánh ba bản tuyên ngôn độc lập Việt Nam',
          rows: [],
          data: {
            title: 'So sánh ba bản tuyên ngôn độc lập Việt Nam',
            headers: [
              'Tiêu chí',
              'Nam quốc sơn hà (thế kỷ XI)',
              'Bình Ngô đại cáo (1428)',
              'Tuyên ngôn Độc lập (1945)',
            ],
            rows: [
              [
                'Thể loại &amp; văn tự',
                'Thơ thất ngôn tứ tuyệt, chữ Hán.',
                'Thể cáo biền ngẫu, chữ Hán.',
                'Chính luận hiện đại, tiếng Việt.',
              ],
            ],
          },
        },
      ],
    };

    const result = formatArticleMarkdown(article, categories);
    expect(result.markdown).toContain(
      '### So sánh ba bản tuyên ngôn độc lập Việt Nam',
    );
    expect(result.markdown).toContain(
      '| Tiêu chí | Nam quốc sơn hà (thế kỷ XI) | Bình Ngô đại cáo (1428) | Tuyên ngôn Độc lập (1945) |',
    );
    expect(result.markdown).toContain('| --- | --- | --- | --- |');
    expect(result.markdown).toContain(
      '| Thể loại & văn tự | Thơ thất ngôn tứ tuyệt, chữ Hán. | Thể cáo biền ngẫu, chữ Hán. | Chính luận hiện đại, tiếng Việt. |',
    );
    expect(result.markdown).not.toContain('&amp;');
  });

  it('xuất COMPARISON_TABLE 2 cột cũ, bảng HTML trong TEXT, QUIZ và các khối bách khoa', () => {
    const article: ExportableArticle = {
      id: 'art-full',
      title: 'Tổng hợp đầy đủ khối',
      slug: 'tong-hop-day-du-khoi',
      summary: 'Kiểm chứng map 1:1.',
      dateText: '1804',
      startYear: 1804,
      endYear: 1804,
      status: ContentStatus.PUBLISHED,
      categoryId: 'cat-event',
      topic: { name: 'Nhà Nguyễn', slug: 'nha-nguyen' },
      articleTags: [],
      metadata: {},
      contentBlocks: [
        {
          type: 'CALLOUT',
          title: 'Hồ sơ nhanh',
          content: '<ul><li><strong>Tên:</strong> Đại Nam</li></ul>',
        },
        {
          type: 'CHARACTER',
          name: 'Nguyễn Trãi',
          years: '1380 – 1442',
          role: 'Danh nhân văn hóa',
          summary: '<p>Người chấp bút Bình Ngô đại cáo.</p>',
        },
        {
          type: 'TEXT',
          content:
            '<table><thead><tr><th>Giai đoạn</th><th>Quốc hiệu</th></tr></thead><tbody><tr><td>968</td><td>Đại Cồ Việt</td></tr></tbody></table>',
        },
        {
          type: 'COMPARISON_TABLE',
          title: 'Đối chiếu 2 cột',
          colAName: 'Đại Cồ Việt',
          colBName: 'Đại Việt',
          rows: [
            {
              criteria: 'Năm &amp; triều đại',
              colA: '968 (Nhà Đinh)',
              colB: '1054 (Nhà Lý)',
            },
          ],
        },
        {
          type: 'TIMELINE',
          nodes: [
            {
              year: '1010',
              title: 'Dời đô về Thăng Long',
              description: 'Lý Công Uẩn ban Chiếu dời đô.',
              locationName: 'Thăng Long',
            },
          ],
        },
        {
          type: 'DIVIDER',
        },
        {
          type: 'QUIZ',
          question: 'Quốc hiệu năm 1054 là gì?',
          options: [
            { text: 'Đại Cồ Việt', isCorrect: false },
            { text: 'Đại Việt', isCorrect: true },
          ],
          explanation: '<p>Vua Lý Thánh Tông đổi quốc hiệu năm 1054.</p>',
        },
      ],
    };

    const result = formatArticleMarkdown(article, categories);
    expect(result.markdown).toContain('### Hồ sơ nhanh');
    expect(result.markdown).toContain(
      '**Nhân vật: Nguyễn Trãi** (1380 – 1442) — Danh nhân văn hóa',
    );
    expect(result.markdown).toContain(
      '| Giai đoạn | Quốc hiệu |\n| --- | --- |\n| 968 | Đại Cồ Việt |',
    );
    expect(result.markdown).toContain('| Tiêu chí | Đại Cồ Việt | Đại Việt |');
    expect(result.markdown).toContain(
      '| Năm & triều đại | 968 (Nhà Đinh) | 1054 (Nhà Lý) |',
    );
    expect(result.markdown).toContain('[1010] Dời đô về Thăng Long');
    expect(result.markdown).toContain(
      '**Câu hỏi ôn tập:** Quốc hiệu năm 1054 là gì?',
    );
    expect(result.markdown).toContain('**Đáp án đúng:** Đại Việt');
  });
});
