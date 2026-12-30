import { LessonBlockType } from '@/features/lessons/types/editor.types';
import type { LessonBlockItem } from '@/features/lessons/types/block-builder.types';
import {
  isCmsLessonBlockNonEmpty,
  isCmsLessonBlockType,
} from './blog-block.strategy';
import type { ReferenceItem } from './blog-metadata.util';

export const BLOG_CREATE_DRAFT_STORAGE_KEY = 'hisgo_blog_create_draft_v1';

const WORDS_PER_MINUTE = 200;
const META_BLOCK_TYPE = 'meta';
const METADATA_BLOCK_KIND = 'metadata';

export interface BlogCreateDraftSnapshot {
  title: string;
  excerpt: string;
  tags: string[];
  blocks: LessonBlockItem[];
  references: ReferenceItem[];
  coverImageUrl: string;
  savedAt: string;
}

export interface BlogEditLoadedState {
  title: string;
  excerpt: string;
  tags: string[];
  blocks: LessonBlockItem[];
  references: ReferenceItem[];
  coverImageUrl: string;
}

export interface BlogReadingMetrics {
  wordCount: number;
  readingMinutes: number;
}

export function countWords(value?: string | null): number {
  const trimmed = (value ?? '').trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
}

export function computeBlogReadingMetricsFromHtml(
  title: string,
  excerpt: string,
  html: string,
): BlogReadingMetrics {
  const plainBody = (html || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .trim();
  const wordCount = countWords(title) + countWords(excerpt) + countWords(plainBody);
  const readingMinutes =
    wordCount === 0 ? 0 : Math.max(1, Math.ceil(wordCount / WORDS_PER_MINUTE));
  return { wordCount, readingMinutes };
}

function hasAnyReferenceContent(references: ReferenceItem[]): boolean {
  return references.some(
    (ref) =>
      ref.title.trim().length > 0 ||
      ref.source.trim().length > 0 ||
      ref.url.trim().length > 0,
  );
}

export function hasAnyBlogDraftContent(
  snapshot: Omit<BlogCreateDraftSnapshot, 'savedAt'>,
): boolean {
  const hasBasicFields =
    snapshot.title.trim().length > 0 ||
    snapshot.excerpt.trim().length > 0 ||
    snapshot.coverImageUrl.trim().length > 0 ||
    snapshot.tags.length > 0;
  if (hasBasicFields) return true;

  if (hasAnyReferenceContent(snapshot.references)) return true;

  return snapshot.blocks.some((block) => isCmsLessonBlockNonEmpty(block));
}

function isValidCmsBlockCandidate(candidate: unknown): candidate is LessonBlockItem {
  if (!candidate || typeof candidate !== 'object') return false;
  const record = candidate as Record<string, unknown>;
  if (typeof record.id !== 'string' || !record.id) return false;
  return isCmsLessonBlockType(record.type as LessonBlockType);
}

function safeString(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function normalizeDraftReferences(raw: unknown): ReferenceItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item, idx) => ({
      id: safeString(item.id) || `ref-restored-${idx}`,
      title: safeString(item.title),
      source: safeString(item.source),
      url: safeString(item.url),
    }));
}

export function readBlogCreateDraft(): BlogCreateDraftSnapshot | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(BLOG_CREATE_DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown> | null;
    if (!parsed || typeof parsed !== 'object') return null;

    const rawBlocks = Array.isArray(parsed.blocks) ? parsed.blocks : [];
    const blocks = rawBlocks.filter(isValidCmsBlockCandidate);
    const rawTags = Array.isArray(parsed.tags) ? parsed.tags : [];

    return {
      title: safeString(parsed.title),
      excerpt: safeString(parsed.excerpt),
      coverImageUrl: safeString(parsed.coverImageUrl),
      tags: rawTags.filter((t): t is string => typeof t === 'string' && t.trim().length > 0),
      blocks,
      references: normalizeDraftReferences(parsed.references),
      savedAt: safeString(parsed.savedAt),
    };
  } catch {
    return null;
  }
}

export function writeBlogCreateDraft(snapshot: BlogCreateDraftSnapshot): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(BLOG_CREATE_DRAFT_STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

export function clearBlogCreateDraft(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(BLOG_CREATE_DRAFT_STORAGE_KEY);
  } catch {
    // Ignore storage restrictions
  }
}

export function formatDraftSavedTime(iso?: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date);
  } catch {
    return '';
  }
}

export function readBlogEditPostIdFromLocation(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = new URLSearchParams(window.location.search).get('edit')?.trim();
    return raw ? raw : null;
  } catch {
    return null;
  }
}

export function isBlogMetadataBlock(candidate: Record<string, unknown>): boolean {
  return (
    (candidate.type === META_BLOCK_TYPE && candidate.kind === METADATA_BLOCK_KIND) ||
    candidate.type === METADATA_BLOCK_KIND ||
    candidate.kind === METADATA_BLOCK_KIND
  );
}

function extractMetaPayloadFromBlocks(rawBlocks: unknown[]): Record<string, unknown> {
  return rawBlocks.reduce<Record<string, unknown>>((acc, item) => {
    if (!item || typeof item !== 'object') return acc;
    const record = item as Record<string, unknown>;
    if (!isBlogMetadataBlock(record)) return acc;
    const nested =
      record.metadata && typeof record.metadata === 'object'
        ? (record.metadata as Record<string, unknown>)
        : record;
    return { ...acc, ...nested };
  }, {});
}

export function extractBlogEditStateFromPost(post: {
  title?: string | null;
  excerpt?: string | null;
  coverImageUrl?: string | null;
  contentBlocks?: unknown;
}): BlogEditLoadedState {
  const rawBlocks = Array.isArray(post.contentBlocks) ? post.contentBlocks : [];
  const metaPayload = extractMetaPayloadFromBlocks(rawBlocks);
  const rawTags = Array.isArray(metaPayload.tags) ? metaPayload.tags : [];
  const contentBlocks = rawBlocks.filter(
    (item): item is LessonBlockItem =>
      Boolean(item && typeof item === 'object') &&
      !isBlogMetadataBlock(item as Record<string, unknown>) &&
      isValidCmsBlockCandidate(item),
  );

  return {
    title: safeString(post.title),
    excerpt: safeString(post.excerpt),
    coverImageUrl: safeString(post.coverImageUrl),
    tags: rawTags
      .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
      .map((t) => t.replace(/^#/, '')),
    references: normalizeDraftReferences(metaPayload.references),
    blocks: contentBlocks,
  };
}
