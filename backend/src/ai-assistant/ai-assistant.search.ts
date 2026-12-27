import { ContentStatus } from '@prisma/client';
import { PrismaService } from '../common/services/prisma.service';
import { AssistantLinkKind } from './ai-assistant.constant';
import { STATIC_PAGE_DESCRIPTIONS } from './ai-assistant.guide';
import { PageContentSnapshot } from './ai-assistant.types';

const BLOCK_TEXT_KEYS = ['content', 'text', 'title', 'quote'] as const;

export function extractBlockSnippet(blocks: unknown, maxChars = 700): string {
  if (!Array.isArray(blocks)) return '';
  const parts: string[] = [];
  for (const item of blocks) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    for (const key of BLOCK_TEXT_KEYS) {
      const val = rec[key];
      if (typeof val === 'string' && val.trim()) {
        parts.push(
          val
            .replace(/<[^>]+>/g, ' ')
            .replace(/\s+/g, ' ')
            .trim(),
        );
      }
    }
    if (parts.join(' ').length >= maxChars) break;
  }
  return parts.join(' ').slice(0, maxChars);
}

export function isAskingCurrentPageSummary(message: string): boolean {
  const clean = message.trim();
  if (/^(tóm tắt|tóm tắt lại|tóm tắt nhanh)[.?!\s]*$/i.test(clean)) {
    return true;
  }
  if (
    /tóm tắt\s+(lại\s+|nhanh\s+|giúp\s+|cho\s+tôi\s+)?(nội dung\s+)?(trang|bài)(\s+này|\s+hiện tại|\s+đang\s+(xem|đọc))?/i.test(
      clean,
    )
  ) {
    return true;
  }
  return /trang này|bài này|đang đọc|đang xem|nội dung trang|trang hiện tại|ở đây có gì/i.test(
    clean,
  );
}

const ACCOUNT_PROGRESS_INTENT_RE =
  /tiến độ(\s+học)?|hôm nay\s+(tôi\s+)?cần\s+ôn|cần\s+ôn(\s+tập)?|tài khoản của tôi|thành tích của tôi|streak của tôi/i;

export function isAccountProgressIntent(message: string): boolean {
  return ACCOUNT_PROGRESS_INTENT_RE.test(message.trim());
}

export function isDeterministicSystemQuery(message: string): boolean {
  const clean = message.trim();
  if (!clean) return false;
  return isAccountProgressIntent(clean);
}

/** Intent Gate: bỏ qua RAG cho tóm tắt trang đang mở và tiến độ tài khoản; các câu còn lại đi thẳng qua RAG. */
export function shouldUseRagForMessage(
  message: string,
  hasPageContext = false,
): boolean {
  const clean = message.trim();
  if (!clean) return false;
  if (isAskingCurrentPageSummary(clean)) {
    return !hasPageContext;
  }
  if (isDeterministicSystemQuery(clean)) {
    return false;
  }
  return true;
}

async function tryResolveArticlePage(
  prisma: PrismaService,
  cleanPath: string,
  pageContext?: string,
): Promise<PageContentSnapshot | null> {
  const match =
    /^\/(bai-viet|su-kien|nhan-vat|di-tich|thuc-the)\/([^/]+)$/i.exec(
      cleanPath,
    );
  if (!match || !prisma.article?.findFirst) return null;

  const slug = decodeURIComponent(match[2]);
  const art = await prisma.article.findFirst({
    where: { slug, status: ContentStatus.PUBLISHED },
    select: {
      title: true,
      slug: true,
      summary: true,
      dateText: true,
      contentBlocks: true,
    },
  });
  if (!art) return null;

  return {
    kind: AssistantLinkKind.ARTICLE,
    title: art.title,
    summary: [
      art.dateText,
      art.summary,
      extractBlockSnippet(art.contentBlocks),
      pageContext,
    ]
      .filter(Boolean)
      .join(' — '),
    href: `/bai-viet/${art.slug}`,
  };
}

async function tryResolveLessonPage(
  prisma: PrismaService,
  cleanPath: string,
  pageContext?: string,
): Promise<PageContentSnapshot | null> {
  const match = /^\/bai-hoc\/([^/]+)$/i.exec(cleanPath);
  if (!match || !prisma.lesson?.findFirst) return null;

  const slug = decodeURIComponent(match[1]);
  const lesson = await prisma.lesson.findFirst({
    where: { slug, status: ContentStatus.PUBLISHED },
    select: { title: true, slug: true, description: true, content: true },
  });
  if (!lesson) return null;

  return {
    kind: AssistantLinkKind.LESSON,
    title: lesson.title,
    summary: [
      lesson.description,
      extractBlockSnippet(lesson.content),
      pageContext,
    ]
      .filter(Boolean)
      .join(' — '),
    href: `/bai-hoc/${lesson.slug}`,
  };
}

async function tryResolveBlogPage(
  prisma: PrismaService,
  cleanPath: string,
  pageContext?: string,
): Promise<PageContentSnapshot | null> {
  const match = /^\/blog\/([^/]+)$/i.exec(cleanPath);
  if (!match || match[1] === 'create' || !prisma.blogPost?.findFirst) {
    return null;
  }

  const slug = decodeURIComponent(match[1]);
  const post = await prisma.blogPost.findFirst({
    where: { slug, status: ContentStatus.PUBLISHED },
    select: { title: true, slug: true, excerpt: true, contentBlocks: true },
  });
  if (!post) return null;

  return {
    kind: AssistantLinkKind.BLOG,
    title: post.title,
    summary: [
      post.excerpt,
      extractBlockSnippet(post.contentBlocks),
      pageContext,
    ]
      .filter(Boolean)
      .join(' — '),
    href: `/blog/${post.slug}`,
  };
}

export async function resolveCurrentPageSnapshot(
  prisma: PrismaService,
  currentPath?: string,
  pageContext?: string,
): Promise<PageContentSnapshot | null> {
  if (!currentPath && !pageContext) return null;
  const cleanPath = (currentPath || '/').split('?')[0];

  const dynamicHit =
    (await tryResolveArticlePage(prisma, cleanPath, pageContext)) ??
    (await tryResolveLessonPage(prisma, cleanPath, pageContext)) ??
    (await tryResolveBlogPage(prisma, cleanPath, pageContext));
  if (dynamicHit) return dynamicHit;

  const matchedStatic = STATIC_PAGE_DESCRIPTIONS.find((item) =>
    item.match(cleanPath),
  );
  if (matchedStatic) {
    return {
      kind: matchedStatic.kind ?? AssistantLinkKind.ROUTE,
      title: matchedStatic.title,
      summary: [
        matchedStatic.summary,
        pageContext ? `Các mục hiển thị trên màn hình: ${pageContext}` : '',
      ]
        .filter(Boolean)
        .join('\n• '),
      href: currentPath || matchedStatic.href,
    };
  }

  return pageContext
    ? {
        kind: AssistantLinkKind.ROUTE,
        title: `Trang ${cleanPath}`,
        summary: pageContext,
        href: currentPath || cleanPath,
      }
    : null;
}
