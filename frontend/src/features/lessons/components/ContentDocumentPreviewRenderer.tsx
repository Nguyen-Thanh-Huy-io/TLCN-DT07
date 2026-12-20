'use client';

import React, { useMemo, useState } from 'react';
import {
  DocumentPreviewKind,
  type ContentDocumentPreviewSlotProps,
} from '@/components/common/CmsFeatureSlots';
import { DifficultyLevel, MediaType } from '@/constants/enums';
import { resolveBackendAssetUrl } from '@/constants/api-url';
import type { TagItem } from '@/types/models';
import type { LessonMediaItem } from '../types/editor.types';
import { collectInteractiveBlocks } from '../utils/interactive-media.strategy';
import { collectQuizBlocks } from '../utils/lesson-quiz.util';
import { buildLessonTocAndHtml, normalizeContentToBlocks } from '../utils/lesson-toc.util';
import { LessonPreviewContent } from './LessonPreviewContent';

function asString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function resolveDifficulty(raw: unknown): DifficultyLevel {
  if (raw === DifficultyLevel.EASY) return DifficultyLevel.EASY;
  if (raw === DifficultyLevel.HARD) return DifficultyLevel.HARD;
  return DifficultyLevel.MEDIUM;
}

function resolveTags(record: Record<string, unknown>, labels?: Record<string, string>): TagItem[] {
  if (Array.isArray(record.tags)) {
    return record.tags
      .filter((t): t is Record<string, unknown> => Boolean(t && typeof t === 'object'))
      .map((t) => ({
        id: String(t.id ?? t.name ?? ''),
        name: String(t.name ?? ''),
        slug: String(t.slug ?? ''),
        colorHex: typeof t.colorHex === 'string' ? t.colorHex : undefined,
      }))
      .filter((t) => Boolean(t.name));
  }
  if (Array.isArray(record.lessonTags)) {
    return record.lessonTags
      .map((lt) => (lt && typeof lt === 'object' ? (lt as { tag?: Record<string, unknown> }).tag : null))
      .filter((t): t is Record<string, unknown> => Boolean(t && typeof t === 'object'))
      .map((t) => ({
        id: String(t.id ?? t.name ?? ''),
        name: String(t.name ?? ''),
        slug: String(t.slug ?? ''),
        colorHex: typeof t.colorHex === 'string' ? t.colorHex : undefined,
      }))
      .filter((t) => Boolean(t.name));
  }
  if (Array.isArray(record.tagIds) && labels) {
    return record.tagIds.map((id) => {
      const key = String(id);
      return { id: key, name: labels[key] ?? key, slug: key };
    });
  }
  return [];
}

function resolveMediaItems(record: Record<string, unknown>): {
  visual: LessonMediaItem[];
  documents: LessonMediaItem[];
} {
  const raw = Array.isArray(record.media) ? record.media : [];
  const visual: LessonMediaItem[] = [];
  const documents: LessonMediaItem[] = [];

  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const m = entry as Record<string, unknown>;
    const url = resolveBackendAssetUrl(asString(m.url)) || asString(m.url);
    if (!url) continue;
    const type = (asString(m.type) as MediaType) || MediaType.IMAGE;
    const item: LessonMediaItem = {
      type,
      url,
      caption: asString(m.caption),
    };
    if (type === MediaType.DOCUMENT) documents.push(item);
    else visual.push(item);
  }
  return { visual, documents };
}

function resolveSourceNote(record: Record<string, unknown>, isArticle: boolean): string {
  const direct = asString(record.sourceReferenceNote);
  if (direct) return direct;
  if (!isArticle) return '';

  const metadata = record.metadata as { sources?: unknown[] } | null | undefined;
  if (!Array.isArray(metadata?.sources)) return '';
  return metadata.sources
    .map((s) => {
      if (typeof s === 'string') return s.trim();
      if (s && typeof s === 'object') {
        const obj = s as { title?: unknown; url?: unknown };
        return [asString(obj.title), asString(obj.url)].filter(Boolean).join(' — ');
      }
      return '';
    })
    .filter(Boolean)
    .join('; ');
}

