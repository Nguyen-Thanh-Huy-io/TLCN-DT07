'use client';

import React, { useRef } from 'react';
import { Icon } from '@/components/icons/Icon';
import { Badge } from '@/components/common/CommonUi';
import { IconName } from '@/constants/enums';
import { DifficultyLevel, MediaType } from '@/constants/enums';
import { DIFFICULTY_LABEL_MAP } from '@/constants/ui-theme';
import { TagItem } from '@/types/models';
import { LessonMediaItem } from '../types/editor.types';
import { TocItem } from '../types/editor.types';
import { getSafeExternalHref, sanitizeRichHtml } from '@/utils/common';
import type { QuizBlockData } from '../types/block-builder.types';
import type { InteractiveBlockItem } from '../utils/interactive-media.strategy';
import { LessonInteractiveIslandsSlot } from '@/components/common/CmsFeatureSlots';
import { useLessonMedia } from '@/hooks/useLessonMedia';
import { useLessonAnnotations } from '../hooks/useLessonAnnotations';

export type { TocItem };

interface LessonPreviewContentProps {
  /** Dùng khi nhúng vào pane hẹp của Chế độ Chia đôi — ẩn cột Mục lục riêng (vì cột soạn
   * thảo bên cạnh đã đủ điều hướng) để nội dung không bị bóp vỡ layout. */
  compact?: boolean;
  tocItems: TocItem[];
  isTocCollapsed: boolean;
  onToggleTocCollapsed: () => void;
  thumbnailUrl: string;
  thumbnailCaption?: string;
  title: string;
  topicName?: string;
  articleMeta?: ReadonlyArray<{ readonly label: string; readonly value: string }>;
  aliasesLine?: string;
  summaryText?: string;
  difficulty: DifficultyLevel;
  wordCount: number;
  estimatedReadMinutes: number;
  selectedTags: TagItem[];
  enrichedPreviewHtml: string;
  /** Khối Ôn tập trong bài — xem trước làm được như trang đọc thật. */
  quizBlocks: Map<string, QuizBlockData>;
  /** Tập hợp toàn bộ khối tương tác (Quiz, Video tải lên, Ảnh Hotspots/Xưa-Nay). */
  interactiveBlocks?: readonly InteractiveBlockItem[];
  visualMediaItems: LessonMediaItem[];
  documentMediaItems: LessonMediaItem[];
  sourceReferenceNote: string;
  sourceReferenceItems?: readonly string[];
  /** Nhãn badge xem trước — mặc định "Xem trước bài học", CMS Bài viết truyền "Xem trước bài viết". */
  previewBadgeLabel?: string;
  /** Ẩn dòng Độ khó khi dùng cho Bài viết bách khoa. */
  hideDifficulty?: boolean;
  /** Tiêu đề fallback khi chưa nhập tiêu đề. */
  emptyTitleFallback?: string;
}

