import { ContentStatus, PostType } from '@prisma/client';
import {
  CategoryHierarchyNode,
  ExportableArticle,
  ExportableBlogPost,
  ExportableLesson,
  ExportableTimelineNode,
  RagDocumentKind,
  RagExportArtifact,
  TimelineNodeArticleRef,
} from './rag-export.types';
import {
  blocksToMarkdown,
  extractBlogMetaBlock,
  htmlToCleanMarkdown,
} from './rag-markdown.util';

const GCS_HISGO_PREFIX = 'hisgo/';
const SECTION_DIVIDER = '\n\n';
const YAML_BOUNDARY = '---';

/** Chuẩn hóa tên file an toàn cho hệ điều hành & GCS object key. */
export function sanitizeExportSlug(
  rawSlug: string,
  fallbackId: string,
): string {
  const ascii = rawSlug
    .trim()
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  const cleaned = ascii
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || fallbackId.slice(0, 12);
}

/** Lấy chuyên mục gốc (hoặc chính nó nếu không có cha) để dùng thẳng slug/name của Category. */
export function resolveRootCategory(
  categoriesById: ReadonlyMap<string, CategoryHierarchyNode>,
  categoryId: string | null | undefined,
): CategoryHierarchyNode | undefined {
  let cur = categoryId ? categoriesById.get(categoryId) : undefined;
  const seen = new Set<string>();
  while (cur?.parentId && !seen.has(cur.id)) {
    seen.add(cur.id);
    const parent = categoriesById.get(cur.parentId);
    if (!parent) break;
    cur = parent;
  }
  return cur;
}

function asObject(val: unknown): Record<string, unknown> | null {
  return val && typeof val === 'object' && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : null;
}

function extractStringList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return Array.from(
    new Set(
      raw
        .filter((v): v is string => typeof v === 'string' && Boolean(v.trim()))
        .map((v) => v.trim()),
    ),
  );
}

function extractString(raw: unknown): string {
  return typeof raw === 'string' && raw.trim() ? raw.trim() : '';
}

function yamlScalar(value: string): string {
  return JSON.stringify(value);
}

function buildFrontmatter(
  fields: Array<[string, string | string[] | undefined]>,
): string {
  const lines: string[] = [YAML_BOUNDARY];
  for (const [key, value] of fields) {
    if (value === undefined) continue;
    if (Array.isArray(value)) {
      if (value.length === 0) continue;
      lines.push(`${key}:`);
      for (const item of value) {
        lines.push(`  - ${yamlScalar(item)}`);
      }
      continue;
    }
    if (!value) continue;
    lines.push(`${key}: ${yamlScalar(value)}`);
  }
  lines.push(YAML_BOUNDARY);
  return lines.join('\n');
}

function formatYearLabel(year: number): string {
  return year < 0 ? `${Math.abs(year)} TCN` : String(year);
}

export function formatArticlePeriod(article: {
  dateText: string | null;
  startYear: number | null;
  endYear: number | null;
}): string {
  if (article.dateText?.trim()) return article.dateText.trim();
  if (article.startYear !== null && article.endYear !== null) {
    return article.startYear === article.endYear
      ? formatYearLabel(article.startYear)
      : `${formatYearLabel(article.startYear)} – ${formatYearLabel(article.endYear)}`;
  }
  if (article.startYear !== null) return formatYearLabel(article.startYear);
  if (article.endYear !== null) return formatYearLabel(article.endYear);
  return '';
}

function buildInfoBullets(items: Array<[string, string]>): string {
  const lines = items
    .filter(([, val]) => Boolean(val))
    .map(([k, val]) => `- **${k}:** ${val}`);
  return lines.join('\n');
}

