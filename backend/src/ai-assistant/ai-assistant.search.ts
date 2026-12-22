import { ContentStatus } from '@prisma/client';
import { PrismaService } from '../common/services/prisma.service';
import { AssistantLinkKind } from './ai-assistant.constant';
import {
  matchFeatureGuideRule,
  STATIC_PAGE_DESCRIPTIONS,
} from './ai-assistant.guide';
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
  /tiến độ|hôm nay|cần ôn|tài khoản của tôi|thành tích/i;

const HISTORY_SIGNAL_RE =
  /năm|thế kỷ|chiến|trận|triều|vua|tướng|lịch sử|cách mạng|đế quốc|khởi nghĩa|nhân vật|sự kiện|di tích|tài liệu|tư liệu|link|đường dẫn|độc lập|tự chủ|đổi mới|cải cách|tuyên ngôn|hiệp định|asean|liên hợp quốc|đại hội|bạch đằng|điện biên phủ|lam sơn|quang trung|hùng vương|hồ chí minh/i;

const HISTORY_ORIGIN_EXEMPT_RE =
  /lịch sử|nguồn gốc|ra đời|hình thành|phát minh|thế kỷ|năm\s+\d{3,4}/i;

const NON_HISTORICAL_REQUEST_RE =
  /(viết\s+(code|mã|hàm|chương trình|script)|triển khai\s+thuật toán|quicksort|bubblesort|python|javascript|typescript|java|c\+\+|html|css|sql|dự báo\s+thời tiết|thời tiết\s+.{0,25}(hôm nay|ngày mai)|giải\s+(giúp\s+)?(tôi\s+)?(phương trình|bài toán|hệ phương trình|tích phân|đạo hàm)|giá\s+(vàng|xăng|điện|chứng khoán|cổ phiếu|bitcoin|tỷ giá)\s+.{0,20}hôm nay|công thức\s+(nấu|làm\s+món|pha\s+chế))/i;

const GREETING_SMALL_TALK_RE =
  /^(xin\s+chào|chào(\s+bạn)?|hello|hi|hey|cảm ơn|thank|tạm biệt|bye|ok|oke|ăn cơm chưa|nay ăn cơm chưa|bạn là ai|khỏe không)[?!.\s]*$/i;

export function hasHistoricalQuerySignal(message: string): boolean {
  return HISTORY_SIGNAL_RE.test(message.trim());
}

export function isDeterministicSystemQuery(message: string): boolean {
  const clean = message.trim();
  if (!clean) return false;
  return (
    ACCOUNT_PROGRESS_INTENT_RE.test(clean) ||
    Boolean(matchFeatureGuideRule(clean))
  );
}

export function isClearlyNonHistoricalQuery(message: string): boolean {
  const clean = message.trim();
  if (!clean) return false;
  if (HISTORY_ORIGIN_EXEMPT_RE.test(clean) || matchFeatureGuideRule(clean)) {
    return false;
  }
  return NON_HISTORICAL_REQUEST_RE.test(clean);
}

/** Intent Gate: chỉ kích hoạt RAG với câu hỏi tra cứu lịch sử; bỏ qua tóm tắt trang đang mở, tiến độ, hướng dẫn tính năng & tán gẫu. */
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
  if (hasHistoricalQuerySignal(clean)) return true;

  if (GREETING_SMALL_TALK_RE.test(clean)) return false;

  return clean.split(/\s+/).length >= 3;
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
