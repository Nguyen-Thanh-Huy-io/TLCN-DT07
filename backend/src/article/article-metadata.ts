import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

/**
 * Hồ sơ mô tả TÙY CHỌN của bài viết (`Article.metadata`, JSONB + index GIN).
 *
 *   {
 *     aliases?: string[],   ← Tên gọi khác (đưa vào tìm kiếm & RAG)
 *     sources?: string[],   ← Nguồn sử liệu / tài liệu tham khảo
 *   }
 *
 * Mọi bài viết đều phân loại theo Chuyên mục (`Category`) + Chủ đề (`Topic`) và
 * trình bày chi tiết bằng `contentBlocks`; niên đại nhập ở cột `startYear`/`endYear`/`dateText`.
 */

export interface ArticleMetadata {
  aliases?: string[];
  sources?: string[];
}

const isObject = (v: unknown): v is Record<string, unknown> =>
  Boolean(v) && typeof v === 'object' && !Array.isArray(v);

const text = (v: unknown): string | undefined =>
  typeof v === 'string' && v.trim() ? v.trim() : undefined;

const textList = (v: unknown): string[] | undefined => {
  if (!Array.isArray(v)) return undefined;
  const list = [...new Set(v.map(text).filter((s): s is string => Boolean(s)))];
  return list.length ? list : undefined;
};

/** Bỏ khoá undefined; object rỗng → undefined (không lưu "" hay {}). */
function compact<T extends object>(obj: T): T | undefined {
  const entries = Object.entries(obj).filter(([, v]) => v !== undefined);
  return entries.length ? (Object.fromEntries(entries) as T) : undefined;
}

/** Chuẩn hoá metadata gửi lên. Trả null nếu rỗng (xoá metadata của bài). */
export function normalizeArticleMetadata(raw: unknown): ArticleMetadata | null {
  if (raw === null || raw === undefined) return null;
  if (!isObject(raw)) throw new BadRequestException('metadata phải là object');

  const meta = compact<ArticleMetadata>({
    aliases: textList(raw.aliases),
    sources: textList(raw.sources),
  });
  return meta ?? null;
}

/** Giá trị ghi vào cột articles.metadata — mọi nơi ghi (API, script ingest) đều phải qua đây. */
export function toArticleMetadataJson(
  raw: unknown,
): Prisma.InputJsonValue | Prisma.NullTypes.DbNull {
  const meta = normalizeArticleMetadata(raw);
  return meta ? (meta as Prisma.InputJsonValue) : Prisma.DbNull;
}