function PreviewHeaderMetaRow({
  articleMeta, previewBadgeLabel, topicName, hideDifficulty, difficulty, wordCount, estimatedReadMinutes,
}: {
  articleMeta?: ReadonlyArray<{ readonly label: string; readonly value: string }>;
  previewBadgeLabel: string; topicName?: string; hideDifficulty: boolean;
  difficulty: DifficultyLevel; wordCount: number; estimatedReadMinutes: number;
}) {
  if (articleMeta && articleMeta.length > 0) {
    return (
      <div className="flex items-center gap-x-2 gap-y-1 mb-2 flex-wrap text-xs text-slate-600">
        {articleMeta.map((item, idx) => (
          <React.Fragment key={item.label}>
            {idx > 0 && <span className="text-slate-400">•</span>}
            <span><strong className="font-semibold text-slate-700">{item.label}:</strong> {item.value}</span>
          </React.Fragment>
        ))}
        <span className="text-slate-400">•</span>
        <span className="font-medium">{wordCount} từ · ~{estimatedReadMinutes} phút đọc</span>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-2 mb-2 flex-wrap">
      <Badge tone="blue">{previewBadgeLabel}</Badge>
      <span className="text-xs text-slate-500 font-medium">Chủ đề: {topicName || 'Chưa gắn'}</span>
      {!hideDifficulty && (
        <><span className="text-xs text-slate-400">•</span><span className="text-xs text-slate-500">Độ khó: {DIFFICULTY_LABEL_MAP[difficulty]}</span></>
      )}
      <span className="text-xs text-slate-400">•</span><span className="text-xs text-slate-600 font-medium">{wordCount} từ</span>
      <span className="text-xs text-slate-400">•</span><span className="text-xs text-slate-600 font-medium">~{estimatedReadMinutes} phút đọc</span>
    </div>
  );
}

/** Bản xem trước trực quan của bài học / bài viết (Mục lục đặt bên
 * trái) — dùng ở cả tab "Xem trước" toàn màn hình và pane bên phải của "Chế độ Chia đôi". */
export function LessonPreviewContent({
  compact = false,
  tocItems,
  isTocCollapsed,
  onToggleTocCollapsed,
  thumbnailUrl,
  thumbnailCaption,
  title,
  topicName,
  articleMeta,
  aliasesLine,
  summaryText,
  difficulty,
  wordCount,
  estimatedReadMinutes,
  selectedTags,
  enrichedPreviewHtml,
  quizBlocks,
  interactiveBlocks,
  visualMediaItems,
  documentMediaItems,
  sourceReferenceNote,
  sourceReferenceItems,
  previewBadgeLabel = 'Xem trước bài học',
  hideDifficulty = false,
  emptyTitleFallback = 'Chưa có tiêu đề bài học',
}: LessonPreviewContentProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  useLessonMedia(contentRef, enrichedPreviewHtml);
  const resolvedBlocks = interactiveBlocks ?? [...quizBlocks.values()];
  const annotationTooltip = useLessonAnnotations(contentRef, enrichedPreviewHtml);
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs h-full overflow-y-auto">
      <div className={`flex flex-col gap-6 items-start ${compact ? '' : 'lg:flex-row'}`}>
        {/* CỘT BÊN TRÁI: MỤC LỤC BÀI HỌC WIKI (STICKY SIDEBAR TOC - ĐẶT BÊN TRÁI)
            — ẩn khi compact (nhúng trong pane hẹp của Chế độ Chia đôi) */}
        {!compact && tocItems.length > 0 && (
          <aside className="w-full lg:w-60 xl:w-64 shrink-0 lg:sticky lg:top-0 self-start">
            <div className="p-3 bg-slate-50/90 border border-slate-200 rounded-xl shadow-2xs">
              <div className="flex items-center justify-between pb-1.5 border-b border-slate-200 mb-2 gap-3">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Icon name={IconName.BOOK} size={13} className="text-blue-600 shrink-0" />
                  <span className="text-xs font-bold text-slate-900 tracking-wide truncate">Mục lục</span>
                </div>
                <button
                  type="button"
                  onClick={onToggleTocCollapsed}
                  className="text-[11px] text-slate-500 hover:text-slate-800 font-medium px-1.5 py-0.5 rounded hover:bg-slate-200/60 cursor-pointer transition shrink-0"
                >
                  [{isTocCollapsed ? 'hiện' : 'ẩn'}]
                </button>
              </div>
              {!isTocCollapsed && (
                <nav className="space-y-1.5 text-xs max-h-[calc(100vh-280px)] overflow-y-auto pr-1">
                  {tocItems.map((item, idx) => {
                    const displayText = item.text.replace(/^(\d+(\.\d+)*\s*[-–.]?\s*)/, '');
                    return (
                      <div
                        key={item.id}
                        style={{ paddingLeft: `${(item.level - 1) * 10}px` }}
                        className="flex items-baseline gap-1.5 py-0.5 group rounded px-1 hover:bg-white transition"
                      >
                        <span className="text-slate-400 group-hover:text-blue-600 font-mono text-[11px] shrink-0">
                          {idx + 1}
                        </span>
                        <a
                          href={`#${item.id}`}
                          className="text-slate-700 group-hover:text-blue-700 hover:underline leading-snug break-words transition"
                          onClick={(e) => {
                            e.preventDefault();
                            const targetEl = document.getElementById(item.id);
                            if (targetEl) targetEl.scrollIntoView({ behavior: 'smooth' });
                          }}
                        >
                          {displayText}
                        </a>
                      </div>
                    );
                  })}
                </nav>
              )}
            </div>
          </aside>
        )}

        {/* CỘT CHÍNH (BÊN PHẢI MỤC LỤC): NỘI DUNG BÀI HỌC VÀ TƯ LIỆU */}
        <div className="flex-1 min-w-0 flex flex-col">
          {thumbnailUrl && (
            <figure className="mb-5 rounded-xl overflow-hidden border border-slate-200 shadow-xs relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={thumbnailUrl}
                alt={title || 'Ảnh bìa bài học'}
                className="w-full h-full object-cover max-h-72"
              />
              {thumbnailCaption ? (
                <figcaption className="border-t border-slate-100 bg-slate-50 px-3 py-1.5 text-center text-xs italic text-slate-600">
                  {thumbnailCaption}
                </figcaption>
              ) : null}
            </figure>
          )}

          <div className="border-b border-slate-200 pb-4 mb-5">
            <PreviewHeaderMetaRow
              articleMeta={articleMeta}
              previewBadgeLabel={previewBadgeLabel}
              topicName={topicName}
              hideDifficulty={hideDifficulty}
              difficulty={difficulty}
              wordCount={wordCount}
              estimatedReadMinutes={estimatedReadMinutes}
            />

            <h1 className="text-2xl font-bold text-slate-900 tracking-tight leading-snug">
              {title || emptyTitleFallback}
            </h1>

            {aliasesLine ? (
              <p className="mt-1 text-xs text-slate-500">
                <span className="font-semibold text-slate-600">Tên gọi khác:</span> {aliasesLine}
              </p>
            ) : null}

            {summaryText ? (
              <p className="mt-2.5 border-l-2 border-amber-400 pl-3.5 text-sm italic leading-relaxed text-slate-600">
                {summaryText}
              </p>
            ) : null}

            {selectedTags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2.5">
                {selectedTags.map((tag) => (
                  <span
                    key={tag.id}
                    className="text-[11px] px-2 py-0.5 rounded-md font-medium border"
                    style={{
                      backgroundColor: tag.colorHex ? `${tag.colorHex}15` : '#EFF6FF',
                      color: tag.colorHex || '#1D4ED8',
                      borderColor: tag.colorHex ? `${tag.colorHex}40` : '#BFDBFE',
                    }}
                  >
                    #{tag.name}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div
            ref={contentRef}
            className="tiptap-content-box !p-0 flex-1 leading-relaxed text-slate-800"
            dangerouslySetInnerHTML={{
              __html: sanitizeRichHtml(
                enrichedPreviewHtml ||
                  (compact
                    ? '<p class="text-slate-400 italic">Chưa có nội dung văn bản. Hãy soạn thảo ở cột bên cạnh.</p>'
                    : '<p class="text-slate-400 italic">Chưa có nội dung. Hãy chuyển sang chế độ Soạn thảo để thêm các khối nội dung.</p>'),
              ),
            }}
          />
          <LessonInteractiveIslandsSlot
            containerRef={contentRef}
            html={enrichedPreviewHtml}
            interactiveBlocks={resolvedBlocks}
            sessionScopeKey="cms-preview"
          />
          {annotationTooltip}

          {visualMediaItems.length > 0 && (
            <div className="mt-8 pt-5 border-t border-slate-200">
              <h4 className="text-sm font-semibold text-slate-900 uppercase tracking-wide mb-3 flex items-center gap-1.5">
                <Icon name={IconName.GRID} size={14} />
                <span>Tư liệu lịch sử đính kèm ({visualMediaItems.length})</span>
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {visualMediaItems.map((m, idx) => (
                  <div key={idx} className="group relative border border-slate-200 rounded-md p-2 bg-slate-50 hover:bg-white transition-all">
                    <div className="text-[10px] font-semibold text-slate-600 uppercase mb-1">{m.type === MediaType.VIDEO ? 'Video tài liệu' : 'Hiện vật / Ảnh'}</div>
                    {m.type === MediaType.IMAGE ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={m.url} alt={m.caption || ''} className="w-full h-24 object-cover rounded border border-slate-200" />
                    ) : (
                      <div className="h-24 bg-slate-200 rounded flex items-center justify-center text-xs text-slate-600 font-medium">Video Player</div>
                    )}
                    <p className="mt-1.5 text-xs text-slate-700 line-clamp-2 leading-tight">{m.caption || 'Chưa có chú thích'}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {documentMediaItems.length > 0 && (
            <div className="mt-6 pt-4 border-t border-slate-200">
              <h4 className="text-sm font-semibold text-slate-900 uppercase tracking-wide mb-2.5 flex items-center gap-1.5">
                <span>📄 Tài liệu tham khảo đính kèm ({documentMediaItems.length})</span>
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {documentMediaItems.map((doc, idx) => {
                  const safeHref = getSafeExternalHref(doc.url);
                  if (!safeHref) {
                    return (
                      <div key={idx} className="flex items-center gap-2.5 p-2.5 rounded-lg border border-slate-200 bg-slate-50/70">
                        <span className="text-xl">📄</span>
                        <div className="min-w-0 flex-1 text-xs font-semibold text-slate-800 truncate">{doc.caption || 'Tài liệu nghiên cứu'}</div>
                      </div>
                    );
                  }
                  return (
                    <a key={idx} href={safeHref} target="_blank" rel="noreferrer" className="flex items-center gap-2.5 p-2.5 rounded-lg border border-slate-200 bg-slate-50/70 hover:bg-blue-50/50 hover:border-blue-200 transition group">
                      <span className="text-xl">📄</span>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-slate-800 group-hover:text-blue-700 truncate">{doc.caption || 'Tài liệu nghiên cứu'}</div>
                        <div className="text-[10px] text-slate-400 truncate">{safeHref}</div>
                      </div>
                      <span className="text-xs text-blue-600 font-medium shrink-0">Mở xem ↗</span>
                    </a>
                  );
                })}
              </div>
            </div>
          )}

          <div className="mt-6 pt-3 border-t border-slate-100 text-xs text-slate-500 italic bg-slate-50 p-3 rounded-md border border-slate-200">
            <strong className="text-slate-800 not-italic">Nguồn tư liệu tham khảo: </strong>
            {sourceReferenceItems && sourceReferenceItems.length > 0 ? (
              <ul className="mt-1.5 mb-0 list-disc space-y-1 pl-4 not-italic text-slate-700">
                {sourceReferenceItems.map((item, idx) => (
                  <li key={`${item}-${idx}`}>{item}</li>
                ))}
              </ul>
            ) : (
              <span>{sourceReferenceNote || 'Chưa cập nhật nguồn sử liệu'}</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