export function formatArticleMarkdown(
  article: ExportableArticle,
  categoriesById: ReadonlyMap<string, CategoryHierarchyNode>,
  _includeDrafts = false,
): RagExportArtifact {
  const catNode = article.categoryId
    ? categoriesById.get(article.categoryId)
    : undefined;
  const rootCat = resolveRootCategory(categoriesById, article.categoryId);
  const catSlug = rootCat?.slug || 'bai-viet';
  const kindLabel = rootCat?.name || 'Bài viết lịch sử';
  const href = `/bai-viet/${article.slug}`;
  const relativePath = `articles/${catSlug}--${sanitizeExportSlug(article.slug, article.id)}.md`;

  const meta = asObject(article.metadata);
  const aliases = extractStringList(meta?.aliases);
  const sources = extractStringList(meta?.sources);
  const tags = article.articleTags.map((t) => t.tag.name).filter(Boolean);
  const period = formatArticlePeriod(article);

  const frontmatter = buildFrontmatter([
    ['id', article.id],
    ['model', 'Article'],
    ['kind', RagDocumentKind.ARTICLE],
    ['categorySlug', catSlug],
    ['categoryName', catNode?.name],
    ['topic', article.topic?.name],
    ['title', article.title],
    ['slug', article.slug],
    ['hisgoUrl', href],
    ['period', period || undefined],
    ['aliases', aliases],
    ['sources', sources],
    ['tags', tags],
  ]);

  const bodyMarkdown = blocksToMarkdown(article.contentBlocks);
  const sections = [
    frontmatter,
    `# ${article.title}`,
    buildInfoBullets([
      ['Phân loại', `${kindLabel}${catNode?.name ? ` (${catNode.name})` : ''}`],
      ['Đường dẫn trên HISGO', href],
      ['Niên đại / Thời kỳ', period],
      ['Chủ đề', article.topic?.name ?? ''],
      ['Tên gọi khác (Aliases)', aliases.join(', ')],
      ['Từ khóa (Tags)', tags.join(', ')],
    ]),
    article.summary?.trim() ? `## Tóm tắt\n${article.summary.trim()}` : '',
    bodyMarkdown ? `## Nội dung chi tiết\n${bodyMarkdown}` : '',
    sources.length > 0
      ? `## Nguồn tư liệu tham khảo\n${sources.map((s) => `- ${s}`).join('\n')}`
      : '',
  ].filter(Boolean);

  const subtitleParts = [kindLabel, period, article.topic?.name].filter(
    Boolean,
  );
  return {
    relativePath,
    markdown: `${sections.join(SECTION_DIVIDER)}\n`,
    manifestEntry: {
      relativePath,
      gcsDefaultPath: `${GCS_HISGO_PREFIX}${relativePath}`,
      kind: RagDocumentKind.ARTICLE,
      sourceModel: 'Article',
      sourceId: article.id,
      slug: article.slug,
      title: article.title,
      subtitle: subtitleParts.join(' · ') || 'Bài viết tri thức HISGO',
      href,
      sources,
      aliases,
    },
  };
}

export function formatLessonMarkdown(
  lesson: ExportableLesson,
): RagExportArtifact {
  const href = `/bai-hoc/${lesson.slug}`;
  const relativePath = `lessons/bai-hoc--${sanitizeExportSlug(lesson.slug, lesson.id)}.md`;
  const tags = lesson.lessonTags.map((t) => t.tag.name).filter(Boolean);
  const sources = lesson.sourceReferenceNote?.trim()
    ? [lesson.sourceReferenceNote.trim()]
    : [];

  const frontmatter = buildFrontmatter([
    ['id', lesson.id],
    ['model', 'Lesson'],
    ['kind', RagDocumentKind.LESSON],
    ['title', lesson.title],
    ['slug', lesson.slug],
    ['hisgoUrl', href],
    ['topic', lesson.topic?.name],
    ['difficulty', lesson.difficulty],
    ['sources', sources],
    ['tags', tags],
  ]);

  const blockBody = blocksToMarkdown(lesson.content);
  const richTextFallback = !blockBody
    ? htmlToCleanMarkdown(lesson.contentRichText)
    : '';
  const body = blockBody || richTextFallback;

  const sections = [
    frontmatter,
    `# Bài học: ${lesson.title}`,
    buildInfoBullets([
      ['Loại tài liệu', 'Bài học hệ thống HISGO'],
      ['Đường dẫn trên HISGO', href],
      ['Chủ đề', lesson.topic?.name ?? ''],
      ['Mức độ', lesson.difficulty],
      ['Từ khóa (Tags)', tags.join(', ')],
    ]),
    lesson.description?.trim()
      ? `## Mô tả bài học\n${lesson.description.trim()}`
      : '',
    body ? `## Nội dung bài học\n${body}` : '',
    sources.length > 0 ? `## Nguồn tham khảo\n- ${sources[0]}` : '',
  ].filter(Boolean);

  const subtitleParts = ['Bài học', lesson.topic?.name].filter(Boolean);
  return {
    relativePath,
    markdown: `${sections.join(SECTION_DIVIDER)}\n`,
    manifestEntry: {
      relativePath,
      gcsDefaultPath: `${GCS_HISGO_PREFIX}${relativePath}`,
      kind: RagDocumentKind.LESSON,
      sourceModel: 'Lesson',
      sourceId: lesson.id,
      slug: lesson.slug,
      title: lesson.title,
      subtitle: subtitleParts.join(' · '),
      href,
      sources,
      aliases: [],
    },
  };
}