function resolveTopicOrCategoryLabel(
  record: Record<string, unknown>,
  isArticle: boolean,
  labels?: Record<string, string>,
): string {
  const parts: string[] = [];
  if (isArticle) {
    const cat = record.category as { name?: unknown } | null | undefined;
    const catName = asString(cat?.name) || (labels && asString(record.categoryId) ? labels[asString(record.categoryId)] : '');
    if (catName) parts.push(catName);
  }
  const topic = record.topic as { name?: unknown } | null | undefined;
  const topicName = asString(topic?.name) || (labels && asString(record.topicId) ? labels[asString(record.topicId)] : '');
  if (topicName) parts.push(topicName);
  const dateText = asString(record.dateText);
  if (isArticle && dateText) parts.push(dateText);
  return parts.join(' · ');
}

/**
 * Dựng bản xem trước đầy đủ của Bài học / Bài viết (kèm Video tương tác, Checkpoints, Ảnh Hotspots/Xưa-Nay,
 * Bảng so sánh, Quiz ôn tập, Mục lục và Nguồn) cho không gian Kiểm duyệt & Bản sửa.
 */
export function ContentDocumentPreviewRenderer({
  kind,
  record,
  labels,
  compact = false,
}: ContentDocumentPreviewSlotProps) {
  const [isTocCollapsed, setIsTocCollapsed] = useState(false);
  const isArticle = kind === DocumentPreviewKind.ARTICLE;
  const rawContent = isArticle
    ? (record.contentBlocks ?? record.content ?? record.summary ?? '')
    : (record.content ?? record.contentRichText ?? '');

  const parsed = useMemo(() => {
    const { blocks } = normalizeContentToBlocks(rawContent);
    const { tocItems, html } = buildLessonTocAndHtml(blocks);
    const quizBlocks = collectQuizBlocks(blocks);
    const interactiveBlocks = collectInteractiveBlocks(blocks);
    const plain = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const wordCount = plain ? plain.split(' ').length : 0;
    const estimatedReadMinutes = Math.max(1, Math.ceil(wordCount / 200));
    return { tocItems, html, quizBlocks, interactiveBlocks, wordCount, estimatedReadMinutes };
  }, [rawContent]);

  const rawThumb = asString(isArticle ? record.coverImageUrl : record.thumbnailUrl);
  const thumbnailUrl = rawThumb ? resolveBackendAssetUrl(rawThumb) || rawThumb : '';
  const selectedTags = useMemo(() => resolveTags(record, labels), [labels, record]);
  const media = useMemo(() => resolveMediaItems(record), [record]);
  const summaryText = asString(record.summary) || asString(record.description);

  return (
    <div className="space-y-3">
      {summaryText && (
        <div className="rounded-xl border border-amber-200/80 bg-amber-50/60 px-4 py-2.5 text-xs leading-relaxed text-amber-950">
          <span className="font-bold text-amber-900">Tóm tắt ngắn: </span>
          {summaryText}
        </div>
      )}
      <LessonPreviewContent
        compact={compact}
        tocItems={parsed.tocItems}
        isTocCollapsed={isTocCollapsed}
        onToggleTocCollapsed={() => setIsTocCollapsed((prev) => !prev)}
        thumbnailUrl={thumbnailUrl}
        title={asString(record.title)}
        topicName={resolveTopicOrCategoryLabel(record, isArticle, labels)}
        difficulty={resolveDifficulty(record.difficulty)}
        wordCount={parsed.wordCount}
        estimatedReadMinutes={parsed.estimatedReadMinutes}
        selectedTags={selectedTags}
        enrichedPreviewHtml={parsed.html}
        quizBlocks={parsed.quizBlocks}
        interactiveBlocks={parsed.interactiveBlocks}
        visualMediaItems={media.visual}
        documentMediaItems={media.documents}
        sourceReferenceNote={resolveSourceNote(record, isArticle)}
        previewBadgeLabel={isArticle ? 'Xem trước bài viết' : 'Xem trước bài học'}
        hideDifficulty={isArticle}
        emptyTitleFallback={isArticle ? 'Chưa có tiêu đề bài viết' : 'Chưa có tiêu đề bài học'}
      />
    </div>
  );
}
