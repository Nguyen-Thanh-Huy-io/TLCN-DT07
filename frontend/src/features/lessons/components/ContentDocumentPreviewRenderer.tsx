'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  DocumentPreviewKind,
  LessonInteractiveIslandsSlot,
  type ContentDocumentPreviewSlotProps,
} from '@/components/common/CmsFeatureSlots';
import { DifficultyLevel, MediaType } from '@/constants/enums';
import { resolveBackendAssetUrl } from '@/constants/api-url';
import { useLessonMedia } from '@/hooks/useLessonMedia';
import type { TagItem } from '@/types/models';
import { sanitizeRichHtml } from '@/utils/common';
import type { LessonMediaItem } from '../types/editor.types';
import {
  collectInteractiveBlocks,
  type InteractiveBlockItem,
} from '../utils/interactive-media.strategy';
import { collectQuizBlocks } from '../utils/lesson-quiz.util';
import { buildLessonTocAndHtml, normalizeContentToBlocks } from '../utils/lesson-toc.util';
import { useLessonAnnotations } from '../hooks/useLessonAnnotations';
import { LessonPreviewContent } from './LessonPreviewContent';

function asString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function resolveDifficulty(raw: unknown): DifficultyLevel {
  if (raw === DifficultyLevel.EASY) return DifficultyLevel.EASY;
  if (raw === DifficultyLevel.HARD) return DifficultyLevel.HARD;
  return DifficultyLevel.MEDIUM;
}

function mapTagObject(raw: unknown): TagItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const t = raw as Record<string, unknown>;
  const name = asString(t.name);
  if (!name) return null;
  return {
    id: String(t.id ?? name),
    name,
    colorHex: typeof t.colorHex === 'string' ? t.colorHex : undefined,
  };
}

function resolveTags(record: Record<string, unknown>, labels?: Record<string, string>): TagItem[] {
  if (Array.isArray(record.tags)) return record.tags.map(mapTagObject).filter((t): t is TagItem => t !== null);
  if (Array.isArray(record.lessonTags)) {
    return record.lessonTags
      .map((lt) => (lt && typeof lt === 'object' ? (lt as { tag?: unknown }).tag : null))
      .map(mapTagObject)
      .filter((t): t is TagItem => t !== null);
  }
  if (Array.isArray(record.tagIds) && labels) {
    return record.tagIds.map((id) => ({ id: String(id), name: labels[String(id)] ?? String(id), slug: String(id) }));
  }
  return [];
}

function resolveMediaItems(record: Record<string, unknown>): { visual: LessonMediaItem[]; documents: LessonMediaItem[] } {
  const raw = Array.isArray(record.media) ? record.media : [];
  const visual: LessonMediaItem[] = [];
  const documents: LessonMediaItem[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const m = entry as Record<string, unknown>;
    const url = resolveBackendAssetUrl(asString(m.url)) || asString(m.url);
    if (!url) continue;
    const type = (asString(m.type) as MediaType) || MediaType.IMAGE;
    const item: LessonMediaItem = { type, url, caption: asString(m.caption) };
    if (type === MediaType.DOCUMENT) documents.push(item); else visual.push(item);
  }
  return { visual, documents };
}

function resolveArticleSources(record: Record<string, unknown>): string[] {
  const metadata = record.metadata as { sources?: unknown[] } | null | undefined;
  if (!Array.isArray(metadata?.sources)) return [];
  return metadata.sources
    .map((entry) => {
      if (typeof entry === 'string') return entry.trim();
      if (!entry || typeof entry !== 'object') return '';
      const obj = entry as { title?: unknown; source?: unknown; url?: unknown };
      return [asString(obj.title), asString(obj.source), asString(obj.url)].filter(Boolean).join(' — ');
    })
    .filter(Boolean);
}

function resolveSourceNote(record: Record<string, unknown>, isArticle: boolean): string {
  const direct = asString(record.sourceReferenceNote);
  if (direct) return direct;
  return isArticle ? resolveArticleSources(record).join('; ') : '';
}

function resolveRecordLabel(record: Record<string, unknown>, objKey: string, idKey: string, labels: Record<string, string> | undefined, fallback = ''): string {
  const fromObj = asString((record[objKey] as { name?: unknown } | null | undefined)?.name);
  if (fromObj) return fromObj;
  const id = asString(record[idKey]);
  return (labels && id ? labels[id] : '') || fallback;
}

function resolveTopicOrCategoryLabel(record: Record<string, unknown>, isArticle: boolean, labels?: Record<string, string>): string {
  return [
    isArticle ? resolveRecordLabel(record, 'category', 'categoryId', labels) : '',
    resolveRecordLabel(record, 'topic', 'topicId', labels),
    isArticle ? asString(record.dateText) : '',
  ].filter(Boolean).join(' · ');
}