function resolveAuthorName(author: ExportableBlogPost['author']): string {
  const full = [author.userProfile?.firstName, author.userProfile?.lastName]
    .filter((v): v is string => Boolean(v?.trim()))
    .join(' ')
    .trim();
  return full || author.username;
}

export function formatBlogPostMarkdown(
  post: ExportableBlogPost,
): RagExportArtifact {
  const href = `/blog/${post.slug}`;
  const relativePath = `blogs/blog--${sanitizeExportSlug(post.slug, post.id)}.md`;
  const authorName = resolveAuthorName(post.author);
  const postTypeLabel =
    post.postType === PostType.LONG_FORM
      ? 'Chuyên khảo (Long-form)'
      : 'Thảo luận / Chia sẻ';

  const meta = extractBlogMetaBlock(post.contentBlocks);
  const sources = meta.references.map((r) =>
    [r.title, r.source, r.url].filter(Boolean).join(' — '),
  );
  const publishedDate = post.publishedAt
    ? post.publishedAt.toISOString().slice(0, 10)
    : undefined;

  const frontmatter = buildFrontmatter([
    ['id', post.id],
    ['model', 'BlogPost'],
    ['kind', RagDocumentKind.BLOG],
    ['postType', post.postType],
    ['title', post.title],
    ['slug', post.slug],
    ['hisgoUrl', href],
    ['author', authorName],
    ['publishedAt', publishedDate],
    ['tags', meta.tags],
    ['sources', sources],
  ]);

  const body = blocksToMarkdown(post.contentBlocks);
  const referenceBullets = meta.references
    .map((r) => {
      const label = [r.title, r.source].filter(Boolean).join(' — ');
      return r.url ? `- [${label || r.url}](${r.url})` : `- ${label}`;
    })
    .filter(Boolean);

  const sections = [
    frontmatter,
    `# ${post.title}`,
    buildInfoBullets([
      ['Loại tài liệu', postTypeLabel],
      ['Đường dẫn trên HISGO', href],
      ['Tác giả', authorName],
      ['Ngày xuất bản', publishedDate ?? ''],
      ['Thẻ bài viết', meta.tags.join(', ')],
    ]),
    post.excerpt?.trim() ? `## Tóm tắt\n${post.excerpt.trim()}` : '',
    body ? `## Nội dung bài viết\n${body}` : '',
    referenceBullets.length > 0
      ? `## Tài liệu tham khảo\n${referenceBullets.join('\n')}`
      : '',
  ].filter(Boolean);

  return {
    relativePath,
    markdown: `${sections.join(SECTION_DIVIDER)}\n`,
    manifestEntry: {
      relativePath,
      gcsDefaultPath: `${GCS_HISGO_PREFIX}${relativePath}`,
      kind: RagDocumentKind.BLOG,
      sourceModel: 'BlogPost',
      sourceId: post.id,
      slug: post.slug,
      title: post.title,
      subtitle: `${postTypeLabel} · ${authorName}`,
      href,
      sources,
      aliases: [],
    },
  };
}

export function formatTimelineNodeDate(node: {
  dateText: string | null;
  year: number | null;
  month: number | null;
  day: number | null;
  endYear: number | null;
}): string {
  if (node.dateText?.trim()) return node.dateText.trim();
  if (node.year === null) return '';

  const startBase = formatYearLabel(node.year);
  const dmPrefix = [
    node.day !== null ? String(node.day) : '',
    node.month !== null ? String(node.month) : '',
  ]
    .filter(Boolean)
    .join('/');
  const startStr = dmPrefix ? `${dmPrefix}/${startBase}` : startBase;

  if (node.endYear !== null && node.endYear !== node.year) {
    return `${startStr} – ${formatYearLabel(node.endYear)}`;
  }
  return startStr;
}

function collectNodeArticles(
  node: ExportableTimelineNode,
  includeDrafts: boolean,
): TimelineNodeArticleRef[] {
  const map = new Map<string, TimelineNodeArticleRef>();
  const add = (art: TimelineNodeArticleRef | null) => {
    if (!art) return;
    if (!includeDrafts && art.status !== ContentStatus.PUBLISHED) return;
    if (!map.has(art.slug)) map.set(art.slug, art);
  };
  add(node.article);
  for (const link of node.articles) {
    add(link.article);
  }
  return Array.from(map.values());
}