function formatHistoricYear(year: unknown): string {
  return typeof year === 'number' && Number.isFinite(year) ? (year < 0 ? `${Math.abs(year)} TCN` : String(year)) : '';
}

function resolveChronologyLabel(record: Record<string, unknown>): string {
  const dateText = asString(record.dateText);
  const startYear = typeof record.startYear === 'number' && Number.isFinite(record.startYear) ? record.startYear : null;
  const endYear = typeof record.endYear === 'number' && Number.isFinite(record.endYear) ? record.endYear : null;
  const start = formatHistoricYear(startYear);
  const end = formatHistoricYear(endYear);
  const range = start && end && start !== end ? `${start} – ${end}` : start || end;
  if (!dateText) return range;
  if (!range) return dateText;
  const numericYears = [startYear, endYear].filter((y): y is number => y !== null);
  return numericYears.every((y) => dateText.includes(String(Math.abs(y)))) ? dateText : `${dateText} (${range})`;
}

function resolveArticleAliases(record: Record<string, unknown>): string {
  const raw = (record.metadata as { aliases?: unknown } | null | undefined)?.aliases;
  if (typeof raw === 'string') return raw.trim();
  return Array.isArray(raw) ? raw.map(asString).filter(Boolean).join(', ') : '';
}

function buildArticleMeta(record: Record<string, unknown>, labels?: Record<string, string>): ReadonlyArray<{ readonly label: string; readonly value: string }> {
  const items = [
    { label: 'Chuyên mục', value: resolveRecordLabel(record, 'category', 'categoryId', labels, 'Chưa phân loại') },
    { label: 'Chủ đề', value: resolveRecordLabel(record, 'topic', 'topicId', labels, 'Chưa gắn chủ đề') },
  ];
  const chronology = resolveChronologyLabel(record);
  if (chronology) items.push({ label: 'Niên đại', value: chronology });
  return items;
}

function BlockOnlyPreview({
  html,
  interactiveBlocks,
  sessionScopeKey,
}: {
  html: string;
  interactiveBlocks: readonly InteractiveBlockItem[];
  sessionScopeKey: string;
}) {
  const blockHostRef = useRef<HTMLDivElement>(null);
  useLessonMedia(blockHostRef, html);
  const annotationTooltip = useLessonAnnotations(blockHostRef, html);

  return (
    <>
      <div
        ref={blockHostRef}
        className="tiptap-content-box !p-0 leading-relaxed text-slate-800"
        dangerouslySetInnerHTML={{
          __html: sanitizeRichHtml(
            html || '<p class="text-slate-400 italic">Khối này chưa có nội dung hiển thị.</p>',
          ),
        }}
      />
      <LessonInteractiveIslandsSlot
        containerRef={blockHostRef}
        html={html}
        interactiveBlocks={interactiveBlocks}
        sessionScopeKey={sessionScopeKey}
      />
      {annotationTooltip}
    </>
  );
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
  blockOnly = false,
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

  const articleMeta = useMemo(() => (isArticle ? buildArticleMeta(record, labels) : undefined), [isArticle, labels, record]);
  const articleSources = useMemo(() => (isArticle ? resolveArticleSources(record) : undefined), [isArticle, record]);

  if (blockOnly) {
    return (
      <BlockOnlyPreview
        html={parsed.html}
        interactiveBlocks={parsed.interactiveBlocks}
        sessionScopeKey="cms-block-preview"
      />
    );
  }

  return (
    <LessonPreviewContent
      compact={compact}
      tocItems={parsed.tocItems}
      isTocCollapsed={isTocCollapsed}
      onToggleTocCollapsed={() => setIsTocCollapsed((prev) => !prev)}
      thumbnailUrl={thumbnailUrl}
      thumbnailCaption={isArticle ? asString(record.coverCaption) || undefined : undefined}
      title={asString(record.title)}
      topicName={resolveTopicOrCategoryLabel(record, isArticle, labels)}
      articleMeta={articleMeta}
      aliasesLine={isArticle ? resolveArticleAliases(record) || undefined : undefined}
      summaryText={summaryText || undefined}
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
      sourceReferenceItems={articleSources}
      previewBadgeLabel={isArticle ? 'Xem trước bài viết' : 'Xem trước bài học'}
      hideDifficulty={isArticle}
      emptyTitleFallback={isArticle ? 'Chưa có tiêu đề bài viết' : 'Chưa có tiêu đề bài học'}
    />
  );
}