export function formatTimelineNodeMarkdown(
  node: ExportableTimelineNode,
  categoriesById: ReadonlyMap<string, CategoryHierarchyNode>,
  includeDrafts = false,
): RagExportArtifact {
  const periodHref = `/giai-doan/${node.timeline.slug}`;
  const timelineSafeSlug = sanitizeExportSlug(
    node.timeline.slug,
    node.timeline.id,
  );
  const orderPad = String(Math.max(0, node.displayOrder)).padStart(3, '0');
  const shortId = node.id.slice(0, 8);
  const relativePath = `timelines/moc--${timelineSafeSlug}--${orderPad}-${shortId}.md`;

  const dateLabel = formatTimelineNodeDate(node);
  const linkedArticles = collectNodeArticles(node, includeDrafts);
  const linkedMarkdown = linkedArticles.map(
    (art) => `- [${art.title}](/bai-viet/${art.slug})`,
  );

  const primaryHref =
    linkedArticles.length > 0
      ? `/bai-viet/${linkedArticles[0].slug}`
      : periodHref;

  const frontmatter = buildFrontmatter([
    ['id', node.id],
    ['model', 'TimelineNode'],
    ['kind', RagDocumentKind.TIMELINE_NODE],
    ['title', node.title],
    ['timelineTitle', node.timeline.title],
    ['timelineSlug', node.timeline.slug],
    ['topic', node.timeline.topic?.name],
    ['dateLabel', dateLabel || undefined],
    ['hisgoUrl', primaryHref],
    ['periodUrl', periodHref],
    ['timelineOverviewUrl', '/dong-thoi-gian'],
  ]);

  const sections = [
    frontmatter,
    `# Mốc lịch sử: ${node.title}`,
    buildInfoBullets([
      ['Thuộc dòng thời gian', node.timeline.title],
      ['Niên đại', dateLabel],
      ['Chủ đề', node.timeline.topic?.name ?? ''],
      ['Đường dẫn giai đoạn', periodHref],
      ['Dòng thời gian đa tầng', '/dong-thoi-gian'],
    ]),
    node.description?.trim()
      ? `## Mô tả mốc lịch sử\n${node.description.trim()}`
      : '',
    linkedMarkdown.length > 0
      ? `## Bài viết HISGO gắn với mốc này\n${linkedMarkdown.join('\n')}`
      : '',
  ].filter(Boolean);

  const subtitleParts = [
    dateLabel,
    `Dòng thời gian: ${node.timeline.title}`,
  ].filter(Boolean);

  return {
    relativePath,
    markdown: `${sections.join(SECTION_DIVIDER)}\n`,
    manifestEntry: {
      relativePath,
      gcsDefaultPath: `${GCS_HISGO_PREFIX}${relativePath}`,
      kind: RagDocumentKind.TIMELINE_NODE,
      sourceModel: 'TimelineNode',
      sourceId: node.id,
      slug: `${node.timeline.slug}#${node.displayOrder}`,
      title: dateLabel ? `${dateLabel}: ${node.title}` : node.title,
      subtitle: subtitleParts.join(' · '),
      href: primaryHref,
      sources: [],
      aliases: [],
    },
  };
}

/** Đảm bảo tên file xuất không trùng nhau nếu có slug sau chuẩn hóa bị trùng. */
export function ensureUniqueArtifactPath(
  artifact: RagExportArtifact,
  usedPaths: Set<string>,
): RagExportArtifact {
  if (!usedPaths.has(artifact.relativePath)) {
    usedPaths.add(artifact.relativePath);
    return artifact;
  }

  const extIndex = artifact.relativePath.lastIndexOf('.md');
  const suffix = `-${artifact.manifestEntry.sourceId.slice(0, 8)}`;
  const uniquePath =
    extIndex >= 0
      ? `${artifact.relativePath.slice(0, extIndex)}${suffix}.md`
      : `${artifact.relativePath}${suffix}`;

  usedPaths.add(uniquePath);
  return {
    ...artifact,
    relativePath: uniquePath,
    manifestEntry: {
      ...artifact.manifestEntry,
      relativePath: uniquePath,
      gcsDefaultPath: `${GCS_HISGO_PREFIX}${uniquePath}`,
    },
  };
}
